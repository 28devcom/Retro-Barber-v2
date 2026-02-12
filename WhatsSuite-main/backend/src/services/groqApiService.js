import { AppError } from '../shared/errors.js';
import logger from '../infra/logging/logger.js';
import env from '../config/env.js';
import redisClient, { ensureRedisConnection } from '../infra/cache/redisClient.js';

// ============================================
// Groq API Service
// Handles interactions with Groq Cloud API for LLM inference
// Includes retry logic with backoff and token accounting
// ============================================

const GROQ_API_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';
const DEFAULT_MAX_TOKENS = 1024;
const DEFAULT_TEMPERATURE = 0.7;

// Retry configuration
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 60000; // 60 seconds between retries
const RETRY_STATUS_CODES = [429, 500, 502, 503, 504];

// Token limit configuration
const DAILY_TOKEN_LIMIT = 100000;
const TOKEN_ALERT_THRESHOLD = 0.8; // 80%
const TOKEN_USAGE_KEY_PREFIX = 'groq:daily_tokens:';
const TOKEN_ALERT_SENT_KEY_PREFIX = 'groq:alert_sent:';

// Available models on Groq
export const GROQ_MODELS = {
  'llama-3.3-70b-versatile': {
    name: 'Llama 3.3 70B Versatile',
    maxTokens: 8192,
    description: 'Meta\'s Llama 3.3 70B - General purpose, fast',
  },
  'llama-3.1-8b-instant': {
    name: 'Llama 3.1 8B Instant',
    maxTokens: 8192,
    description: 'Meta\'s Llama 3.1 8B - Fastest responses',
  },
  'mixtral-8x7b-32768': {
    name: 'Mixtral 8x7B',
    maxTokens: 32768,
    description: 'Mistral AI Mixtral - Long context',
  },
  'gemma2-9b-it': {
    name: 'Gemma 2 9B IT',
    maxTokens: 8192,
    description: 'Google Gemma 2 - Efficient',
  },
};

/**
 * Get Redis key for daily token usage
 */
const getTokenUsageKey = (tenantId) => {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  return `${TOKEN_USAGE_KEY_PREFIX}${tenantId}:${today}`;
};

/**
 * Get Redis key for alert sent flag
 */
const getAlertSentKey = (tenantId) => {
  const today = new Date().toISOString().split('T')[0];
  return `${TOKEN_ALERT_SENT_KEY_PREFIX}${tenantId}:${today}`;
};

/**
 * Record token usage in Redis
 */
export const recordTokenUsage = async (tenantId, usage) => {
  try {
    await ensureRedisConnection();
    
    const key = getTokenUsageKey(tenantId);
    const { prompt_tokens = 0, completion_tokens = 0, total_tokens = 0 } = usage;
    
    // Increment counters
    await redisClient.hIncrBy(key, 'prompt_tokens', prompt_tokens);
    await redisClient.hIncrBy(key, 'completion_tokens', completion_tokens);
    await redisClient.hIncrBy(key, 'total_tokens', total_tokens);
    await redisClient.hIncrBy(key, 'request_count', 1);
    
    // Set expiration to end of day
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const secondsUntilMidnight = Math.floor((tomorrow - now) / 1000);
    
    await redisClient.expire(key, secondsUntilMidnight);
    
    logger.debug({ 
      tenantId, 
      promptTokens: prompt_tokens,
      completionTokens: completion_tokens,
      totalTokens: total_tokens,
    }, 'Token usage recorded');
    
    return true;
  } catch (error) {
    logger.error({ error: error.message, tenantId }, 'Failed to record token usage');
    return false;
  }
};

/**
 * Get current token usage for tenant
 */
export const getTokenUsage = async (tenantId) => {
  try {
    await ensureRedisConnection();
    
    const key = getTokenUsageKey(tenantId);
    const usage = await redisClient.hGetAll(key);
    
    return {
      promptTokens: parseInt(usage.prompt_tokens || '0', 10),
      completionTokens: parseInt(usage.completion_tokens || '0', 10),
      totalTokens: parseInt(usage.total_tokens || '0', 10),
      requestCount: parseInt(usage.request_count || '0', 10),
    };
  } catch (error) {
    logger.error({ error: error.message, tenantId }, 'Failed to get token usage');
    return {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      requestCount: 0,
    };
  }
};

/**
 * Reset token usage for tenant (for testing or manual reset)
 */
export const resetTokenUsage = async (tenantId) => {
  try {
    await ensureRedisConnection();
    
    const key = getTokenUsageKey(tenantId);
    const alertKey = getAlertSentKey(tenantId);
    
    await redisClient.del(key);
    await redisClient.del(alertKey);
    
    logger.info({ tenantId }, 'Token usage reset');
    return true;
  } catch (error) {
    logger.error({ error: error.message, tenantId }, 'Failed to reset token usage');
    return false;
  }
};

/**
 * Check token limit and emit alert if at 80%
 */
export const checkTokenLimit = async (tenantId) => {
  try {
    const usage = await getTokenUsage(tenantId);
    const usagePercent = usage.totalTokens / DAILY_TOKEN_LIMIT;
    const alertThreshold = DAILY_TOKEN_LIMIT * TOKEN_ALERT_THRESHOLD;
    
    // Check if we should emit alert (at 80% and not yet sent today)
    if (usage.totalTokens >= alertThreshold && usagePercent < 1) {
      const alertKey = getAlertSentKey(tenantId);
      const alertSent = await redisClient.get(alertKey);
      
      if (!alertSent) {
        // Emit alert
        logger.warn({
          tenantId,
          currentUsage: usage.totalTokens,
          limit: DAILY_TOKEN_LIMIT,
          percent: Math.round(usagePercent * 100),
        }, 'Groq token usage alert: 80% of daily limit reached');
        
        // Set alert sent flag with expiration
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        const secondsUntilMidnight = Math.floor((tomorrow - now) / 1000);
        
        await redisClient.setEx(alertKey, secondsUntilMidnight, '1');
        
        // TODO: Integrate with notification service to send email/dashboard alert
      }
    }
    
    return {
      canProceed: usage.totalTokens < DAILY_TOKEN_LIMIT,
      currentUsage: usage.totalTokens,
      limit: DAILY_TOKEN_LIMIT,
      remaining: Math.max(0, DAILY_TOKEN_LIMIT - usage.totalTokens),
      percentUsed: Math.round(usagePercent * 100),
      limitExceeded: usage.totalTokens >= DAILY_TOKEN_LIMIT,
    };
  } catch (error) {
    logger.error({ error: error.message, tenantId }, 'Failed to check token limit');
    // Fail safe - allow proceeding if we can't check
    return { canProceed: true, currentUsage: 0, limit: DAILY_TOKEN_LIMIT, remaining: DAILY_TOKEN_LIMIT, percentUsed: 0 };
  }
};

/**
 * Delay function for retries
 */
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Check if error is retryable
 */
const isRetryableError = (error) => {
  if (error.status && RETRY_STATUS_CODES.includes(error.status)) {
    return true;
  }
  if (error.code === 'ETIMEDOUT' || error.code === 'ECONNRESET' || error.code === 'ECONNREFUSED') {
    return true;
  }
  return false;
};

/**
 * Make a request to the Groq API with retry logic
 */
const makeGroqRequestWithRetry = async (endpoint, options = {}, tenantId = null) => {
  const apiKey = env.groqApiKey || process.env.GROQ_API_KEY;
  
  if (!apiKey) {
    throw new AppError('Groq API key not configured', 500, null, 'GROQ_API_KEY_MISSING');
  }

  const url = `${GROQ_API_BASE_URL}${endpoint}`;
  
  const fetchOptions = {
    method: options.method || 'GET',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  if (options.body && typeof options.body === 'object') {
    fetchOptions.body = JSON.stringify(options.body);
  }

  let lastError;
  
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const startTime = Date.now();
    
    try {
      const response = await fetch(url, fetchOptions);
      const latencyMs = Date.now() - startTime;
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.error?.message || `Groq API error: ${response.status}`;
        
        const error = new AppError(errorMessage, response.status, errorData, 'GROQ_API_ERROR');
        
        // Check if we should retry
        if (attempt < MAX_RETRIES - 1 && isRetryableError(error)) {
          logger.warn({ 
            attempt: attempt + 1,
            maxRetries: MAX_RETRIES,
            status: response.status,
            endpoint,
          }, `Groq API request failed, retrying in ${RETRY_DELAY_MS}ms...`);
          
          await delay(RETRY_DELAY_MS);
          continue;
        }
        
        throw error;
      }

      const data = await response.json();
      
      logger.debug({ 
        endpoint, 
        latencyMs,
        model: data.model,
        usage: data.usage,
        attempt: attempt + 1,
      }, 'Groq API request successful');

      // Record token usage if tenantId provided
      if (tenantId && data.usage) {
        await recordTokenUsage(tenantId, data.usage);
      }

      return { ...data, latencyMs };
      
    } catch (error) {
      lastError = error;
      
      // Don't retry on client errors (4xx except 429)
      if (error.status >= 400 && error.status < 500 && error.status !== 429) {
        throw error;
      }
      
      // Check if we should retry
      if (attempt < MAX_RETRIES - 1 && isRetryableError(error)) {
        logger.warn({ 
          attempt: attempt + 1,
          maxRetries: MAX_RETRIES,
          error: error.message,
          endpoint,
        }, `Groq API request failed, retrying in ${RETRY_DELAY_MS}ms...`);
        
        await delay(RETRY_DELAY_MS);
      } else {
        break;
      }
    }
  }

  // All retries exhausted
  logger.error({ 
    endpoint, 
    error: lastError?.message,
    attempts: MAX_RETRIES,
  }, 'Groq API request failed after all retries');

  throw lastError || new AppError('Failed after all retries', 500, null, 'GROQ_MAX_RETRIES_EXCEEDED');
};

/**
 * Make a request to the Groq API (without retry)
 */
const makeGroqRequest = async (endpoint, options = {}) => {
  const apiKey = env.groqApiKey || process.env.GROQ_API_KEY;
  
  if (!apiKey) {
    throw new AppError('Groq API key not configured', 500, null, 'GROQ_API_KEY_MISSING');
  }

  const url = `${GROQ_API_BASE_URL}${endpoint}`;
  
  const fetchOptions = {
    method: options.method || 'GET',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  if (options.body && typeof options.body === 'object') {
    fetchOptions.body = JSON.stringify(options.body);
  }

  const startTime = Date.now();
  
  try {
    const response = await fetch(url, fetchOptions);
    const latencyMs = Date.now() - startTime;
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error?.message || `Groq API error: ${response.status}`;
      
      logger.error({ 
        status: response.status, 
        endpoint, 
        latencyMs,
        error: errorData 
      }, 'Groq API request failed');
      
      throw new AppError(errorMessage, response.status, errorData, 'GROQ_API_ERROR');
    }

    const data = await response.json();
    
    logger.debug({ 
      endpoint, 
      latencyMs,
      model: data.model,
      usage: data.usage,
    }, 'Groq API request successful');

    return { ...data, latencyMs };
  } catch (error) {
    if (error instanceof AppError) throw error;
    
    logger.error({ endpoint, error: error.message }, 'Groq API request failed');
    throw new AppError(`Failed to connect to Groq API: ${error.message}`, 500, null, 'GROQ_CONNECTION_ERROR');
  }
};

/**
 * Send a chat completion request to Groq (without retry)
 */
export const sendChatCompletion = async (options) => {
  const {
    messages,
    model = DEFAULT_MODEL,
    temperature = DEFAULT_TEMPERATURE,
    maxTokens = DEFAULT_MAX_TOKENS,
    topP = 1.0,
    frequencyPenalty = 0,
    presencePenalty = 0,
    stream = false,
    tools,
    toolChoice,
    responseFormat,
  } = options;

  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    top_p: topP,
    frequency_penalty: frequencyPenalty,
    presence_penalty: presencePenalty,
    stream,
  };

  if (tools) body.tools = tools;
  if (toolChoice) body.tool_choice = toolChoice;
  if (responseFormat) body.response_format = responseFormat;

  const result = await makeGroqRequest('/chat/completions', {
    method: 'POST',
    body,
  });

  return {
    id: result.id,
    model: result.model,
    content: result.choices[0]?.message?.content || '',
    role: result.choices[0]?.message?.role || 'assistant',
    toolCalls: result.choices[0]?.message?.tool_calls,
    finishReason: result.choices[0]?.finish_reason,
    usage: result.usage,
    latencyMs: result.latencyMs,
  };
};

/**
 * Send a chat completion request to Groq with retry logic
 */
export const sendChatCompletionWithRetry = async (options, tenantId = null) => {
  // Check token limit before proceeding
  if (tenantId) {
    const tokenStatus = await checkTokenLimit(tenantId);
    if (!tokenStatus.canProceed) {
      throw new AppError(
        `Daily token limit exceeded: ${tokenStatus.currentUsage}/${tokenStatus.limit}`,
        429,
        tokenStatus,
        'GROQ_TOKEN_LIMIT_EXCEEDED'
      );
    }
  }

  const {
    messages,
    model = DEFAULT_MODEL,
    temperature = DEFAULT_TEMPERATURE,
    maxTokens = DEFAULT_MAX_TOKENS,
    topP = 1.0,
    frequencyPenalty = 0,
    presencePenalty = 0,
    stream = false,
    tools,
    toolChoice,
    responseFormat,
  } = options;

  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    top_p: topP,
    frequency_penalty: frequencyPenalty,
    presence_penalty: presencePenalty,
    stream,
  };

  if (tools) body.tools = tools;
  if (toolChoice) body.tool_choice = toolChoice;
  if (responseFormat) body.response_format = responseFormat;

  const result = await makeGroqRequestWithRetry('/chat/completions', {
    method: 'POST',
    body,
  }, tenantId);

  return {
    id: result.id,
    model: result.model,
    content: result.choices[0]?.message?.content || '',
    role: result.choices[0]?.message?.role || 'assistant',
    toolCalls: result.choices[0]?.message?.tool_calls,
    finishReason: result.choices[0]?.finish_reason,
    usage: result.usage,
    latencyMs: result.latencyMs,
  };
};

/**
 * Generate AI response for a customer message
 */
export const generateAIResponse = async (options) => {
  const {
    customerMessage,
    conversationHistory = [],
    systemPrompt,
    botConfig = {},
    context = {},
    tenantId = null,
  } = options;

  const messages = [
    { role: 'system', content: systemPrompt || botConfig.systemPrompt || DEFAULT_SYSTEM_PROMPT },
    ...conversationHistory.map(msg => ({
      role: msg.senderType === 'client' ? 'user' : 'assistant',
      content: msg.content,
    })),
    { role: 'user', content: customerMessage },
  ];

  // Add context about available services if provided
  if (context.services && context.services.length > 0) {
    const servicesInfo = context.services.map(s => `- ${s.name}: R$ ${s.price} (${s.duration}min)`).join('\n');
    messages[0].content += `\n\nServiços disponíveis:\n${servicesInfo}`;
  }

  // Add context about barbers if provided
  if (context.barbers && context.barbers.length > 0) {
    const barbersInfo = context.barbers.map(b => `- ${b.name}: ${b.specialties?.join(', ')}`).join('\n');
    messages[0].content += `\n\nBarbeiros disponíveis:\n${barbersInfo}`;
  }

  // Add business hours context
  if (context.businessHours) {
    messages[0].content += `\n\nHorário de funcionamento: ${context.businessHours}`;
  }

  const startTime = Date.now();
  
  try {
    const result = await sendChatCompletionWithRetry({
      messages,
      model: botConfig.model || DEFAULT_MODEL,
      temperature: botConfig.temperature ?? DEFAULT_TEMPERATURE,
      maxTokens: botConfig.maxTokens || DEFAULT_MAX_TOKENS,
      topP: botConfig.topP ?? 1.0,
      frequencyPenalty: botConfig.frequencyPenalty ?? 0,
      presencePenalty: botConfig.presencePenalty ?? 0,
    }, tenantId);

    return {
      content: result.content,
      model: result.model,
      tokensUsed: result.usage?.total_tokens,
      promptTokens: result.usage?.prompt_tokens,
      completionTokens: result.usage?.completion_tokens,
      latencyMs: result.latencyMs,
      finishReason: result.finishReason,
    };
  } catch (error) {
    logger.error({ error: error.message, customerMessage }, 'Failed to generate AI response');
    throw error;
  }
};

/**
 * Analyze sentiment of a message
 */
export const analyzeSentiment = async (message, botConfig = {}, tenantId = null) => {
  const sentimentPrompt = `Analyze the sentiment of the following message. Respond with exactly one word: POSITIVE, NEUTRAL, or NEGATIVE.\n\nMessage: "${message}"`;

  try {
    const result = await sendChatCompletionWithRetry({
      messages: [{ role: 'user', content: sentimentPrompt }],
      model: botConfig.model || DEFAULT_MODEL,
      temperature: 0.1,
      maxTokens: 10,
    }, tenantId);

    const sentiment = result.content.trim().toLowerCase();
    
    if (sentiment.includes('positive')) return 'positive';
    if (sentiment.includes('negative')) return 'negative';
    return 'neutral';
  } catch (error) {
    logger.error({ error: error.message, message }, 'Sentiment analysis failed');
    return 'neutral';
  }
};

/**
 * Extract intent from a message
 */
export const extractIntent = async (message, botConfig = {}, tenantId = null) => {
  const intentPrompt = `Analyze the intent of the following customer message in a barbershop context. 
Possible intents: appointment_booking, service_inquiry, price_inquiry, availability_check, cancellation, reschedule, general_question, complaint, other.
Respond with just the intent identifier.\n\nMessage: "${message}"`;

  try {
    const result = await sendChatCompletionWithRetry({
      messages: [{ role: 'user', content: intentPrompt }],
      model: botConfig.model || DEFAULT_MODEL,
      temperature: 0.1,
      maxTokens: 20,
    }, tenantId);

    const intent = result.content.trim().toLowerCase().replace(/[^a-z_]/g, '');
    return intent || 'other';
  } catch (error) {
    logger.error({ error: error.message, message }, 'Intent extraction failed');
    return 'other';
  }
};

/**
 * Generate conversation summary
 */
export const generateSummary = async (messages, botConfig = {}) => {
  if (!messages || messages.length === 0) return '';

  const conversationText = messages.map(m => 
    `${m.senderType === 'client' ? 'Customer' : 'AI'}: ${m.content}`
  ).join('\n');

  const summaryPrompt = `Summarize the following conversation between a customer and an AI assistant. 
Keep it concise (2-3 sentences) and highlight key points.\n\n${conversationText}`;

  try {
    const result = await sendChatCompletion({
      messages: [{ role: 'user', content: summaryPrompt }],
      model: botConfig.model || DEFAULT_MODEL,
      temperature: 0.5,
      maxTokens: 150,
    });

    return result.content.trim();
  } catch (error) {
    logger.error({ error: error.message }, 'Summary generation failed');
    return '';
  }
};

/**
 * Check if Groq API is available and configured
 */
export const checkGroqHealth = async () => {
  const apiKey = env.groqApiKey || process.env.GROQ_API_KEY;
  
  if (!apiKey) {
    return { status: 'unconfigured', message: 'Groq API key not set' };
  }

  try {
    // Try to list models as a health check
    const response = await fetch(`${GROQ_API_BASE_URL}/models`, {
      headers: { 'Authorization': `Bearer ${apiKey}` },
    });

    if (response.ok) {
      return { status: 'healthy', message: 'Groq API connection successful' };
    }
    
    return { status: 'error', message: `Groq API returned ${response.status}` };
  } catch (error) {
    return { status: 'error', message: `Connection failed: ${error.message}` };
  }
};

/**
 * Get available models
 */
export const getAvailableModels = () => {
  return Object.entries(GROQ_MODELS).map(([id, info]) => ({
    id,
    ...info,
  }));
};

// Default system prompt for barbershop assistant
const DEFAULT_SYSTEM_PROMPT = `Você é um assistente virtual de uma barbearia de alta qualidade. 
Seu objetivo é ajudar os clientes com:
- Agendamento de horários
- Informações sobre serviços e preços
- Dúvidas frequentes
- Recomendações de barbeiros

Diretrizes:
- Seja sempre cordial, profissional e eficiente
- Use linguagem formal mas acolhedora
- Se não souber algo específico, ofereça transferir para um atendente humano
- Para agendamentos, colete: serviço desejado, data/hora preferida, e barbeiro de preferência (se houver)
- Confirme sempre os detalhes antes de finalizar
- Horários devem ser no formato HH:MM
- Preços devem ser em Reais (R$)`;

export default {
  sendChatCompletion,
  sendChatCompletionWithRetry,
  generateAIResponse,
  analyzeSentiment,
  extractIntent,
  generateSummary,
  checkGroqHealth,
  getAvailableModels,
  GROQ_MODELS,
  // Token accounting
  recordTokenUsage,
  getTokenUsage,
  resetTokenUsage,
  checkTokenLimit,
  // Constants
  MAX_RETRIES,
  RETRY_DELAY_MS,
  DAILY_TOKEN_LIMIT,
  TOKEN_ALERT_THRESHOLD,
};
