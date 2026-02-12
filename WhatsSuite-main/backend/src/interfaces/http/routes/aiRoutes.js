import { Router } from 'express';
import {
  getBotConfigController,
  createBotConfigController,
  updateBotConfigController,
  deleteBotConfigController,
  listConversationsController,
  createConversationController,
  getConversationController,
  transferConversationController,
  closeConversationController,
  deleteConversationController,
  updateConversationPriorityController,
  listMessagesController,
  createMessageController,
  markMessageAsReadController,
  listTransferRulesController,
  getTransferRuleController,
  createTransferRuleController,
  updateTransferRuleController,
  deleteTransferRuleController,
  reorderTransferRulesController,
  listFlowsController,
  getFlowController,
  createFlowController,
  updateFlowController,
  deleteFlowController,
  activateFlowController,
  duplicateFlowController,
  listAlertTemplatesController,
  getAlertTemplateController,
  createAlertTemplateController,
  updateAlertTemplateController,
  deleteAlertTemplateController,
} from '../controllers/aiController.js';
import {
  updateBotConfigValidator,
  listConversationsValidator,
  transferConversationValidator,
  updatePriorityValidator,
  createMessageValidator,
  listMessagesValidator,
  createTransferRuleValidator,
  updateTransferRuleValidator,
  reorderTransferRulesValidator,
  createAlertTemplateValidator,
  updateAlertTemplateValidator,
} from '../validators/aiValidators.js';
import validateRequest from '../middlewares/validateRequest.js';

const router = Router();

// ============================================
// Bot Configuration
// ============================================
router.get('/bot-config', getBotConfigController);
router.post('/bot-config', updateBotConfigValidator, validateRequest, createBotConfigController);
router.put('/bot-config', updateBotConfigValidator, validateRequest, updateBotConfigController);
router.delete('/bot-config', deleteBotConfigController);

// ============================================
// Conversations
// ============================================
router.get('/conversations', listConversationsValidator, validateRequest, listConversationsController);
router.post('/conversations', validateRequest, createConversationController);
router.get('/conversations/:id', getConversationController);
router.delete('/conversations/:id', deleteConversationController);
router.post('/conversations/:id/transfer', transferConversationValidator, validateRequest, transferConversationController);
router.post('/conversations/:id/close', closeConversationController);
router.put('/conversations/:id/priority', updatePriorityValidator, validateRequest, updateConversationPriorityController);

// ============================================
// Messages
// ============================================
router.get('/conversations/:conversationId/messages', listMessagesValidator, validateRequest, listMessagesController);
router.post('/conversations/:conversationId/messages', createMessageValidator, validateRequest, createMessageController);
router.put('/messages/:id/read', markMessageAsReadController);

// ============================================
// Transfer Rules
// ============================================
router.get('/transfer-rules', listTransferRulesController);
router.get('/transfer-rules/:id', getTransferRuleController);
router.post('/transfer-rules', createTransferRuleValidator, validateRequest, createTransferRuleController);
router.put('/transfer-rules/:id', updateTransferRuleValidator, validateRequest, updateTransferRuleController);
router.delete('/transfer-rules/:id', deleteTransferRuleController);
router.put('/transfer-rules/reorder', reorderTransferRulesValidator, validateRequest, reorderTransferRulesController);

// ============================================
// Alert Templates
// ============================================
router.get('/alert-templates', listAlertTemplatesController);
router.post('/alert-templates', createAlertTemplateValidator, validateRequest, createAlertTemplateController);
router.get('/alert-templates/:id', getAlertTemplateController);
router.put('/alert-templates/:id', updateAlertTemplateValidator, validateRequest, updateAlertTemplateController);
router.delete('/alert-templates/:id', deleteAlertTemplateController);

// ============================================
// Flows (Basic - Not Fully Implemented)
// ============================================
router.get('/flows', listFlowsController);
router.get('/flows/:id', getFlowController);
router.post('/flows', createFlowController);
router.put('/flows/:id', updateFlowController);
router.delete('/flows/:id', deleteFlowController);
router.post('/flows/:id/activate', activateFlowController);
router.post('/flows/:id/duplicate', duplicateFlowController);

export default router;
