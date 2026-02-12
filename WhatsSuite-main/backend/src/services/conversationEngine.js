import { AppError } from '../shared/errors.js';
import pool from '../infra/db/postgres.js';
import logger from '../infra/logging/logger.js';
import redisClient, { ensureRedisConnection } from '../infra/cache/redisClient.js';
import {
  getBotConfig,
  getConversationByPhone,
  createConversation,
  updateConversation,
  createMessage,
  transferConversation as transferConversationService,
  listMessages,
} from './aiAssistantService.js';
import {
  generateAIResponse,
  analyzeSentiment,
  extractIntent,
  sendChatCompletionWithRetry,
  getTokenUsage,
  checkTokenLimit,
} from './groqApiService.js';
import {
  buildCompleteContext,
  formatContextForPrompt,
} from './contextBuilder.js';
import { sendWhatsAppMessage } from './whatsappService.js';
import { trackActivity } from './conversationTimeoutService.js';
import {
  emitConversationNew,
  emitConversationUpdated,
  emitConversationTransferred,
  emitConversationMessage,
} from '../infra/realtime/aiConversationEvents.js';

// ============================================
// Conversation Engine
// Orchestrates AI conversation flow including:
// - Inbound message processing
// - Context building with summarization
// - AI response generation
// - Transfer-to-human detection
// ============================================

// Keywords that trigger immediate transfer to human
const TRANSFER_KEYWORDS = [
  'atendente', 'humano', 'pessoa', 'agente', 'supervisor',
  'falar com atendente', 'falar com humano', 'quero pessoa',
  'não quero robô', 'não quero bot', 'falar com alguém',
  'transferir', 'transferência', 'atendimento humano'
];

// Retry limit for AI responses before transferring
const MAX_AI_RETRIES = 3;

/**
 * Check if message contains transfer keywords
 */
const containsTransferKeywords = (message) => {
  if (!message) return false;
  const normalizedMessage = message.toLowerCase().trim();
  return TRANSFER_KEYWORDS.some(keyword => normalizedMessage.includes(keyword.toLowerCase()));
};

/**
 * Get or create AI conversation for a client
 */
export const getOrCreateConversation = async (tenantId, clientPhone, clientName, whatsappSessionId, chatId) => {
  try {
    // Try to find active conversation
    let conversation = await getConversationByPhone(tenantId, clientPhone, 'active');
    
    if (!conversation) {
      // Check for paused conversation to resume
      conversation = await getConversationByPhone(tenantId, clientPhone, 'paused');
    }

    if (!conversation) {
      // Create new conversation
      const botConfig = await getBotConfig(tenantId);
      
      conversation = await createConversation(tenantId, {
        clientPhone,
        clientName,
        whatsappSessionId,
        chatId,
        status: 'active',
        priority: 'normal',
        aiBotConfigId: botConfig?.id,
        context: {},
        metadata: {
          aiRetryCount: 0,
          lastIntent: null,
          transferRequested: false,
        },
      });

      logger.info({ tenantId, conversationId: conversation.id, clientPhone }, 'New AI conversation created');
      
      // Emit event for admin dashboard
      emitConversationNew(conversation);
    }

    return conversation;
  } catch (error) {
    logger.error({ error: error.message, tenantId, clientPhone }, 'Failed to get or create conversation');
    throw error;
  }
};

/**
 * Increment AI retry counter in conversation metadata
 */
const incrementRetryCounter = async (tenantId, conversationId) => {
  try {
    const { rows } = await pool.query(
      `UPDATE ai_conversations
       SET metadata = jsonb_set(
         COALESCE(metadata, '{}'::jsonb),
         '{aiRetryCount}',
         to_jsonb(COALESCE((metadata->>'aiRetryCount')::int, 0) + 1)
       ),
       updated_at = NOW()
       WHERE tenant_id = $1 AND id = $2
       RETURNING metadata->>'aiRetryCount' as retry_count`,
      [tenantId, conversationId]
    );

    return parseInt(rows[0]?.retry_count || '0', 10);
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to increment retry counter');
    return 0;
  }
};

/**
 * Reset AI retry counter
 */
const resetRetryCounter = async (tenantId, conversationId) => {
  try {
    await pool.query(
      `UPDATE ai_conversations
       SET metadata = jsonb_set(
         COALESCE(metadata, '{}'::jsonb),
         '{aiRetryCount}',
         '0'::jsonb
       ),
       updated_at = NOW()
       WHERE tenant_id = $1 AND id = $2`,
      [tenantId, conversationId]
    );
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to reset retry counter');
  }
};

/**
 * Get current retry count from conversation
 */
const getRetryCount = async (tenantId, conversationId) => {
  try {
    const { rows } = await pool.query(
      `SELECT COALESCE((metadata->>'aiRetryCount')::int, 0) as retry_count
       FROM ai_conversations
       WHERE tenant_id = $1 AND id = $2`,
      [tenantId, conversationId]
    );
    return parseInt(rows[0]?.retry_count || '0', 10);
  } catch (error) {
    return 0;
  }
};

/**
 * Transfer conversation to human agent
 */
export const transferToHuman = async (tenantId, conversationId, reason, targetAgentId = null) => {
  try {
    // Update conversation status
    const conversation = await transferConversationService(
      tenantId,
      conversationId,
      reason,
      targetAgentId
    );

    // Create system message about transfer
    const systemMessage = await createMessage(tenantId, {
      conversationId,
      direction: 'outbound',
      senderType: 'system',
      content: `Conversa transferida para atendimento humano. Motivo: ${reason}`,
      contentType: 'text',
    });

    // Track transfer activity
    await trackActivity(conversationId, {
      type: 'transfer',
      messageId: systemMessage.id,
      senderType: 'system',
      reason,
    });

    // Notify client
    await sendWhatsAppMessage({
      sessionName: conversation.whatsappSessionId,
      remoteNumber: conversation.clientPhone,
      content: 'Estou transferindo você para um de nossos atendentes. Por favor, aguarde um momento.',
    });

    logger.info({ tenantId, conversationId, reason }, 'Conversation transferred to human');

    // Emit transfer event for admin dashboard
    emitConversationTransferred(conversation, {
      reason,
      newAgentId: targetAgentId,
      transferredBy: 'system',
    });

    return conversation;
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to transfer conversation');
    throw error;
  }
};

/**
 * Process inbound WhatsApp message through AI conversation flow
 */
export const processInboundMessage = async ({
  tenantId,
  sessionName,
  remoteNumber,
  clientName,
  messageContent,
  chatId,
  messageId,
}) => {
  const startTime = Date.now();

  try {
    // 1. Get bot configuration
    const botConfig = await getBotConfig(tenantId);
    if (!botConfig || !botConfig.isActive || !botConfig.autoReplyEnabled) {
      logger.info({ tenantId, remoteNumber }, 'AI bot disabled or not configured, skipping AI processing');
      return { processed: false, reason: 'bot_disabled' };
    }

    // 2. Get or create conversation
    const conversation = await getOrCreateConversation(
      tenantId,
      remoteNumber,
      clientName,
      sessionName,
      chatId
    );

    // Skip if already transferred
    if (conversation.status === 'transferred') {
      return { processed: false, reason: 'already_transferred' };
    }

    // 3. Store inbound message
    const inboundMessage = await createMessage(tenantId, {
      conversationId: conversation.id,
      direction: 'inbound',
      senderType: 'client',
      content: messageContent,
      contentType: 'text',
      externalId: messageId,
    });

    // Track inbound activity
    await trackActivity(conversation.id, {
      type: 'inbound',
      messageId: inboundMessage.id,
      senderType: 'client',
    });

    // Emit message event for admin dashboard
    emitConversationMessage(conversation, inboundMessage);

    // 4. Analyze sentiment and intent
    const [sentiment, intent] = await Promise.all([
      analyzeSentiment(messageContent, botConfig),
      extractIntent(messageContent, botConfig),
    ]);

    // Update message with analysis
    await pool.query(
      `UPDATE ai_messages SET sentiment = $1, intent = $2 WHERE id = $3`,
      [sentiment, intent, inboundMessage.id]
    );

    // 5. Check for immediate transfer keywords
    if (containsTransferKeywords(messageContent)) {
      logger.info({ conversationId: conversation.id, message: messageContent }, 'Transfer keyword detected');
      
      await transferToHuman(
        tenantId,
        conversation.id,
        'Cliente solicitou atendimento humano explicitamente'
      );
      
      return { processed: true, transferred: true, reason: 'keyword_transfer' };
    }

    // 6. Check retry count before calling AI
    const currentRetryCount = await getRetryCount(tenantId, conversation.id);
    if (currentRetryCount >= MAX_AI_RETRIES) {
      logger.info({ conversationId: conversation.id, retryCount: currentRetryCount }, 'Max retries reached, transferring');
      
      await transferToHuman(
        tenantId,
        conversation.id,
        'Máximo de tentativas de resposta da IA atingido'
      );
      
      return { processed: true, transferred: true, reason: 'max_retries_reached' };
    }

    // 7. Check token limit before calling AI
    const tokenStatus = await checkTokenLimit(tenantId);
    if (!tokenStatus.canProceed) {
      logger.warn({ tenantId, usage: tokenStatus.currentUsage }, 'Token limit exceeded, transferring to human');
      
      await transferToHuman(
        tenantId,
        conversation.id,
        'Limite de processamento excedido - transferido para atendente'
      );
      
      return { processed: true, transferred: true, reason: 'token_limit_exceeded' };
    }

    // 8. Build context (includes 7-day summarization)
    const context = await buildCompleteContext(
      tenantId,
      remoteNumber,
      conversation.id,
      botConfig
    );

    // 9. Format system prompt with context
    const systemPromptWithContext = `${botConfig.systemPrompt}\n\n${formatContextForPrompt(context)}`;

    // 10. Get conversation history for AI
    const historyMessages = context.conversation?.recentMessages?.map(m => ({
      senderType: m.senderType,
      content: m.content,
    })) || [];

    // 11. Generate AI response with retry logic
    let aiResponse;
    let aiError = null;

    try {
      aiResponse = await sendChatCompletionWithRetry({
        messages: [
          { role: 'system', content: systemPromptWithContext },
          ...historyMessages.map(m => ({
            role: m.senderType === 'client' ? 'user' : 'assistant',
            content: m.content,
          })),
          { role: 'user', content: messageContent },
        ],
        model: botConfig.model,
        temperature: botConfig.temperature,
        maxTokens: botConfig.maxTokens,
        topP: botConfig.topP,
        frequencyPenalty: botConfig.frequencyPenalty,
        presencePenalty: botConfig.presencePenalty,
      }, tenantId);

      // Reset retry counter on success
      await resetRetryCounter(tenantId, conversation.id);

    } catch (error) {
      aiError = error;
      const newRetryCount = await incrementRetryCounter(tenantId, conversation.id);
      
      logger.error({ 
        error: error.message, 
        conversationId: conversation.id,
        retryCount: newRetryCount 
      }, 'AI response generation failed');

      // If max retries reached after this failure, transfer
      if (newRetryCount >= MAX_AI_RETRIES) {
        await transferToHuman(
          tenantId,
          conversation.id,
          `Falha na geração de resposta após ${MAX_AI_RETRIES} tentativas`
        );
        
        return { processed: true, transferred: true, reason: 'ai_failure_max_retries' };
      }

      // Return fallback message
      return { 
        processed: true, 
        transferred: false, 
        fallback: true,
        reason: 'ai_failure',
        retryCount: newRetryCount,
      };
    }

    // 12. Store AI response message
    const outboundMessage = await createMessage(tenantId, {
      conversationId: conversation.id,
      direction: 'outbound',
      senderType: 'ai',
      content: aiResponse.content,
      contentType: 'text',
      tokensUsed: aiResponse.tokensUsed,
      latencyMs: aiResponse.latencyMs,
      model: aiResponse.model,
      intent,
      confidence: aiResponse.finishReason === 'stop' ? 0.95 : 0.7,
    });

    // Track outbound activity
    await trackActivity(conversation.id, {
      type: 'outbound',
      messageId: outboundMessage.id,
      senderType: 'ai',
    });

    // Emit message event for admin dashboard
    emitConversationMessage(conversation, outboundMessage);

    // 13. Send response via WhatsApp
    await sendWhatsAppMessage({
      sessionName,
      remoteNumber,
      content: aiResponse.content,
    });

    // 14. Update conversation metadata
    await pool.query(
      `UPDATE ai_conversations
       SET metadata = jsonb_set(
         jsonb_set(
           COALESCE(metadata, '{}'::jsonb),
           '{lastIntent}',
           $3::jsonb
         ),
         '{lastInteractionAt}',
         to_jsonb(NOW())
       ),
       last_message_at = NOW(),
       updated_at = NOW()
       WHERE id = $2 AND tenant_id = $1`,
      [tenantId, conversation.id, JSON.stringify(intent)]
    );

    // Emit updated event for admin dashboard
    emitConversationUpdated(conversation, 'message', {
      intent,
      sentiment,
      tokensUsed: aiResponse.tokensUsed,
      latencyMs: aiResponse.latencyMs,
    });

    const processingTime = Date.now() - startTime;

    logger.info({
      tenantId,
      conversationId: conversation.id,
      messageId: inboundMessage.id,
      responseId: outboundMessage.id,
      tokensUsed: aiResponse.tokensUsed,
      latencyMs: aiResponse.latencyMs,
      processingTimeMs: processingTime,
      sentiment,
      intent,
    }, 'Inbound message processed by AI');

    return {
      processed: true,
      transferred: false,
      conversationId: conversation.id,
      response: aiResponse.content,
      tokensUsed: aiResponse.tokensUsed,
      latencyMs: aiResponse.latencyMs,
      processingTimeMs: processingTime,
      sentiment,
      intent,
    };

  } catch (error) {
    logger.error({ 
      error: error.message, 
      tenantId, 
      remoteNumber,
      processingTimeMs: Date.now() - startTime,
    }, 'Failed to process inbound message');

    throw new AppError(
      'Failed to process message',
      error.status || 500,
      { originalError: error.message },
      'CONVERSATION_ENGINE_ERROR'
    );
  }
};

/**
 * Resume a paused conversation
 */
export const resumeConversation = async (tenantId, conversationId) => {
  try {
    const conversation = await updateConversation(tenantId, conversationId, {
      status: 'active',
    });

    // Create system message
    await createMessage(tenantId, {
      conversationId,
      direction: 'outbound',
      senderType: 'system',
      content: 'Conversa retomada com o assistente virtual.',
      contentType: 'text',
    });

    logger.info({ tenantId, conversationId }, 'Conversation resumed');
    return conversation;
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to resume conversation');
    throw error;
  }
};

/**
 * Pause a conversation (manual hold)
 */
export const pauseConversation = async (tenantId, conversationId, reason) => {
  try {
    const conversation = await updateConversation(tenantId, conversationId, {
      status: 'paused',
    });

    // Create system message
    await createMessage(tenantId, {
      conversationId,
      direction: 'outbound',
      senderType: 'system',
      content: `Conversa pausada. Motivo: ${reason}`,
      contentType: 'text',
    });

    logger.info({ tenantId, conversationId, reason }, 'Conversation paused');
    return conversation;
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to pause conversation');
    throw error;
  }
};

/**
 * Get conversation statistics
 */
export const getConversationStats = async (tenantId, conversationId) => {
  try {
    // Get message counts
    const { rows: stats } = await pool.query(
      `SELECT 
        COUNT(*) as total_messages,
        COUNT(CASE WHEN direction = 'inbound' THEN 1 END) as inbound_count,
        COUNT(CASE WHEN direction = 'outbound' THEN 1 END) as outbound_count,
        COUNT(CASE WHEN sender_type = 'ai' THEN 1 END) as ai_responses,
        SUM(tokens_used) as total_tokens,
        AVG(latency_ms) as avg_latency,
        MIN(created_at) as first_message_at,
        MAX(created_at) as last_message_at
       FROM ai_messages
       WHERE tenant_id = $1 AND conversation_id = $2`,
      [tenantId, conversationId]
    );

    // Get sentiment distribution
    const { rows: sentiments } = await pool.query(
      `SELECT 
        sentiment,
        COUNT(*) as count
       FROM ai_messages
       WHERE tenant_id = $1 AND conversation_id = $2 AND sentiment IS NOT NULL
       GROUP BY sentiment`,
      [tenantId, conversationId]
    );

    return {
      ...stats[0],
      sentiments: sentiments.reduce((acc, s) => {
        acc[s.sentiment] = parseInt(s.count, 10);
        return acc;
      }, {}),
    };
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to get conversation stats');
    return null;
  }
};

export default {
  getOrCreateConversation,
  processInboundMessage,
  transferToHuman,
  resumeConversation,
  pauseConversation,
  getConversationStats,
  containsTransferKeywords,
  MAX_AI_RETRIES,
  TRANSFER_KEYWORDS,
};
