import pool from '../infra/db/postgres.js';
import logger from '../infra/logging/logger.js';
import redisClient, { ensureRedisConnection } from '../infra/cache/redisClient.js';

// ============================================
// Conversation Timeout Service
// Tracks conversation activity and manages state transitions
// based on inactivity periods
// ============================================

const CONVERSATION_STATES = {
  ACTIVE: 'active',
  WAITING: 'waiting',
  TRANSFERRED: 'transferred',
  COMPLETED: 'completed',
  ABANDONED: 'abandoned',
  CLOSED: 'closed',
};

// Timeout configuration (in minutes)
const TIMEOUT_CONFIG = {
  // Close active conversations after 10 minutes of inactivity
  ACTIVE_TIMEOUT_MINUTES: 10,
  // Mark waiting conversations as abandoned after 30 minutes
  WAITING_TIMEOUT_MINUTES: 30,
  // Close transferred conversations after 24 hours if no activity
  TRANSFERRED_TIMEOUT_MINUTES: 24 * 60,
  // Clean up completed conversations after 7 days
  COMPLETED_RETENTION_DAYS: 7,
};

// Redis key prefixes
const ACTIVITY_KEY_PREFIX = 'conv:activity:';
const STATE_KEY_PREFIX = 'conv:state:';

/**
 * Get Redis key for conversation activity tracking
 */
const getActivityKey = (conversationId) => `${ACTIVITY_KEY_PREFIX}${conversationId}`;

/**
 * Get Redis key for conversation state tracking
 */
const getStateKey = (conversationId) => `${STATE_KEY_PREFIX}${conversationId}`;

/**
 * Track conversation activity (call this after inbound/outbound messages)
 */
export const trackActivity = async (conversationId, metadata = {}) => {
  try {
    await ensureRedisConnection();
    
    const activityKey = getActivityKey(conversationId);
    const stateKey = getStateKey(conversationId);
    const now = Date.now();
    
    // Store last activity timestamp with TTL of active timeout
    const ttlSeconds = TIMEOUT_CONFIG.ACTIVE_TIMEOUT_MINUTES * 60;
    await redisClient.setEx(activityKey, ttlSeconds, now.toString());
    
    // Update state metadata
    await redisClient.hSet(stateKey, {
      lastActivityAt: now.toString(),
      lastActivityType: metadata.type || 'message',
      ...metadata,
    });
    
    // Refresh TTL on state key
    await redisClient.expire(stateKey, ttlSeconds);
    
    logger.debug({ conversationId, timestamp: now }, 'Conversation activity tracked');
    return true;
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to track conversation activity');
    return false;
  }
};

/**
 * Get conversation activity status from Redis
 */
export const getActivityStatus = async (conversationId) => {
  try {
    await ensureRedisConnection();
    
    const activityKey = getActivityKey(conversationId);
    const stateKey = getStateKey(conversationId);
    
    const [lastActivity, ttl, state] = await Promise.all([
      redisClient.get(activityKey),
      redisClient.ttl(activityKey),
      redisClient.hGetAll(stateKey),
    ]);
    
    if (!lastActivity) {
      return {
        hasActivity: false,
        isExpired: true,
        lastActivityAt: null,
        secondsUntilTimeout: 0,
      };
    }
    
    return {
      hasActivity: true,
      isExpired: ttl <= 0,
      lastActivityAt: new Date(parseInt(lastActivity, 10)),
      secondsUntilTimeout: ttl,
      state,
    };
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to get activity status');
    return {
      hasActivity: false,
      isExpired: true,
      lastActivityAt: null,
      secondsUntilTimeout: 0,
    };
  }
};

/**
 * Update conversation state in database
 */
export const updateConversationState = async (tenantId, conversationId, newState, reason = null) => {
  try {
    const now = new Date().toISOString();
    
    const updates = {
      status: newState,
      updatedAt: now,
    };
    
    // Add state-specific timestamps
    if (newState === CONVERSATION_STATES.CLOSED) {
      updates.closedAt = now;
    } else if (newState === CONVERSATION_STATES.TRANSFERRED) {
      updates.transferredAt = now;
    }
    
    // Build dynamic query
    const setClauses = [];
    const values = [];
    let paramIndex = 0;
    
    for (const [key, value] of Object.entries(updates)) {
      paramIndex++;
      const dbField = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      setClauses.push(`${dbField} = $${paramIndex}`);
      values.push(value);
    }
    
    // Add metadata about state change
    paramIndex++;
    setClauses.push(`metadata = jsonb_set(
      COALESCE(metadata, '{}'::jsonb),
      '{stateHistory}',
      COALESCE(metadata->'stateHistory', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'state', $${paramIndex}::text,
        'reason', $${paramIndex + 1}::text,
        'at', NOW()
      ))
    )`);
    values.push(newState, reason);
    
    paramIndex += 2;
    values.push(tenantId);
    paramIndex++;
    values.push(conversationId);
    
    const query = `
      UPDATE ai_conversations 
      SET ${setClauses.join(', ')}
      WHERE tenant_id = $${paramIndex - 1} AND id = $${paramIndex}
      RETURNING *`;
    
    const { rows } = await pool.query(query, values);
    
    if (rows.length === 0) {
      logger.warn({ tenantId, conversationId, newState }, 'Conversation not found for state update');
      return null;
    }
    
    logger.info({
      tenantId,
      conversationId,
      oldState: rows[0].status,
      newState,
      reason,
    }, 'Conversation state updated');
    
    return rows[0];
  } catch (error) {
    logger.error({ error: error.message, conversationId, newState }, 'Failed to update conversation state');
    throw error;
  }
};

/**
 * Check and timeout inactive conversations
 * This should be called periodically (e.g., by a cron job or interval)
 */
export const timeoutInactiveConversations = async (tenantId = null) => {
  try {
    const results = {
      closed: 0,
      abandoned: 0,
      checked: 0,
    };
    
    // Find active conversations that may have expired in Redis
    let query = `
      SELECT 
        id,
        tenant_id,
        status,
        last_message_at,
        created_at,
        metadata
      FROM ai_conversations
      WHERE status IN ('active', 'waiting')
    `;
    const params = [];
    
    if (tenantId) {
      query += ' AND tenant_id = $1';
      params.push(tenantId);
    }
    
    const { rows: conversations } = await pool.query(query, params);
    
    for (const conversation of conversations) {
      results.checked++;
      
      // Check Redis for activity status
      const activityStatus = await getActivityStatus(conversation.id);
      
      if (!activityStatus.hasActivity || activityStatus.isExpired) {
        // Check database last message time as fallback
        const lastMessageTime = conversation.last_message_at 
          ? new Date(conversation.last_message_at).getTime() 
          : new Date(conversation.created_at).getTime();
        const now = Date.now();
        const inactiveMs = now - lastMessageTime;
        
        if (conversation.status === 'active') {
          const timeoutMs = TIMEOUT_CONFIG.ACTIVE_TIMEOUT_MINUTES * 60 * 1000;
          
          if (inactiveMs > timeoutMs) {
            // Close inactive active conversation
            await updateConversationState(
              conversation.tenant_id,
              conversation.id,
              CONVERSATION_STATES.CLOSED,
              'Inactivity timeout (10 minutes)'
            );
            results.closed++;
            
            // Clean up Redis keys
            await cleanupConversationKeys(conversation.id);
          }
        } else if (conversation.status === 'waiting') {
          const timeoutMs = TIMEOUT_CONFIG.WAITING_TIMEOUT_MINUTES * 60 * 1000;
          
          if (inactiveMs > timeoutMs) {
            // Mark waiting conversation as abandoned
            await updateConversationState(
              conversation.tenant_id,
              conversation.id,
              CONVERSATION_STATES.ABANDONED,
              'Waiting timeout (30 minutes)'
            );
            results.abandoned++;
            
            // Clean up Redis keys
            await cleanupConversationKeys(conversation.id);
          }
        }
      }
    }
    
    // Check transferred conversations for auto-close
    const transferredTimeoutMs = TIMEOUT_CONFIG.TRANSFERRED_TIMEOUT_MINUTES * 60 * 1000;
    const transferredQuery = `
      SELECT id, tenant_id, transferred_at
      FROM ai_conversations
      WHERE status = 'transferred'
        AND transferred_at < NOW() - INTERVAL '${TIMEOUT_CONFIG.TRANSFERRED_TIMEOUT_MINUTES} minutes'
        ${tenantId ? 'AND tenant_id = $1' : ''}
    `;
    
    const { rows: transferredConversations } = await pool.query(
      transferredQuery,
      tenantId ? [tenantId] : []
    );
    
    for (const conversation of transferredConversations) {
      await updateConversationState(
        conversation.tenant_id,
        conversation.id,
        CONVERSATION_STATES.CLOSED,
        'Transferred conversation auto-close (24 hours)'
      );
      results.closed++;
      
      // Clean up Redis keys
      await cleanupConversationKeys(conversation.id);
    }
    
    logger.info({
      tenantId: tenantId || 'all',
      ...results,
    }, 'Inactive conversation timeout check completed');
    
    return results;
  } catch (error) {
    logger.error({ error: error.message, tenantId }, 'Failed to timeout inactive conversations');
    throw error;
  }
};

/**
 * Clean up Redis keys for a conversation
 */
export const cleanupConversationKeys = async (conversationId) => {
  try {
    await ensureRedisConnection();
    
    const activityKey = getActivityKey(conversationId);
    const stateKey = getStateKey(conversationId);
    
    await redisClient.del(activityKey);
    await redisClient.del(stateKey);
    
    logger.debug({ conversationId }, 'Conversation Redis keys cleaned up');
    return true;
  } catch (error) {
    logger.error({ error: error.message, conversationId }, 'Failed to cleanup conversation keys');
    return false;
  }
};

/**
 * Get conversation timeout statistics
 */
export const getTimeoutStats = async (tenantId = null) => {
  try {
    let query = `
      SELECT 
        status,
        COUNT(*) as count,
        AVG(EXTRACT(EPOCH FROM (NOW() - last_message_at)) / 60) as avg_inactive_minutes
      FROM ai_conversations
      WHERE status IN ('active', 'waiting', 'transferred')
    `;
    const params = [];
    
    if (tenantId) {
      query += ' AND tenant_id = $1';
      params.push(tenantId);
    }
    
    query += ' GROUP BY status';
    
    const { rows } = await pool.query(query, params);
    
    return rows.reduce((acc, row) => {
      acc[row.status] = {
        count: parseInt(row.count, 10),
        avgInactiveMinutes: Math.round(parseFloat(row.avg_inactive_minutes || 0)),
      };
      return acc;
    }, {});
  } catch (error) {
    logger.error({ error: error.message, tenantId }, 'Failed to get timeout stats');
    return {};
  }
};

/**
 * Start periodic timeout monitor
 * Returns interval handle for cleanup
 */
export const startTimeoutMonitor = (intervalMinutes = 5) => {
  logger.info({ intervalMinutes }, 'Starting conversation timeout monitor');
  
  // Run immediately on start
  timeoutInactiveConversations().catch(err => 
    logger.error({ err }, 'Initial timeout check failed')
  );
  
  // Schedule periodic checks
  const intervalMs = intervalMinutes * 60 * 1000;
  const intervalHandle = setInterval(() => {
    timeoutInactiveConversations().catch(err =>
      logger.error({ err }, 'Periodic timeout check failed')
    );
  }, intervalMs);
  
  return intervalHandle;
};

/**
 * Stop timeout monitor
 */
export const stopTimeoutMonitor = (intervalHandle) => {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    logger.info('Conversation timeout monitor stopped');
  }
};

export default {
  CONVERSATION_STATES,
  TIMEOUT_CONFIG,
  trackActivity,
  getActivityStatus,
  updateConversationState,
  timeoutInactiveConversations,
  cleanupConversationKeys,
  getTimeoutStats,
  startTimeoutMonitor,
  stopTimeoutMonitor,
};
