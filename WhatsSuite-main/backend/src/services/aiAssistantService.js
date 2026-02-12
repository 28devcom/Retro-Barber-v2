import { AppError } from '../shared/errors.js';
import pool from '../infra/db/postgres.js';
import logger from '../infra/logging/logger.js';

// ============================================
// AI Assistant Service
// Handles bot configuration, conversations, messages, and transfer rules
// ============================================

let cachedDefaultTenant = null;

const defaultTenant = async () => {
  if (cachedDefaultTenant) return cachedDefaultTenant;
  const { rows } = await pool.query("SELECT id FROM tenants WHERE name = 'default' LIMIT 1");
  cachedDefaultTenant = rows[0]?.id || null;
  return cachedDefaultTenant;
};

export const resolveTenantId = async (userId = null) => {
  if (userId) {
    const res = await pool.query('SELECT tenant_id FROM users WHERE id = $1 LIMIT 1', [userId]);
    if (res.rows[0]?.tenant_id) return res.rows[0].tenant_id;
  }
  return defaultTenant();
};

// Mappers
const mapBotConfig = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  name: row.name,
  description: row.description,
  model: row.model,
  systemPrompt: row.system_prompt,
  temperature: row.temperature,
  maxTokens: row.max_tokens,
  topP: row.top_p,
  frequencyPenalty: row.frequency_penalty,
  presencePenalty: row.presence_penalty,
  isActive: row.is_active,
  autoReplyEnabled: row.auto_reply_enabled,
  handoffEnabled: row.handoff_enabled,
  businessHoursOnly: row.business_hours_only,
  businessHoursStart: row.business_hours_start,
  businessHoursEnd: row.business_hours_end,
  businessDays: row.business_days,
  responseDelaySeconds: row.response_delay_seconds,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapConversation = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  clientPhone: row.client_phone,
  clientName: row.client_name,
  whatsappSessionId: row.whatsapp_session_id,
  chatId: row.chat_id,
  status: row.status,
  priority: row.priority,
  assignedAgentId: row.assigned_agent_id,
  aiBotConfigId: row.ai_bot_config_id,
  context: row.context || {},
  metadata: row.metadata || {},
  lastMessageAt: row.last_message_at,
  transferredAt: row.transferred_at,
  transferReason: row.transfer_reason,
  closedAt: row.closed_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapMessage = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  conversationId: row.conversation_id,
  direction: row.direction,
  senderType: row.sender_type,
  senderId: row.sender_id,
  content: row.content,
  contentType: row.content_type,
  tokensUsed: row.tokens_used,
  latencyMs: row.latency_ms,
  model: row.model,
  sentiment: row.sentiment,
  intent: row.intent,
  confidence: row.confidence,
  metadata: row.metadata || {},
  externalId: row.external_id,
  deliveredAt: row.delivered_at,
  readAt: row.read_at,
  failedAt: row.failed_at,
  failureReason: row.failure_reason,
  createdAt: row.created_at,
});

const mapTransferRule = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  name: row.name,
  description: row.description,
  triggerType: row.trigger_type,
  triggerConditions: row.trigger_conditions || {},
  keywords: row.keywords || [],
  sentimentThreshold: row.sentiment_threshold,
  intentPatterns: row.intent_patterns || [],
  noResolutionCount: row.no_resolution_count,
  action: row.action,
  targetQueueId: row.target_queue_id,
  targetAgentId: row.target_agent_id,
  priorityOverride: row.priority_override,
  messageTemplate: row.message_template,
  isActive: row.is_active,
  orderIndex: row.order_index,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// Bot Configuration Service Methods
export const getBotConfig = async (tenantId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { rows } = await pool.query(
    'SELECT * FROM ai_bot_config WHERE tenant_id = $1 LIMIT 1',
    [tenantId]
  );
  return rows[0] ? mapBotConfig(rows[0]) : null;
};

export const createOrUpdateBotConfig = async (tenantId, config) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const {
    name = 'AI Assistant',
    description,
    model = 'llama-3.3-70b-versatile',
    systemPrompt,
    temperature = 0.7,
    maxTokens = 1024,
    topP = 1.0,
    frequencyPenalty = 0,
    presencePenalty = 0,
    isActive = true,
    autoReplyEnabled = true,
    handoffEnabled = true,
    businessHoursOnly = false,
    businessHoursStart = '09:00',
    businessHoursEnd = '18:00',
    businessDays = [1, 2, 3, 4, 5],
    responseDelaySeconds = 0,
  } = config;

  const { rows } = await pool.query(
    `INSERT INTO ai_bot_config (
      tenant_id, name, description, model, system_prompt, temperature, max_tokens,
      top_p, frequency_penalty, presence_penalty, is_active, auto_reply_enabled,
      handoff_enabled, business_hours_only, business_hours_start, business_hours_end,
      business_days, response_delay_seconds
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
    ON CONFLICT (tenant_id) DO UPDATE SET
      name = EXCLUDED.name,
      description = EXCLUDED.description,
      model = EXCLUDED.model,
      system_prompt = EXCLUDED.system_prompt,
      temperature = EXCLUDED.temperature,
      max_tokens = EXCLUDED.max_tokens,
      top_p = EXCLUDED.top_p,
      frequency_penalty = EXCLUDED.frequency_penalty,
      presence_penalty = EXCLUDED.presence_penalty,
      is_active = EXCLUDED.is_active,
      auto_reply_enabled = EXCLUDED.auto_reply_enabled,
      handoff_enabled = EXCLUDED.handoff_enabled,
      business_hours_only = EXCLUDED.business_hours_only,
      business_hours_start = EXCLUDED.business_hours_start,
      business_hours_end = EXCLUDED.business_hours_end,
      business_days = EXCLUDED.business_days,
      response_delay_seconds = EXCLUDED.response_delay_seconds,
      updated_at = NOW()
    RETURNING *`,
    [
      tenantId, name, description, model, systemPrompt, temperature, maxTokens,
      topP, frequencyPenalty, presencePenalty, isActive, autoReplyEnabled,
      handoffEnabled, businessHoursOnly, businessHoursStart, businessHoursEnd,
      businessDays, responseDelaySeconds,
    ]
  );

  logger.info({ tenantId, botConfigId: rows[0]?.id }, 'AI bot configuration updated');
  return mapBotConfig(rows[0]);
};

// Conversation Service Methods
export const createConversation = async (tenantId, data) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const {
    clientPhone,
    clientName,
    whatsappSessionId,
    chatId,
    status = 'active',
    priority = 'normal',
    aiBotConfigId,
    context = {},
    metadata = {},
  } = data;

  const { rows } = await pool.query(
    `INSERT INTO ai_conversations (
      tenant_id, client_phone, client_name, whatsapp_session_id, chat_id,
      status, priority, ai_bot_config_id, context, metadata, last_message_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW()) RETURNING *`,
    [tenantId, clientPhone, clientName, whatsappSessionId, chatId, status, priority, aiBotConfigId, context, metadata]
  );

  logger.info({ tenantId, conversationId: rows[0]?.id, clientPhone }, 'AI conversation created');
  return mapConversation(rows[0]);
};

export const getConversationById = async (tenantId, conversationId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { rows } = await pool.query(
    'SELECT * FROM ai_conversations WHERE tenant_id = $1 AND id = $2 LIMIT 1',
    [tenantId, conversationId]
  );
  return rows[0] ? mapConversation(rows[0]) : null;
};

export const getConversationByPhone = async (tenantId, clientPhone, status = null) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  let query = 'SELECT * FROM ai_conversations WHERE tenant_id = $1 AND client_phone = $2';
  const params = [tenantId, clientPhone];
  
  if (status) {
    query += ' AND status = $3';
    params.push(status);
  }
  query += ' ORDER BY created_at DESC LIMIT 1';
  
  const { rows } = await pool.query(query, params);
  return rows[0] ? mapConversation(rows[0]) : null;
};

export const listConversations = async (tenantId, filters = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { status, assignedAgentId, priority, limit = 50, offset = 0 } = filters;
  let query = 'SELECT * FROM ai_conversations WHERE tenant_id = $1';
  const params = [tenantId];
  let paramIndex = 1;

  if (status) {
    paramIndex++;
    query += ` AND status = $${paramIndex}`;
    params.push(status);
  }

  if (assignedAgentId !== undefined) {
    paramIndex++;
    if (assignedAgentId === null) {
      query += ' AND assigned_agent_id IS NULL';
      paramIndex--;
    } else {
      query += ` AND assigned_agent_id = $${paramIndex}`;
      params.push(assignedAgentId);
    }
  }

  if (priority) {
    paramIndex++;
    query += ` AND priority = $${paramIndex}`;
    params.push(priority);
  }

  query += ' ORDER BY last_message_at DESC NULLS LAST, created_at DESC';
  paramIndex++;
  query += ` LIMIT $${paramIndex}`;
  params.push(limit);
  paramIndex++;
  query += ` OFFSET $${paramIndex}`;
  params.push(offset);

  const { rows } = await pool.query(query, params);
  return rows.map(mapConversation);
};

export const updateConversation = async (tenantId, conversationId, updates) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const allowedFields = [
    'status', 'priority', 'assigned_agent_id', 'ai_bot_config_id',
    'context', 'metadata', 'last_message_at', 'transferred_at',
    'transfer_reason', 'closed_at', 'chat_id', 'whatsapp_session_id'
  ];
  
  const setClauses = [];
  const values = [];
  let paramIndex = 0;

  for (const [key, value] of Object.entries(updates)) {
    const dbField = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    if (allowedFields.includes(dbField)) {
      paramIndex++;
      setClauses.push(`${dbField} = $${paramIndex}`);
      values.push(value);
    }
  }

  if (setClauses.length === 0) {
    return getConversationById(tenantId, conversationId);
  }

  paramIndex++;
  values.push(tenantId);
  paramIndex++;
  values.push(conversationId);

  const query = `
    UPDATE ai_conversations 
    SET ${setClauses.join(', ')}, updated_at = NOW()
    WHERE tenant_id = $${paramIndex - 1} AND id = $${paramIndex}
    RETURNING *`;

  const { rows } = await pool.query(query, values);
  
  if (rows.length === 0) {
    throw new AppError('Conversa não encontrada', 404);
  }

  logger.info({ tenantId, conversationId, updates }, 'AI conversation updated');
  return mapConversation(rows[0]);
};

export const transferConversation = async (tenantId, conversationId, reason, targetAgentId = null) => {
  const updates = {
    status: 'transferred',
    transferredAt: new Date().toISOString(),
    transferReason: reason,
  };
  
  if (targetAgentId) {
    updates.assignedAgentId = targetAgentId;
  }

  const result = await updateConversation(tenantId, conversationId, updates);
  logger.info({ tenantId, conversationId, reason, targetAgentId }, 'Conversation transferred to human agent');
  return result;
};

// Message Service Methods
export const createMessage = async (tenantId, data) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const {
    conversationId,
    direction,
    senderType,
    senderId,
    content,
    contentType = 'text',
    tokensUsed,
    latencyMs,
    model,
    sentiment,
    intent,
    confidence,
    metadata = {},
    externalId,
  } = data;

  const { rows } = await pool.query(
    `INSERT INTO ai_messages (
      tenant_id, conversation_id, direction, sender_type, sender_id,
      content, content_type, tokens_used, latency_ms, model, sentiment,
      intent, confidence, metadata, external_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
    [
      tenantId, conversationId, direction, senderType, senderId,
      content, contentType, tokensUsed, latencyMs, model, sentiment,
      intent, confidence, metadata, externalId,
    ]
  );

  // Update conversation last_message_at
  await pool.query(
    'UPDATE ai_conversations SET last_message_at = NOW(), updated_at = NOW() WHERE id = $1',
    [conversationId]
  );

  return mapMessage(rows[0]);
};

export const getMessageById = async (tenantId, messageId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { rows } = await pool.query(
    'SELECT * FROM ai_messages WHERE tenant_id = $1 AND id = $2 LIMIT 1',
    [tenantId, messageId]
  );
  return rows[0] ? mapMessage(rows[0]) : null;
};

export const listMessages = async (tenantId, conversationId, options = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { limit = 50, offset = 0 } = options;
  
  const { rows } = await pool.query(
    `SELECT * FROM ai_messages 
     WHERE tenant_id = $1 AND conversation_id = $2 
     ORDER BY created_at DESC 
     LIMIT $3 OFFSET $4`,
    [tenantId, conversationId, limit, offset]
  );
  return rows.map(mapMessage).reverse(); // Return in chronological order
};

export const updateMessageStatus = async (tenantId, messageId, status, data = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const fieldMap = {
    delivered: 'delivered_at',
    read: 'read_at',
    failed: 'failed_at',
  };
  
  const field = fieldMap[status];
  if (!field) throw new AppError('Status inválido', 400);

  const updates = [`${field} = NOW()`];
  const values = [];
  
  if (status === 'failed' && data.failureReason) {
    updates.push('failure_reason = $1');
    values.push(data.failureReason);
  }

  values.push(tenantId, messageId);

  const query = `
    UPDATE ai_messages 
    SET ${updates.join(', ')}
    WHERE tenant_id = $${values.length - 1} AND id = $${values.length}
    RETURNING *`;

  const { rows } = await pool.query(query, values);
  return rows[0] ? mapMessage(rows[0]) : null;
};

// Transfer Rule Service Methods
export const createTransferRule = async (tenantId, data) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const {
    name,
    description,
    triggerType,
    triggerConditions = {},
    keywords,
    sentimentThreshold,
    intentPatterns,
    noResolutionCount,
    action = 'transfer',
    targetQueueId,
    targetAgentId,
    priorityOverride,
    messageTemplate,
    isActive = true,
    orderIndex = 0,
  } = data;

  const { rows } = await pool.query(
    `INSERT INTO ai_transfer_rules (
      tenant_id, name, description, trigger_type, trigger_conditions, keywords,
      sentiment_threshold, intent_patterns, no_resolution_count, action,
      target_queue_id, target_agent_id, priority_override, message_template,
      is_active, order_index
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING *`,
    [
      tenantId, name, description, triggerType, JSON.stringify(triggerConditions), keywords,
      sentimentThreshold, intentPatterns, noResolutionCount, action,
      targetQueueId, targetAgentId, priorityOverride, messageTemplate,
      isActive, orderIndex,
    ]
  );

  logger.info({ tenantId, ruleId: rows[0]?.id, name }, 'Transfer rule created');
  return mapTransferRule(rows[0]);
};

export const getTransferRuleById = async (tenantId, ruleId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { rows } = await pool.query(
    'SELECT * FROM ai_transfer_rules WHERE tenant_id = $1 AND id = $2 LIMIT 1',
    [tenantId, ruleId]
  );
  return rows[0] ? mapTransferRule(rows[0]) : null;
};

export const listTransferRules = async (tenantId, filters = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { isActive = true } = filters;
  
  let query = 'SELECT * FROM ai_transfer_rules WHERE tenant_id = $1';
  const params = [tenantId];
  
  if (isActive !== undefined) {
    query += ' AND is_active = $2';
    params.push(isActive);
  }
  
  query += ' ORDER BY order_index ASC, created_at ASC';
  
  const { rows } = await pool.query(query, params);
  return rows.map(mapTransferRule);
};

export const updateTransferRule = async (tenantId, ruleId, updates) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const allowedFields = [
    'name', 'description', 'trigger_type', 'trigger_conditions', 'keywords',
    'sentiment_threshold', 'intent_patterns', 'no_resolution_count', 'action',
    'target_queue_id', 'target_agent_id', 'priority_override', 'message_template',
    'is_active', 'order_index'
  ];
  
  const setClauses = [];
  const values = [];
  let paramIndex = 0;

  for (const [key, value] of Object.entries(updates)) {
    const dbField = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    if (allowedFields.includes(dbField)) {
      paramIndex++;
      setClauses.push(`${dbField} = $${paramIndex}`);
      values.push(key === 'triggerConditions' ? JSON.stringify(value) : value);
    }
  }

  if (setClauses.length === 0) {
    return getTransferRuleById(tenantId, ruleId);
  }

  paramIndex++;
  values.push(tenantId);
  paramIndex++;
  values.push(ruleId);

  const query = `
    UPDATE ai_transfer_rules 
    SET ${setClauses.join(', ')}, updated_at = NOW()
    WHERE tenant_id = $${paramIndex - 1} AND id = $${paramIndex}
    RETURNING *`;

  const { rows } = await pool.query(query, values);
  
  if (rows.length === 0) {
    throw new AppError('Regra de transferência não encontrada', 404);
  }

  logger.info({ tenantId, ruleId, updates }, 'Transfer rule updated');
  return mapTransferRule(rows[0]);
};

export const deleteTransferRule = async (tenantId, ruleId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { rowCount } = await pool.query(
    'DELETE FROM ai_transfer_rules WHERE tenant_id = $1 AND id = $2',
    [tenantId, ruleId]
  );
  
  if (rowCount === 0) {
    throw new AppError('Regra de transferência não encontrada', 404);
  }

  logger.info({ tenantId, ruleId }, 'Transfer rule deleted');
  return true;
};

export const evaluateTransferRules = async (tenantId, conversation, messageContent, context = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const rules = await listTransferRules(tenantId, { isActive: true });
  
  for (const rule of rules) {
    let shouldTransfer = false;
    
    switch (rule.triggerType) {
      case 'keyword':
        if (rule.keywords && rule.keywords.length > 0) {
          const content = messageContent.toLowerCase();
          shouldTransfer = rule.keywords.some(kw => content.includes(kw.toLowerCase()));
        }
        break;
        
      case 'explicit_request':
        const explicitPhrases = ['falar com humano', 'atendente', 'pessoa', 'humano', 'agente', 'supervisor'];
        shouldTransfer = explicitPhrases.some(phrase => messageContent.toLowerCase().includes(phrase));
        break;
        
      case 'sentiment':
        if (context.sentiment && rule.sentimentThreshold) {
          const thresholdMap = { any: ['negative', 'very_negative'], negative: ['negative', 'very_negative'], very_negative: ['very_negative'] };
          shouldTransfer = thresholdMap[rule.sentimentThreshold]?.includes(context.sentiment);
        }
        break;
        
      case 'no_resolution':
        if (rule.noResolutionCount && context.messageCount >= rule.noResolutionCount) {
          shouldTransfer = true;
        }
        break;
        
      case 'business_hours':
        if (context.isBusinessHours === false) {
          shouldTransfer = true;
        }
        break;
        
      case 'queue_full':
        if (context.queueFull) {
          shouldTransfer = true;
        }
        break;
    }
    
    if (shouldTransfer) {
      logger.info({ tenantId, conversationId: conversation.id, ruleId: rule.id }, 'Transfer rule triggered');
      return rule;
    }
  }
  
  return null;
};

// Business Hours Check
export const isWithinBusinessHours = async (tenantId) => {
  const config = await getBotConfig(tenantId);
  if (!config || !config.businessHoursOnly) return true;
  
  const now = new Date();
  const currentDay = now.getDay();
  const currentTime = now.toTimeString().slice(0, 5);
  
  if (!config.businessDays.includes(currentDay)) return false;
  if (currentTime < config.businessHoursStart || currentTime > config.businessHoursEnd) return false;
  
  return true;
};
