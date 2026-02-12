I have created the following plan after thorough exploration and analysis of the codebase. Follow the below plan verbatim. Trust the files and references. Do not re-verify what's written in the plan. Explore only when absolutely necessary. First implement all the proposed file changes and then I'll review all the changes together at the end.

## Observations

The AI conversation engine foundation is already implemented from previous phases. The conversationEngine.js processes inbound messages through Groq AI, handles transfer-to-human logic, and manages conversation state. However, it's currently using a **stub** `sendWhatsAppMessage` from whatsappManager.js instead of the real implementation in whatsappService.js. The contextBuilder.js successfully integrates WhatsApp conversations with barbershop client data (appointments, loyalty, services) using phone number lookup. Socket.IO infrastructure exists but lacks AI-specific events. No conversation timeout mechanism is implemented yet.

## Approach

Fix the critical import issue in conversationEngine.js to use the real WhatsApp message sender. Create a dedicated messageHandler.js service to centralize routing logic between AI bot and human agents, checking bot configuration, business hours, and conversation status. Implement a conversation inactivity timeout service using Redis TTL keys to automatically close conversations after 10 minutes of inactivity. Add new Socket.IO events specifically for AI conversations to enable real-time dashboard updates. Enhance whatsappInboundService.js to use the message handler for routing decisions. This approach maintains separation of concerns while integrating seamlessly with existing WhatsSuite infrastructure.

## Implementation Steps

### 1. Fix conversationEngine.js WhatsApp Message Sender

**File:** `file:WhatsSuite-main/backend/src/services/conversationEngine.js`

- Change line 26 import from `'../whatsapp/whatsappManager.js'` to `'./whatsappService.js'`
- Update function calls at lines 186-195 and 388-396 to use correct parameter names:
  - Change `to:` parameter to `remoteNumber:`
  - Change `text:` parameter to `content:` (can be string or object)
- Test that AI responses are actually sent via WhatsApp instead of being stubbed

### 2. Create Message Handler Service

**File:** `file:WhatsSuite-main/backend/src/services/messageHandler.js`

Create new service with the following functions:

- `shouldRouteToAI(tenantId, sessionName, remoteNumber, chatId)` - Returns boolean decision
  - Check if bot is active and auto-reply enabled via `getBotConfig(tenantId)`
  - Check business hours if `businessHoursOnly` is true using `isWithinBusinessHours(tenantId)`
  - Check if conversation exists and status is not 'transferred' via `getConversationByPhone()`
  - Return `true` if all conditions pass, `false` otherwise

- `shouldTransferToHuman(conversation, messageContent)` - Returns transfer decision object
  - Check for transfer keywords using `containsTransferKeywords()` from conversationEngine
  - Check retry count from conversation metadata
  - Evaluate transfer rules using `evaluateTransferRules()` from aiAssistantService
  - Return `{ shouldTransfer: boolean, reason: string, ruleId?: string }`

- `getRoutingDecision(tenantId, sessionName, remoteNumber, messageContent, chatId)` - Main orchestrator
  - Call `shouldRouteToAI()` first
  - If routing to AI, check if conversation exists and call `shouldTransferToHuman()`
  - Return `{ route: 'ai' | 'human', reason: string, conversation?: object }`

Import dependencies:
```javascript
import { getBotConfig, getConversationByPhone, evaluateTransferRules, isWithinBusinessHours } from './aiAssistantService.js';
import { containsTransferKeywords } from './conversationEngine.js';
import logger from '../infra/logging/logger.js';
```

### 3. Implement Conversation Timeout Service

**File:** `file:WhatsSuite-main/backend/src/services/conversationTimeoutService.js`

Create new service for managing conversation inactivity:

- `setConversationActivity(conversationId, tenantId)` - Update last activity timestamp
  - Use Redis `SETEX` with key `conversation:activity:${conversationId}` and TTL of 600 seconds (10 minutes)
  - Store JSON: `{ conversationId, tenantId, lastActivityAt: new Date().toISOString() }`

- `checkConversationTimeout(conversationId, tenantId)` - Check if conversation timed out
  - Use Redis `GET` for key `conversation:activity:${conversationId}`
  - Return `{ timedOut: boolean, lastActivityAt: string | null }`

- `startTimeoutMonitor()` - Background job to close timed-out conversations
  - Use `setInterval` every 60 seconds
  - Query `ai_conversations` table for active conversations with `last_message_at < NOW() - INTERVAL '10 minutes'`
  - For each timed-out conversation:
    - Update status to 'closed' with `closed_at = NOW()`
    - Create system message: "Conversa encerrada por inatividade"
    - Emit Socket.IO event `conversation:closed`
  - Log timeout actions

- `stopTimeoutMonitor()` - Cleanup function for graceful shutdown

Import dependencies:
```javascript
import pool from '../infra/db/postgres.js';
import redisClient, { ensureRedisConnection } from '../infra/cache/redisClient.js';
import logger from '../infra/logging/logger.js';
import { createMessage, updateConversation } from './aiAssistantService.js';
import { emitConversationClosedEvent } from '../infra/realtime/aiConversationEvents.js';
```

Initialize in `file:WhatsSuite-main/backend/src/server.js` after database connection:
```javascript
import { startTimeoutMonitor, stopTimeoutMonitor } from './services/conversationTimeoutService.js';
// After successful DB connection
startTimeoutMonitor();
// In shutdown handler
process.on('SIGTERM', async () => {
  stopTimeoutMonitor();
  // ... existing shutdown logic
});
```

### 4. Create AI Conversation Socket.IO Events

**File:** `file:WhatsSuite-main/backend/src/infra/realtime/aiConversationEvents.js`

Create new event emitter module for AI conversations:

- `emitConversationNewEvent(conversation)` - Emit when new AI conversation created
  - Event name: `conversation:new`
  - Payload: `{ id, clientPhone, clientName, status, priority, createdAt, whatsappSessionId }`
  - Emit to: ADMIN and SUPERVISOR roles via `emitToRoles([ROLES.ADMIN, ROLES.SUPERVISOR], ...)`

- `emitConversationUpdatedEvent(conversation, changes)` - Emit when conversation updated
  - Event name: `conversation:updated`
  - Payload: `{ id, clientPhone, status, priority, changes, updatedAt }`
  - Emit to: ADMIN, SUPERVISOR roles + assigned agent if exists

- `emitConversationTransferredEvent(conversation, reason)` - Emit when transferred to human
  - Event name: `conversation:transferred`
  - Payload: `{ id, clientPhone, clientName, status: 'transferred', assignedAgentId, transferReason, transferredAt }`
  - Emit to: ADMIN, SUPERVISOR roles + target agent via `emitToAgentRoom()`

- `emitConversationClosedEvent(conversation, reason)` - Emit when conversation closed
  - Event name: `conversation:closed`
  - Payload: `{ id, clientPhone, status: 'closed', closedAt, reason }`
  - Emit to: ADMIN, SUPERVISOR roles

- `emitAIMessageEvent(conversation, message, direction)` - Emit for AI messages
  - Event name: `conversation:message`
  - Payload: `{ conversationId, messageId, direction, senderType, content, tokensUsed, sentiment, intent, createdAt }`
  - Emit to: ADMIN, SUPERVISOR roles + assigned agent if exists

Import dependencies:
```javascript
import { emitToRoles, emitToAgentRoom } from './socketHub.js';
import { ROLES } from '../../domain/user/user.js';
import logger from '../logging/logger.js';
```

### 5. Integrate Events into Conversation Engine

**File:** `file:WhatsSuite-main/backend/src/services/conversationEngine.js`

Add event emissions at key points:

- After creating new conversation (line 74-88):
  ```javascript
  import { emitConversationNewEvent } from '../infra/realtime/aiConversationEvents.js';
  // After conversation creation
  await emitConversationNewEvent(conversation);
  ```

- After transferring to human (line 169-174):
  ```javascript
  import { emitConversationTransferredEvent } from '../infra/realtime/aiConversationEvents.js';
  // After transfer
  await emitConversationTransferredEvent(conversation, reason);
  ```

- After storing AI response (line 374-385):
  ```javascript
  import { emitAIMessageEvent } from '../infra/realtime/aiConversationEvents.js';
  // After message creation
  await emitAIMessageEvent(conversation, outboundMessage, 'outbound');
  ```

- After storing inbound message (line 238-245):
  ```javascript
  await emitAIMessageEvent(conversation, inboundMessage, 'inbound');
  ```

- In `pauseConversation()` and `resumeConversation()` functions:
  ```javascript
  import { emitConversationUpdatedEvent } from '../infra/realtime/aiConversationEvents.js';
  await emitConversationUpdatedEvent(conversation, { status: 'paused' });
  ```

### 6. Update Conversation Activity Tracking

**File:** `file:WhatsSuite-main/backend/src/services/conversationEngine.js`

Add activity tracking in `processInboundMessage()`:

- After storing inbound message (line 238-245):
  ```javascript
  import { setConversationActivity } from './conversationTimeoutService.js';
  // Update activity timestamp
  await setConversationActivity(conversation.id, tenantId);
  ```

- After sending AI response (line 388-396):
  ```javascript
  // Update activity after bot response
  await setConversationActivity(conversation.id, tenantId);
  ```

### 7. Enhance WhatsApp Inbound Service Routing

**File:** `file:WhatsSuite-main/backend/src/services/whatsappInboundService.js`

Improve routing logic at lines 350-384:

- Replace direct `processInboundMessage()` call with message handler check:
  ```javascript
  import { getRoutingDecision } from './messageHandler.js';
  
  // Before processing through AI (replace lines 350-384)
  if (!historyFlag && normalizedText && !fromMe) {
    try {
      // Get routing decision
      const routing = await getRoutingDecision(
        chat.tenantId || tenantId,
        sessionName,
        remoteNumber,
        normalizedText,
        chat.id
      );
      
      if (routing.route === 'ai') {
        // Process through AI engine
        const aiResult = await processInboundMessage({
          tenantId: chat.tenantId || tenantId,
          sessionName,
          remoteNumber,
          clientName: contactName || pushName || null,
          messageContent: normalizedText,
          chatId: chat.id,
          messageId,
        });
        
        logger.info({
          sessionName,
          remoteNumber,
          chatId: chat.id,
          route: 'ai',
          processed: aiResult.processed,
          transferred: aiResult.transferred,
          reason: aiResult.reason,
        }, 'Message routed to AI engine');
      } else {
        // Route to human - just log, existing chat assignment handles it
        logger.info({
          sessionName,
          remoteNumber,
          chatId: chat.id,
          route: 'human',
          reason: routing.reason,
        }, 'Message routed to human agent');
      }
    } catch (aiError) {
      logger.error({
        error: aiError.message,
        sessionName,
        remoteNumber,
        chatId: chat.id,
      }, 'Message routing failed');
    }
  }
  ```

### 8. Add Conversation State Tracking Helpers

**File:** `file:WhatsSuite-main/backend/src/services/aiAssistantService.js`

Add helper functions for conversation state management:

- `getActiveConversationsCount(tenantId)` - Count active conversations
  ```javascript
  export const getActiveConversationsCount = async (tenantId) => {
    const { rows } = await pool.query(
      `SELECT COUNT(*) as count FROM ai_conversations 
       WHERE tenant_id = $1 AND status IN ('active', 'paused')`,
      [tenantId]
    );
    return parseInt(rows[0]?.count || '0', 10);
  };
  ```

- `getConversationsByStatus(tenantId, status, limit = 50)` - Get conversations by status
  ```javascript
  export const getConversationsByStatus = async (tenantId, status, limit = 50) => {
    const { rows } = await pool.query(
      `SELECT * FROM ai_conversations 
       WHERE tenant_id = $1 AND status = $2 
       ORDER BY last_message_at DESC NULLS LAST 
       LIMIT $3`,
      [tenantId, status, limit]
    );
    return rows.map(mapConversation);
  };
  ```

- `closeInactiveConversations(tenantId, inactivityMinutes = 10)` - Bulk close inactive
  ```javascript
  export const closeInactiveConversations = async (tenantId, inactivityMinutes = 10) => {
    const { rows } = await pool.query(
      `UPDATE ai_conversations 
       SET status = 'closed', 
           closed_at = NOW(), 
           updated_at = NOW()
       WHERE tenant_id = $1 
         AND status IN ('active', 'paused')
         AND last_message_at < NOW() - INTERVAL '${inactivityMinutes} minutes'
       RETURNING *`,
      [tenantId]
    );
    return rows.map(mapConversation);
  };
  ```

### 9. Create API Routes for Conversation Management

**File:** `file:WhatsSuite-main/backend/src/interfaces/http/routes/aiConversationRoutes.js`

Create new route file for AI conversation endpoints:

```javascript
import express from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import * as aiConversationController from '../controllers/aiConversationController.js';

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// List conversations with filters
router.get('/', asyncHandler(aiConversationController.listConversations));

// Get conversation by ID
router.get('/:id', asyncHandler(aiConversationController.getConversation));

// Get conversation messages
router.get('/:id/messages', asyncHandler(aiConversationController.getConversationMessages));

// Transfer conversation to human
router.post('/:id/transfer', asyncHandler(aiConversationController.transferConversation));

// Pause/resume conversation
router.post('/:id/pause', asyncHandler(aiConversationController.pauseConversation));
router.post('/:id/resume', asyncHandler(aiConversationController.resumeConversation));

// Close conversation
router.post('/:id/close', asyncHandler(aiConversationController.closeConversation));

// Get conversation stats
router.get('/:id/stats', asyncHandler(aiConversationController.getConversationStats));

export default router;
```

Register in `file:WhatsSuite-main/backend/src/interfaces/http/routes/v1.js`:
```javascript
import aiConversationRoutes from './aiConversationRoutes.js';
router.use('/ai/conversations', aiConversationRoutes);
```

### 10. Create AI Conversation Controller

**File:** `file:WhatsSuite-main/backend/src/interfaces/http/controllers/aiConversationController.js`

Implement controller functions:

- `listConversations(req, res)` - List with filters (status, assignedAgentId, priority)
- `getConversation(req, res)` - Get single conversation with full details
- `getConversationMessages(req, res)` - Get paginated messages for conversation
- `transferConversation(req, res)` - Manually transfer to human agent
- `pauseConversation(req, res)` - Pause AI responses
- `resumeConversation(req, res)` - Resume AI responses
- `closeConversation(req, res)` - Manually close conversation
- `getConversationStats(req, res)` - Get statistics (message count, tokens, sentiment)

Use services from aiAssistantService.js and conversationEngine.js. Add audit logging for all actions.

## Architecture Diagram

```mermaid
sequenceDiagram
    participant WA as WhatsApp
    participant WIS as whatsappInboundService
    participant MH as messageHandler
    participant CE as conversationEngine
    participant Groq as Groq API
    participant WS as whatsappService
    participant SIO as Socket.IO Events
    participant TO as timeoutService
    participant Redis as Redis Cache

    WA->>WIS: Incoming Message
    WIS->>MH: getRoutingDecision()
    MH->>MH: Check bot config & business hours
    MH->>MH: Check conversation status
    
    alt Route to AI
        MH-->>WIS: { route: 'ai' }
        WIS->>CE: processInboundMessage()
        CE->>CE: Get/create conversation
        CE->>SIO: emitConversationNewEvent()
        CE->>TO: setConversationActivity()
        TO->>Redis: SETEX (10 min TTL)
        CE->>Groq: Generate AI response
        Groq-->>CE: AI response
        CE->>WS: sendWhatsAppMessage()
        WS->>WA: Send response
        CE->>SIO: emitAIMessageEvent()
        CE->>TO: setConversationActivity()
        
        alt Transfer needed
            CE->>CE: transferToHuman()
            CE->>SIO: emitConversationTransferredEvent()
        end
    else Route to Human
        MH-->>WIS: { route: 'human' }
        WIS->>WIS: Existing chat assignment
    end
    
    Note over TO,Redis: Background timeout monitor
    TO->>TO: Check every 60s
    TO->>Redis: Check expired keys
    TO->>CE: Close timed-out conversations
    CE->>SIO: emitConversationClosedEvent()
```