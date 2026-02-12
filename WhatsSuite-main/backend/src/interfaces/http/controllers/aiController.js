import {
  getBotConfig,
  createOrUpdateBotConfig,
  createConversation,
  listConversations,
  getConversationById,
  transferConversation,
  updateConversation,
  listMessages,
  createMessage,
  updateMessageStatus,
  listTransferRules,
  getTransferRuleById,
  createTransferRule,
  updateTransferRule,
  deleteTransferRule,
} from '../../../services/aiAssistantService.js';
import {
  listAlertTemplates,
  getAlertTemplateById,
  createAlertTemplate,
  updateAlertTemplate,
  deleteAlertTemplate,
} from '../../../services/clientActivationService.js';
import { AppError } from '../../../shared/errors.js';
import logger from '../../../infra/logging/logger.js';

// Helper to get tenant ID from request
const getTenantId = (req) => {
  return req.user?.tenantId || req.tenantId || 'default';
};

// ============================================
// Bot Configuration
// ============================================

export const getBotConfigController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const config = await getBotConfig(tenantId);
    
    res.json({
      success: true,
      data: config,
      message: config ? 'Configuração carregada com sucesso' : 'Nenhuma configuração encontrada',
      code: 'BOT_CONFIG_RETRIEVED',
    });
  } catch (err) {
    logger.error({ err }, 'Error getting bot config');
    next(new AppError('Erro ao carregar configuração do bot', 500));
  }
};

export const createBotConfigController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const config = await createOrUpdateBotConfig(tenantId, req.body);
    
    res.status(201).json({
      success: true,
      data: config,
      message: 'Configuração criada com sucesso',
      code: 'BOT_CONFIG_CREATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error creating bot config');
    next(new AppError('Erro ao criar configuração do bot', 500));
  }
};

export const updateBotConfigController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const config = await createOrUpdateBotConfig(tenantId, req.body);
    
    res.json({
      success: true,
      data: config,
      message: 'Configuração atualizada com sucesso',
      code: 'BOT_CONFIG_UPDATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error updating bot config');
    next(new AppError('Erro ao atualizar configuração do bot', 500));
  }
};

export const deleteBotConfigController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    // Bot config is deleted by setting isActive to false or using a soft delete
    // For now, we'll return 501 as there's no explicit delete method in the service
    res.status(501).json({
      success: false,
      message: 'Not Implemented - Exclusão de configuração não implementada',
      code: 'BOT_CONFIG_DELETE_NOT_IMPLEMENTED',
    });
  } catch (err) {
    logger.error({ err }, 'Error deleting bot config');
    next(new AppError('Erro ao excluir configuração do bot', 500));
  }
};

// ============================================
// Conversations
// ============================================

export const listConversationsController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const filters = {
      status: req.query.status,
      assignedAgentId: req.query.assignedAgentId,
      priority: req.query.priority,
      limit: req.query.limit ? parseInt(req.query.limit, 10) : 50,
      offset: req.query.offset ? parseInt(req.query.offset, 10) : 0,
    };
    
    const conversations = await listConversations(tenantId, filters);
    
    res.json({
      success: true,
      data: { conversations },
      message: 'Conversas carregadas com sucesso',
      code: 'CONVERSATIONS_RETRIEVED',
    });
  } catch (err) {
    logger.error({ err }, 'Error listing conversations');
    next(new AppError('Erro ao listar conversas', 500));
  }
};

export const createConversationController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const conversation = await createConversation(tenantId, req.body);
    
    res.status(201).json({
      success: true,
      data: conversation,
      message: 'Conversa criada com sucesso',
      code: 'CONVERSATION_CREATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error creating conversation');
    next(new AppError('Erro ao criar conversa', 500));
  }
};

export const getConversationController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    const conversation = await getConversationById(tenantId, id);
    
    if (!conversation) {
      return next(new AppError('Conversa não encontrada', 404));
    }
    
    res.json({
      success: true,
      data: conversation,
      message: 'Conversa carregada com sucesso',
      code: 'CONVERSATION_RETRIEVED',
    });
  } catch (err) {
    logger.error({ err }, 'Error getting conversation');
    next(new AppError('Erro ao carregar conversa', 500));
  }
};

export const transferConversationController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const { reason, targetAgentId } = req.body;
    
    const conversation = await transferConversation(tenantId, id, reason, targetAgentId);
    
    res.json({
      success: true,
      data: conversation,
      message: 'Conversa transferida com sucesso',
      code: 'CONVERSATION_TRANSFERRED',
    });
  } catch (err) {
    logger.error({ err }, 'Error transferring conversation');
    next(new AppError('Erro ao transferir conversa', 500));
  }
};

export const closeConversationController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    const conversation = await updateConversation(tenantId, id, { status: 'completed' });
    
    res.json({
      success: true,
      data: conversation,
      message: 'Conversa encerrada com sucesso',
      code: 'CONVERSATION_CLOSED',
    });
  } catch (err) {
    logger.error({ err }, 'Error closing conversation');
    next(new AppError('Erro ao encerrar conversa', 500));
  }
};

export const deleteConversationController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    // Soft delete by updating status to 'abandoned'
    await updateConversation(tenantId, id, { status: 'abandoned' });
    
    res.json({
      success: true,
      message: 'Conversa excluída com sucesso',
      code: 'CONVERSATION_DELETED',
    });
  } catch (err) {
    logger.error({ err }, 'Error deleting conversation');
    next(new AppError('Erro ao excluir conversa', 500));
  }
};

export const updateConversationPriorityController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const { priority } = req.body;
    
    const conversation = await updateConversation(tenantId, id, { priority });
    
    res.json({
      success: true,
      data: conversation,
      message: 'Prioridade atualizada com sucesso',
      code: 'PRIORITY_UPDATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error updating conversation priority');
    next(new AppError('Erro ao atualizar prioridade', 500));
  }
};

// ============================================
// Messages
// ============================================

export const listMessagesController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { conversationId } = req.params;
    const options = {
      limit: req.query.limit ? parseInt(req.query.limit, 10) : 50,
      offset: req.query.offset ? parseInt(req.query.offset, 10) : 0,
    };
    
    const messages = await listMessages(tenantId, conversationId, options);
    
    res.json({
      success: true,
      data: { messages },
      message: 'Mensagens carregadas com sucesso',
      code: 'MESSAGES_RETRIEVED',
    });
  } catch (err) {
    logger.error({ err }, 'Error listing messages');
    next(new AppError('Erro ao listar mensagens', 500));
  }
};

export const createMessageController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { conversationId } = req.params;
    const messageData = {
      ...req.body,
      conversationId,
    };
    
    const message = await createMessage(tenantId, messageData);
    
    res.status(201).json({
      success: true,
      data: message,
      message: 'Mensagem criada com sucesso',
      code: 'MESSAGE_CREATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error creating message');
    next(new AppError('Erro ao criar mensagem', 500));
  }
};

export const markMessageAsReadController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    const message = await updateMessageStatus(tenantId, id, 'read');
    
    res.json({
      success: true,
      data: message,
      message: 'Mensagem marcada como lida',
      code: 'MESSAGE_READ',
    });
  } catch (err) {
    logger.error({ err }, 'Error marking message as read');
    next(new AppError('Erro ao marcar mensagem como lida', 500));
  }
};

// ============================================
// Transfer Rules
// ============================================

export const listTransferRulesController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const filters = {
      isActive: req.query.isActive !== undefined ? req.query.isActive === 'true' : undefined,
    };
    
    const rules = await listTransferRules(tenantId, filters);
    
    res.json({
      success: true,
      data: { rules },
      message: 'Regras carregadas com sucesso',
      code: 'TRANSFER_RULES_RETRIEVED',
    });
  } catch (err) {
    logger.error({ err }, 'Error listing transfer rules');
    next(new AppError('Erro ao listar regras', 500));
  }
};

export const getTransferRuleController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    const rule = await getTransferRuleById(tenantId, id);
    
    if (!rule) {
      return next(new AppError('Regra não encontrada', 404));
    }
    
    res.json({
      success: true,
      data: rule,
      message: 'Regra carregada com sucesso',
      code: 'TRANSFER_RULE_RETRIEVED',
    });
  } catch (err) {
    logger.error({ err }, 'Error getting transfer rule');
    next(new AppError('Erro ao carregar regra', 500));
  }
};

export const createTransferRuleController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    
    const rule = await createTransferRule(tenantId, req.body);
    
    res.status(201).json({
      success: true,
      data: rule,
      message: 'Regra criada com sucesso',
      code: 'TRANSFER_RULE_CREATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error creating transfer rule');
    next(new AppError('Erro ao criar regra', 500));
  }
};

export const updateTransferRuleController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    const rule = await updateTransferRule(tenantId, id, req.body);
    
    res.json({
      success: true,
      data: rule,
      message: 'Regra atualizada com sucesso',
      code: 'TRANSFER_RULE_UPDATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error updating transfer rule');
    next(new AppError('Erro ao atualizar regra', 500));
  }
};

export const deleteTransferRuleController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    await deleteTransferRule(tenantId, id);
    
    res.json({
      success: true,
      message: 'Regra excluída com sucesso',
      code: 'TRANSFER_RULE_DELETED',
    });
  } catch (err) {
    logger.error({ err }, 'Error deleting transfer rule');
    next(new AppError('Erro ao excluir regra', 500));
  }
};

export const reorderTransferRulesController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { ruleIds } = req.body;
    
    // Get current rules
    const rules = await listTransferRules(tenantId, {});
    
    // Update orderIndex for each rule
    for (let i = 0; i < ruleIds.length; i++) {
      const rule = rules.find(r => r.id === ruleIds[i]);
      if (rule) {
        await updateTransferRule(tenantId, rule.id, { orderIndex: i });
      }
    }
    
    const updatedRules = await listTransferRules(tenantId, {});
    
    res.json({
      success: true,
      data: { rules: updatedRules },
      message: 'Ordem das regras atualizada com sucesso',
      code: 'TRANSFER_RULES_REORDERED',
    });
  } catch (err) {
    logger.error({ err }, 'Error reordering transfer rules');
    next(new AppError('Erro ao reordenar regras', 500));
  }
};

// ============================================
// Alert Templates
// ============================================

export const listAlertTemplatesController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const filters = {
      alertType: req.query.alertType,
      isActive: req.query.isActive !== undefined ? req.query.isActive === 'true' : true,
    };
    
    const templates = await listAlertTemplates(tenantId, filters);
    
    res.json({
      success: true,
      data: { templates },
      message: 'Templates carregados com sucesso',
      code: 'ALERT_TEMPLATES_RETRIEVED',
    });
  } catch (err) {
    logger.error({ err }, 'Error listing alert templates');
    next(new AppError('Erro ao listar templates', 500));
  }
};

export const getAlertTemplateController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    const template = await getAlertTemplateById(tenantId, id);
    
    if (!template) {
      return next(new AppError('Template não encontrado', 404));
    }
    
    res.json({
      success: true,
      data: template,
      message: 'Template carregado com sucesso',
      code: 'ALERT_TEMPLATE_RETRIEVED',
    });
  } catch (err) {
    logger.error({ err }, 'Error getting alert template');
    next(new AppError('Erro ao carregar template', 500));
  }
};

export const createAlertTemplateController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    
    const template = await createAlertTemplate(tenantId, req.body);
    
    res.status(201).json({
      success: true,
      data: template,
      message: 'Template criado com sucesso',
      code: 'ALERT_TEMPLATE_CREATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error creating alert template');
    next(new AppError('Erro ao criar template', 500));
  }
};

export const updateAlertTemplateController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    const template = await updateAlertTemplate(tenantId, id, req.body);
    
    res.json({
      success: true,
      data: template,
      message: 'Template atualizado com sucesso',
      code: 'ALERT_TEMPLATE_UPDATED',
    });
  } catch (err) {
    logger.error({ err }, 'Error updating alert template');
    next(new AppError('Erro ao atualizar template', 500));
  }
};

export const deleteAlertTemplateController = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    
    await deleteAlertTemplate(tenantId, id);
    
    res.json({
      success: true,
      message: 'Template excluído com sucesso',
      code: 'ALERT_TEMPLATE_DELETED',
    });
  } catch (err) {
    logger.error({ err }, 'Error deleting alert template');
    next(new AppError('Erro ao excluir template', 500));
  }
};

// ============================================
// Flows (Basic - Not Fully Implemented)
// ============================================

export const listFlowsController = async (req, res, next) => {
  res.json({
    success: true,
    data: { flows: [] },
    message: 'Flows carregados com sucesso (modo demonstração)',
    code: 'FLOWS_RETRIEVED',
  });
};

export const getFlowController = async (req, res, next) => {
  next(new AppError('Flow não encontrado', 404));
};

export const createFlowController = async (req, res, next) => {
  next(new AppError('Not Implemented - Flows em desenvolvimento', 501));
};

export const updateFlowController = async (req, res, next) => {
  next(new AppError('Not Implemented - Flows em desenvolvimento', 501));
};

export const deleteFlowController = async (req, res, next) => {
  next(new AppError('Not Implemented - Flows em desenvolvimento', 501));
};

export const activateFlowController = async (req, res, next) => {
  next(new AppError('Not Implemented - Flows em desenvolvimento', 501));
};

export const duplicateFlowController = async (req, res, next) => {
  next(new AppError('Not Implemented - Flows em desenvolvimento', 501));
};
