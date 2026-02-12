import logger from '../logging/logger.js';
import { emitToRoles, emitToAll } from './socketHub.js';
import { ROLES } from '../../domain/user/user.js';

// ============================================
// AI Conversation Events
// Emits real-time events for admin dashboard
// ============================================

/**
 * Emit conversation:new event
 * Called when a new AI conversation is created
 */
export const emitConversationNew = (conversation) => {
  try {
    const payload = {
      type: 'conversation:new',
      conversation: {
        id: conversation.id,
        tenantId: conversation.tenantId,
        clientPhone: conversation.clientPhone,
        clientName: conversation.clientName,
        status: conversation.status,
        priority: conversation.priority,
        assignedAgentId: conversation.assignedAgentId,
        createdAt: conversation.createdAt,
      },
      timestamp: new Date().toISOString(),
    };

    // Emit to admins and supervisors
    emitToRoles([ROLES.ADMIN, ROLES.SUPERVISOR], 'conversation:new', payload);
    
    logger.debug({ conversationId: conversation.id }, 'Emitted conversation:new event');
  } catch (error) {
    logger.error({ error: error.message, conversationId: conversation.id }, 'Failed to emit conversation:new');
  }
};

/**
 * Emit conversation:updated event
 * Called when a conversation is updated (messages, status changes, etc.)
 */
export const emitConversationUpdated = (conversation, updateType = 'general', metadata = {}) => {
  try {
    const payload = {
      type: 'conversation:updated',
      conversation: {
        id: conversation.id,
        tenantId: conversation.tenantId,
        clientPhone: conversation.clientPhone,
        clientName: conversation.clientName,
        status: conversation.status,
        priority: conversation.priority,
        assignedAgentId: conversation.assignedAgentId,
        lastMessageAt: conversation.lastMessageAt,
        updatedAt: conversation.updatedAt,
      },
      updateType,
      metadata,
      timestamp: new Date().toISOString(),
    };

    // Emit to admins and supervisors
    emitToRoles([ROLES.ADMIN, ROLES.SUPERVISOR], 'conversation:updated', payload);
    
    // Also emit to assigned agent if any
    if (conversation.assignedAgentId) {
      const { emitToAgentRoom } = require('./socketHub.js');
      emitToAgentRoom(conversation.assignedAgentId, 'conversation:updated', payload);
    }

    logger.debug({ conversationId: conversation.id, updateType }, 'Emitted conversation:updated event');
  } catch (error) {
    logger.error({ error: error.message, conversationId: conversation.id }, 'Failed to emit conversation:updated');
  }
};

/**
 * Emit conversation:transferred event
 * Called when a conversation is transferred to a human agent
 */
export const emitConversationTransferred = (conversation, transferDetails) => {
  try {
    const payload = {
      type: 'conversation:transferred',
      conversation: {
        id: conversation.id,
        tenantId: conversation.tenantId,
        clientPhone: conversation.clientPhone,
        clientName: conversation.clientName,
        status: 'transferred',
        priority: conversation.priority,
        assignedAgentId: conversation.assignedAgentId,
        transferredAt: conversation.transferredAt,
      },
      transfer: {
        reason: transferDetails.reason,
        previousAgentId: transferDetails.previousAgentId || null,
        newAgentId: transferDetails.newAgentId || conversation.assignedAgentId,
        transferredBy: transferDetails.transferredBy || 'system',
      },
      timestamp: new Date().toISOString(),
    };

    // Emit to all relevant parties
    emitToRoles([ROLES.ADMIN, ROLES.SUPERVISOR], 'conversation:transferred', payload);
    
    // Notify previous agent if different
    if (transferDetails.previousAgentId && transferDetails.previousAgentId !== transferDetails.newAgentId) {
      const { emitToAgentRoom } = require('./socketHub.js');
      emitToAgentRoom(transferDetails.previousAgentId, 'conversation:transferred', payload);
    }
    
    // Notify new agent
    if (transferDetails.newAgentId) {
      const { emitToAgentRoom } = require('./socketHub.js');
      emitToAgentRoom(transferDetails.newAgentId, 'conversation:assigned', payload);
    }

    logger.info({ 
      conversationId: conversation.id, 
      reason: transferDetails.reason,
      newAgentId: transferDetails.newAgentId,
    }, 'Emitted conversation:transferred event');
  } catch (error) {
    logger.error({ error: error.message, conversationId: conversation.id }, 'Failed to emit conversation:transferred');
  }
};

/**
 * Emit conversation:closed event
 * Called when a conversation is closed
 */
export const emitConversationClosed = (conversation, closeDetails = {}) => {
  try {
    const payload = {
      type: 'conversation:closed',
      conversation: {
        id: conversation.id,
        tenantId: conversation.tenantId,
        clientPhone: conversation.clientPhone,
        clientName: conversation.clientName,
        status: 'closed',
        closedAt: conversation.closedAt,
      },
      closeReason: closeDetails.reason || 'unknown',
      timestamp: new Date().toISOString(),
    };

    emitToRoles([ROLES.ADMIN, ROLES.SUPERVISOR], 'conversation:closed', payload);

    logger.debug({ conversationId: conversation.id, reason: closeDetails.reason }, 'Emitted conversation:closed event');
  } catch (error) {
    logger.error({ error: error.message, conversationId: conversation.id }, 'Failed to emit conversation:closed');
  }
};

/**
 * Emit conversation:message event
 * Called when a new message is added to a conversation
 */
export const emitConversationMessage = (conversation, message) => {
  try {
    const payload = {
      type: 'conversation:message',
      conversationId: conversation.id,
      message: {
        id: message.id,
        direction: message.direction,
        senderType: message.senderType,
        content: message.content,
        contentType: message.contentType,
        sentiment: message.sentiment,
        intent: message.intent,
        createdAt: message.createdAt,
      },
      timestamp: new Date().toISOString(),
    };

    emitToRoles([ROLES.ADMIN, ROLES.SUPERVISOR], 'conversation:message', payload);

    logger.debug({ conversationId: conversation.id, messageId: message.id }, 'Emitted conversation:message event');
  } catch (error) {
    logger.error({ error: error.message, conversationId: conversation.id }, 'Failed to emit conversation:message');
  }
};

/**
 * Emit conversation:timeout event
 * Called when a conversation times out due to inactivity
 */
export const emitConversationTimeout = (conversation, timeoutDetails) => {
  try {
    const payload = {
      type: 'conversation:timeout',
      conversation: {
        id: conversation.id,
        tenantId: conversation.tenantId,
        clientPhone: conversation.clientPhone,
        clientName: conversation.clientName,
        previousStatus: timeoutDetails.previousStatus,
        newStatus: conversation.status,
      },
      timeout: {
        reason: timeoutDetails.reason,
        inactiveMinutes: timeoutDetails.inactiveMinutes,
      },
      timestamp: new Date().toISOString(),
    };

    emitToRoles([ROLES.ADMIN, ROLES.SUPERVISOR], 'conversation:timeout', payload);

    logger.info({ 
      conversationId: conversation.id, 
      reason: timeoutDetails.reason,
      inactiveMinutes: timeoutDetails.inactiveMinutes,
    }, 'Emitted conversation:timeout event');
  } catch (error) {
    logger.error({ error: error.message, conversationId: conversation.id }, 'Failed to emit conversation:timeout');
  }
};

export default {
  emitConversationNew,
  emitConversationUpdated,
  emitConversationTransferred,
  emitConversationClosed,
  emitConversationMessage,
  emitConversationTimeout,
};
