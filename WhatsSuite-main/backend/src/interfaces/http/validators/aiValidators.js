import { body, param, query } from 'express-validator';

// ============================================
// Bot Configuration
// ============================================

export const updateBotConfigValidator = [
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Nome deve ter entre 1 e 255 caracteres'),
  
  body('model')
    .optional()
    .isString()
    .isIn(['llama-3.3-70b-versatile', 'llama-3.1-70b-versatile', 'gpt-4', 'gpt-3.5-turbo'])
    .withMessage('Modelo inválido'),
  
  body('temperature')
    .optional()
    .isFloat({ min: 0, max: 2 })
    .withMessage('Temperatura deve estar entre 0 e 2'),
  
  body('maxTokens')
    .optional()
    .isInt({ min: 1, max: 4096 })
    .withMessage('maxTokens deve estar entre 1 e 4096'),
  
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive deve ser booleano'),
  
  body('autoReplyEnabled')
    .optional()
    .isBoolean()
    .withMessage('autoReplyEnabled deve ser booleano'),
  
  body('handoffEnabled')
    .optional()
    .isBoolean()
    .withMessage('handoffEnabled deve ser booleano'),
];

// ============================================
// Conversations
// ============================================

export const listConversationsValidator = [
  query('status')
    .optional()
    .isIn(['active', 'waiting', 'transferred', 'completed', 'abandoned'])
    .withMessage('Status inválido'),
  
  query('priority')
    .optional()
    .isIn(['low', 'normal', 'high', 'urgent'])
    .withMessage('Prioridade inválida'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit deve estar entre 1 e 100')
    .toInt(),
  
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset deve ser não negativo')
    .toInt(),
];

export const transferConversationValidator = [
  param('id')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('ID da conversa inválido'),
  
  body('reason')
    .isString()
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Motivo deve ter entre 1 e 500 caracteres'),
  
  body('targetAgentId')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('ID do agente inválido'),
];

export const updatePriorityValidator = [
  param('id')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('ID da conversa inválido'),
  
  body('priority')
    .isIn(['low', 'normal', 'high', 'urgent'])
    .withMessage('Prioridade inválida'),
];

// ============================================
// Messages
// ============================================

export const createMessageValidator = [
  param('conversationId')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('ID da conversa inválido'),
  
  body('content')
    .isString()
    .trim()
    .isLength({ min: 1, max: 4000 })
    .withMessage('Conteúdo deve ter entre 1 e 4000 caracteres'),
  
  body('senderType')
    .optional()
    .isIn(['client', 'agent', 'bot'])
    .withMessage('Tipo de remetente inválido'),
  
  body('senderId')
    .optional()
    .isString()
    .withMessage('ID do remetente inválido'),
];

export const listMessagesValidator = [
  param('conversationId')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('ID da conversa inválido'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit deve estar entre 1 e 100')
    .toInt(),
  
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset deve ser não negativo')
    .toInt(),
];

// ============================================
// Transfer Rules
// ============================================

export const createTransferRuleValidator = [
  body('name')
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Nome deve ter entre 1 e 255 caracteres'),
  
  body('triggerType')
    .isIn(['keyword', 'explicit_request', 'sentiment', 'no_resolution', 'business_hours', 'queue_full'])
    .withMessage('Tipo de gatilho inválido'),
  
  body('keywords')
    .optional()
    .isArray()
    .withMessage('Keywords deve ser um array'),
  
  body('action')
    .optional()
    .isIn(['transfer', 'notify', 'tag', 'close'])
    .withMessage('Ação inválida'),
  
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive deve ser booleano'),
  
  body('orderIndex')
    .optional()
    .isInt({ min: 0 })
    .withMessage('orderIndex deve ser não negativo'),
];

export const updateTransferRuleValidator = [
  param('id')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('ID da regra inválido'),
  
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Nome deve ter entre 1 e 255 caracteres'),
  
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive deve ser booleano'),
  
  body('action')
    .optional()
    .isIn(['transfer', 'notify', 'tag', 'close'])
    .withMessage('Ação inválida'),
];

export const reorderTransferRulesValidator = [
  body('ruleIds')
    .isArray({ min: 1 })
    .withMessage('ruleIds deve ser um array não vazio'),
  
  body('ruleIds.*')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('IDs das regras devem ser strings válidas'),
];

// ============================================
// Alert Templates
// ============================================

export const createAlertTemplateValidator = [
  body('alertType')
    .isIn(['absence', 'return', 'missed_appointment', 'custom'])
    .withMessage('Tipo de alerta inválido'),
  
  body('name')
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Nome deve ter entre 1 e 255 caracteres'),
  
  body('subject')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Assunto deve ter entre 1 e 500 caracteres'),
  
  body('messageContent')
    .isString()
    .trim()
    .isLength({ min: 1, max: 4000 })
    .withMessage('Conteúdo deve ter entre 1 e 4000 caracteres'),
  
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive deve ser booleano'),
  
  body('variables')
    .optional()
    .isArray()
    .withMessage('Variables deve ser um array'),
];

export const updateAlertTemplateValidator = [
  param('id')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('ID do template inválido'),
  
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Nome deve ter entre 1 e 255 caracteres'),
  
  body('subject')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Assunto deve ter entre 1 e 500 caracteres'),
  
  body('messageContent')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 4000 })
    .withMessage('Conteúdo deve ter entre 1 e 4000 caracteres'),
  
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive deve ser booleano'),
  
  body('variables')
    .optional()
    .isArray()
    .withMessage('Variables deve ser um array'),
];
