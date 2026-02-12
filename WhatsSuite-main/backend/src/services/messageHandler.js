import { AppError } from '../shared/errors.js';
import logger from '../infra/logging/logger.js';
import {
  getBotConfig,
  getConversationByPhone,
  isWithinBusinessHours,
  evaluateTransferRules,
} from './aiAssistantService.js';
import { analyzeSentiment, extractIntent } from './groqApiService.js';

// ============================================
// Message Handler Service
// Routes inbound messages between AI and human handling
// ============================================

// Keywords that trigger immediate transfer to human
const TRANSFER_KEYWORDS = [
  'atendente', 'humano', 'pessoa', 'agente', 'supervisor',
  'falar com atendente', 'falar com humano', 'quero pessoa',
  'não quero robô', 'não quero bot', 'falar com alguém',
  'transferir', 'transferência', 'atendimento humano'
];

/**
 * Check if message contains transfer keywords
 */
const containsTransferKeywords = (message) => {
  if (!message) return false;
  const normalizedMessage = message.toLowerCase().trim();
  return TRANSFER_KEYWORDS.some(keyword => normalizedMessage.includes(keyword.toLowerCase()));
};

/**
 * Get routing decision for an inbound message
 * Returns: { route: 'ai' | 'human', reason: string, context?: object }
 */
export const getRoutingDecision = async ({
  tenantId,
  clientPhone,
  clientName,
  messageContent,
  whatsappSessionId,
  chatId,
}) => {
  try {
    // 1. Check if bot is configured and active
    const botConfig = await getBotConfig(tenantId);
    if (!botConfig) {
      return {
        route: 'human',
        reason: 'Bot not configured',
      };
    }

    if (!botConfig.isActive) {
      return {
        route: 'human',
        reason: 'Bot is inactive',
      };
    }

    if (!botConfig.autoReplyEnabled) {
      return {
        route: 'human',
        reason: 'Auto-reply disabled',
      };
    }

    // 2. Check business hours if configured
    if (botConfig.businessHoursOnly) {
      const withinHours = await isWithinBusinessHours(tenantId);
      if (!withinHours) {
        return {
          route: 'human',
          reason: 'Outside business hours',
          context: {
            businessHoursStart: botConfig.businessHoursStart,
            businessHoursEnd: botConfig.businessHoursEnd,
            businessDays: botConfig.businessDays,
          },
        };
      }
    }

    // 3. Check for existing conversation
    const existingConversation = await getConversationByPhone(tenantId, clientPhone);

    // If there's an active or paused conversation, check its status
    if (existingConversation) {
      // If already transferred, route to human
      if (existingConversation.status === 'transferred') {
        return {
          route: 'human',
          reason: 'Conversation already transferred to human',
          context: { conversationId: existingConversation.id },
        };
      }

      // If closed, allow new AI conversation (will be created)
      if (existingConversation.status === 'closed') {
        // Continue to AI routing
      }

      // If active or paused, check for transfer keywords
      if (['active', 'paused'].includes(existingConversation.status)) {
        // Check for explicit transfer request
        if (containsTransferKeywords(messageContent)) {
          return {
            route: 'human',
            reason: 'Transfer keywords detected',
            context: {
              conversationId: existingConversation.id,
              keywords: TRANSFER_KEYWORDS.filter(kw => messageContent.toLowerCase().includes(kw)),
            },
          };
        }

        // Check AI retry count
        const retryCount = existingConversation.metadata?.aiRetryCount || 0;
        if (retryCount >= 3) {
          return {
            route: 'human',
            reason: 'Max AI retry count reached',
            context: {
              conversationId: existingConversation.id,
              retryCount,
            },
          };
        }

        // Check transfer rules
        const context = {
          sentiment: await analyzeSentiment(messageContent, botConfig, tenantId),
          intent: await extractIntent(messageContent, botConfig, tenantId),
          messageCount: existingConversation.metadata?.messageCount || 0,
          isBusinessHours: await isWithinBusinessHours(tenantId),
        };

        const triggeredRule = await evaluateTransferRules(
          tenantId,
          existingConversation,
          messageContent,
          context
        );

        if (triggeredRule) {
          return {
            route: 'human',
            reason: `Transfer rule triggered: ${triggeredRule.name}`,
            context: {
              conversationId: existingConversation.id,
              ruleId: triggeredRule.id,
              ruleName: triggeredRule.name,
              triggerType: triggeredRule.triggerType,
            },
          };
        }
      }
    }

    // 4. New conversation - check for transfer keywords in first message
    if (!existingConversation || existingConversation.status === 'closed') {
      if (containsTransferKeywords(messageContent)) {
        return {
          route: 'human',
          reason: 'Transfer keywords detected in first message',
          context: {
            keywords: TRANSFER_KEYWORDS.filter(kw => messageContent.toLowerCase().includes(kw)),
          },
        };
      }
    }

    // Default: Route to AI
    return {
      route: 'ai',
      reason: 'All checks passed for AI handling',
      context: {
        conversationId: existingConversation?.id || null,
        botConfigId: botConfig.id,
      },
    };

  } catch (error) {
    logger.error({
      error: error.message,
      tenantId,
      clientPhone,
    }, 'Error in routing decision, defaulting to human');

    // Fail-safe: route to human on error
    return {
      route: 'human',
      reason: 'Routing error occurred',
      context: { error: error.message },
    };
  }
};

/**
 * Process message with routing logic
 * This is the main entry point for inbound messages
 */
export const processMessageWithRouting = async ({
  tenantId,
  sessionName,
  remoteNumber,
  clientName,
  messageContent,
  chatId,
  messageId,
}) => {
  // Get routing decision
  const routing = await getRoutingDecision({
    tenantId,
    clientPhone: remoteNumber,
    clientName,
    messageContent,
    whatsappSessionId: sessionName,
    chatId,
  });

  logger.info({
    tenantId,
    remoteNumber,
    route: routing.route,
    reason: routing.reason,
  }, 'Message routing decision');

  if (routing.route === 'human') {
    // Return without AI processing - message is stored in chat for human handling
    return {
      processed: true,
      routedTo: 'human',
      reason: routing.reason,
      context: routing.context,
    };
  }

  // Route to AI - import here to avoid circular dependency
  const { processInboundMessage } = await import('./conversationEngine.js');
  
  const aiResult = await processInboundMessage({
    tenantId,
    sessionName,
    remoteNumber,
    clientName,
    messageContent,
    chatId,
    messageId,
  });

  return {
    ...aiResult,
    routedTo: 'ai',
    routingReason: routing.reason,
  };
};

export default {
  getRoutingDecision,
  processMessageWithRouting,
  TRANSFER_KEYWORDS,
};
