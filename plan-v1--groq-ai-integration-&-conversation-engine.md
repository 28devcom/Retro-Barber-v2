I have created the following plan after thorough exploration and analysis of the codebase. Follow the below plan verbatim. Trust the files and references. Do not re-verify what's written in the plan. Explore only when absolutely necessary. First implement all the proposed file changes and then I'll review all the changes together at the end.

# Implementation Plan: Groq AI Integration & Conversation Processing Engine

## Key Observations

The foundation from Phase 1 provides a solid base with database schema, basic Groq API integration, and CRUD services. The existing `groqApiService.js` has basic chat completion functionality but lacks retry logic, token tracking, and conversation context building. The `aiAssistantService.js` provides database operations but doesn't orchestrate the conversation flow. Client data is available in `dataStore` (appointments, services, barbers) and `loyaltyStore` (points, levels, history), which need to be integrated into the AI context.

## Approach

Build a robust conversation processing engine by enhancing the existing Groq service with enterprise-grade retry logic and token monitoring, creating a context builder that enriches AI responses with client history and loyalty data, and implementing a conversation orchestrator that manages the complete message lifecycle. The engine will detect transfer triggers based on keywords and conversation patterns, while maintaining conversation state and summarizing old messages to optimize token usage. This approach leverages the existing database schema and services while adding the intelligence layer needed for autonomous AI conversations.

## Implementation Steps

### 1. Enhance Groq API Service with Retry Logic and Token Tracking

**File:** `file:WhatsSuite-main/backend/src/services/groqApiService.js`

Add retry mechanism with exponential backoff:
- Implement `retryWithBackoff` function that attempts API calls up to 5 times
- Use 1-minute intervals between retries (60 seconds)
- Handle rate limit errors (429) and temporary failures (5xx)
- Log each retry attempt with attempt number and error details

Add token usage tracking:
- Create in-memory token counter with daily reset at midnight
- Track tokens per request: `prompt_tokens`, `completion_tokens`, `total_tokens`
- Store daily usage in Redis with key `ai:token_usage:{date}` for persistence
- Implement `getTokenUsage()` function returning current usage and limit
- Implement `resetDailyTokens()` function for midnight reset

Add token limit monitoring:
- Set daily limit constant `DAILY_TOKEN_LIMIT = 100000`
- Check token usage before each API call
- Throw `AppError` if limit exceeded with code `TOKEN_LIMIT_EXCEEDED`
- Emit alert when usage reaches 80% threshold (80,000 tokens)
- Create `checkTokenLimit()` function that validates and alerts

Add alert emission:
- Import `socketHub` from `file:WhatsSuite-main/backend/src/infra/realtime/socketHub.js`
- Emit `ai:token_alert` event when 80% threshold reached
- Include payload: `{ usage, limit, percentage, timestamp }`
- Log alert to database via `aiAssistantService.createAlertLog()`

Update existing functions:
- Wrap `sendChatCompletion()` with retry logic
- Add token tracking to all API calls
- Update `generateAIResponse()` to check limits before calling
- Add `tokensUsed` to response objects

### 2. Create Conversation Context Builder

**File:** `file:WhatsSuite-main/backend/src/services/conversationContextBuilder.js` (new file)

Implement context building functions:
- `buildClientContext(clientPhone, tenantId)` - Fetch client data from barbershop system
- `buildConversationHistory(conversationId, tenantId, maxMessages)` - Get recent messages
- `buildLoyaltyContext(clientPhone)` - Get loyalty points, level, rewards
- `buildAppointmentContext(clientPhone)` - Get upcoming and past appointments
- `buildBusinessContext(tenantId)` - Get services, barbers, business hours
- `summarizeOldMessages(messages, cutoffDate)` - Summarize messages older than 7 days

Client context structure:
```javascript
{
  phone: string,
  name: string,
  loyaltyLevel: 'bronze' | 'silver' | 'gold' | 'diamond' | 'platinum',
  loyaltyPoints: number,
  totalVisits: number,
  lastVisitDate: string,
  favoriteBarberId: string,
  preferences: object
}
```

Conversation history handling:
- Fetch last 50 messages from `ai_messages` table via `aiAssistantService.listMessages()`
- Separate messages into recent (last 7 days) and old (>7 days)
- For old messages: call `groqApiService.generateSummary()` to create condensed version
- Format recent messages as chat history array: `[{ role: 'user'|'assistant', content: string }]`
- Include summary as system message if old messages exist

Loyalty context integration:
- Query loyalty data from frontend's `loyaltyStore` structure (will need backend equivalent)
- Include current points, level benefits, points to next level
- Add available rewards that client can redeem
- Format as natural language for AI context

Appointment context:
- Fetch from `dataStore` appointments table
- Include next upcoming appointment (date, time, barber, service)
- Include last 3 completed appointments for history
- Calculate average visit frequency
- Format as structured data for AI

Business context:
- Fetch active services from `dataStore.services`
- Fetch active barbers from `dataStore.barbers` with specialties
- Get business hours from `ai_bot_config.business_hours_start/end`
- Format as lists for AI to reference

Message summarization:
- Group old messages by conversation topic using `extractIntent()`
- Create summary: "Previous conversation covered: [topics]. Client asked about [X], AI provided [Y]."
- Limit summary to 200 tokens maximum
- Cache summaries in `ai_conversations.context` field to avoid re-summarization

### 3. Create Conversation Engine Orchestrator

**File:** `file:WhatsSuite-main/backend/src/services/conversationEngine.js` (new file)

Implement main orchestration function `processInboundMessage(messageData)`:

**Step 1: Message Reception**
- Accept parameters: `{ clientPhone, content, whatsappSessionId, externalId, tenantId }`
- Validate required fields, throw `AppError` if missing
- Normalize phone number using existing utility

**Step 2: Conversation Lookup/Creation**
- Call `aiAssistantService.getConversationByPhone(tenantId, clientPhone, 'active')`
- If no active conversation exists, create new one via `aiAssistantService.createConversation()`
- Set initial status to `'active'`, priority to `'normal'`
- Fetch bot configuration via `aiAssistantService.getBotConfig(tenantId)`
- Check if bot is active and auto-reply enabled, return early if disabled

**Step 3: Business Hours Check**
- Call `aiAssistantService.isWithinBusinessHours(tenantId)`
- If outside hours and `businessHoursOnly` is true:
  - Send out-of-office message from template
  - Create transfer rule trigger for business hours
  - Return without AI processing

**Step 4: Save Inbound Message**
- Call `aiAssistantService.createMessage()` with:
  - `direction: 'inbound'`
  - `senderType: 'client'`
  - `content: messageData.content`
  - `externalId: messageData.externalId`
- Store message ID for later reference

**Step 5: Build Conversation Context**
- Import `conversationContextBuilder.js`
- Call `buildClientContext(clientPhone, tenantId)`
- Call `buildConversationHistory(conversation.id, tenantId, 50)`
- Call `buildLoyaltyContext(clientPhone)`
- Call `buildAppointmentContext(clientPhone)`
- Call `buildBusinessContext(tenantId)`
- Merge all contexts into single object

**Step 6: Evaluate Transfer Rules**
- Call `aiAssistantService.evaluateTransferRules(tenantId, conversation, content, context)`
- If rule triggered:
  - Call `aiAssistantService.transferConversation(tenantId, conversation.id, rule.action, rule.targetAgentId)`
  - Send transfer notification message to client
  - Emit Socket.IO event `conversation:transferred` via `socketHub`
  - Return early without AI response

**Step 7: Detect Explicit Transfer Requests**
- Check message content for keywords: `['atendente', 'humano', 'pessoa', 'agente', 'falar com alguém']`
- Use case-insensitive matching
- If detected:
  - Transfer conversation with reason `'explicit_request'`
  - Send acknowledgment: "Transferindo você para um atendente humano..."
  - Return early

**Step 8: Track Retry Count**
- Check `conversation.metadata.retryCount` (default 0)
- If retry count >= 3:
  - Transfer with reason `'no_resolution'`
  - Send message: "Vou transferir você para um especialista que pode ajudar melhor."
  - Return early

**Step 9: Generate AI Response**
- Build system prompt from bot config with injected context
- Format conversation history for Groq API
- Call `groqApiService.generateAIResponse()` with:
  - `customerMessage: content`
  - `conversationHistory: formattedHistory`
  - `systemPrompt: enrichedPrompt`
  - `botConfig: botConfig`
  - `context: mergedContext`
- Handle errors with retry logic (already in groqApiService)

**Step 10: Analyze Response Quality**
- Call `groqApiService.analyzeSentiment(content)` on customer message
- Call `groqApiService.extractIntent(content)` on customer message
- Store sentiment and intent in message metadata
- If sentiment is `'negative'` and confidence > 0.8:
  - Increment retry count in conversation metadata
  - Check if should trigger transfer

**Step 11: Save AI Response**
- Call `aiAssistantService.createMessage()` with:
  - `direction: 'outbound'`
  - `senderType: 'ai'`
  - `content: aiResponse.content`
  - `tokensUsed: aiResponse.tokensUsed`
  - `latencyMs: aiResponse.latencyMs`
  - `model: aiResponse.model`
  - `sentiment: analyzedSentiment`
  - `intent: extractedIntent`

**Step 12: Update Conversation State**
- Update `lastMessageAt` timestamp
- Reset retry count if positive sentiment detected
- Update conversation context with latest interaction summary
- Call `aiAssistantService.updateConversation()`

**Step 13: Return Response**
- Return object: `{ success: true, message: aiMessage, conversation: updatedConversation }`
- Include `shouldTransfer: false` flag
- Log successful processing with conversation ID and latency

Error handling throughout:
- Wrap entire function in try-catch
- Log errors with full context
- On error, attempt graceful degradation:
  - Send fallback message: "Desculpe, estou com dificuldades técnicas. Um atendente entrará em contato."
  - Create transfer to human agent
  - Log error to `alert_logs` table

### 4. Implement Token Usage Monitoring Service

**File:** `file:WhatsSuite-main/backend/src/services/tokenMonitoringService.js` (new file)

Create monitoring functions:
- `trackTokenUsage(tokensUsed, conversationId, messageId)` - Record usage
- `getDailyUsage(date)` - Get total tokens for specific date
- `getCurrentUsagePercentage()` - Calculate percentage of daily limit
- `checkAndAlertThreshold()` - Check if 80% threshold crossed
- `resetDailyCounter()` - Reset at midnight (scheduled job)
- `getUsageStats(startDate, endDate)` - Get historical usage data

Redis integration:
- Use Redis client from `file:WhatsSuite-main/backend/src/infra/cache/redisClient.js`
- Store daily usage: `SET ai:tokens:daily:{YYYY-MM-DD} {count} EX 86400`
- Store per-conversation usage: `HINCRBY ai:tokens:conversation:{conversationId} total {count}`
- Store alert state: `SET ai:tokens:alert_sent:{YYYY-MM-DD} 1 EX 86400`

Alert logic:
- Check current usage percentage before each API call
- If >= 80% and alert not sent today:
  - Create alert log via `aiAssistantService`
  - Emit Socket.IO event to admin dashboard
  - Send notification to configured admin users
  - Set alert flag in Redis to prevent duplicate alerts

Scheduled job:
- Create cron job that runs at midnight (00:00)
- Reset daily counter in Redis
- Archive previous day's usage to PostgreSQL `alert_logs` table
- Clear alert sent flag

### 5. Create API Endpoints for Conversation Engine

**File:** `file:WhatsSuite-main/backend/src/interfaces/http/controllers/aiConversationController.js` (new file)

Implement controller methods:
- `processMessage(req, res)` - Handle inbound messages from WhatsApp
- `getConversation(req, res)` - Get conversation details
- `listConversations(req, res)` - List all conversations with filters
- `transferConversation(req, res)` - Manual transfer to human
- `closeConversation(req, res)` - Close conversation
- `getTokenUsage(req, res)` - Get current token usage stats

**File:** `file:WhatsSuite-main/backend/src/interfaces/http/routes/aiConversationRoutes.js` (new file)

Define routes:
- `POST /api/v1/ai/conversations/message` - Process inbound message
- `GET /api/v1/ai/conversations/:id` - Get conversation
- `GET /api/v1/ai/conversations` - List conversations
- `POST /api/v1/ai/conversations/:id/transfer` - Transfer to human
- `POST /api/v1/ai/conversations/:id/close` - Close conversation
- `GET /api/v1/ai/token-usage` - Get token usage stats

Add authentication middleware from `file:WhatsSuite-main/backend/src/interfaces/http/middlewares/authMiddleware.js`

Add validation middleware for request bodies

Register routes in `file:WhatsSuite-main/backend/src/interfaces/http/routes/v1.js`

### 6. Add Socket.IO Real-time Events

**File:** `file:WhatsSuite-main/backend/src/services/conversationEngine.js` (update)

Import socketHub and emit events:
- `conversation:new` - When new conversation created
  - Payload: `{ conversation, client }`
  - Room: `role:admin`, `role:supervisor`

- `conversation:message` - When new message added
  - Payload: `{ message, conversation }`
  - Room: `conversation:{conversationId}`, `role:admin`

- `conversation:transferred` - When transferred to human
  - Payload: `{ conversation, reason, targetAgent }`
  - Room: `agent:{targetAgentId}`, `role:admin`

- `ai:token_alert` - When token usage reaches 80%
  - Payload: `{ usage, limit, percentage, timestamp }`
  - Room: `role:admin`

- `conversation:updated` - When conversation state changes
  - Payload: `{ conversation, changes }`
  - Room: `conversation:{conversationId}`, `role:admin`

### 7. Update Database Repositories

**File:** `file:WhatsSuite-main/backend/src/infra/db/aiRepository.js` (new file)

Create repository for AI-specific queries:
- `getConversationWithMessages(conversationId, limit)` - Join query
- `getClientConversationHistory(clientPhone, limit)` - Historical data
- `getActiveConversationsCount(tenantId)` - Dashboard metric
- `getTokenUsageByDate(startDate, endDate)` - Usage analytics
- `getConversationsByStatus(tenantId, status, limit)` - Filtered list

Use parameterized queries with `pg` pool from `file:WhatsSuite-main/backend/src/infra/db/postgres.js`

Follow repository pattern from existing files in `file:WhatsSuite-main/backend/src/infra/db/`

### 8. Add Logging and Monitoring

Throughout all services, add structured logging:
- Use Pino logger from `file:WhatsSuite-main/backend/src/infra/logging/logger.js`
- Include context: `{ conversationId, clientPhone, tenantId, requestId }`
- Log levels:
  - `debug` - Context building, token tracking
  - `info` - Message processing, AI responses
  - `warn` - Retry attempts, threshold alerts
  - `error` - API failures, transfer triggers

Add performance metrics:
- Track latency for each step in conversation engine
- Log total processing time per message
- Track Groq API response times
- Monitor token usage trends

Create audit trail:
- Log all AI responses to `ai_messages` table
- Track transfer events in `ai_conversations.transfer_reason`
- Store token usage in `alert_logs` for historical analysis

## Mermaid Diagram

```mermaid
sequenceDiagram
    participant Client
    participant ConversationEngine
    participant ContextBuilder
    participant GroqAPI
    participant TransferRules
    participant Database
    participant SocketIO

    Client->>ConversationEngine: Inbound WhatsApp Message
    ConversationEngine->>Database: Get/Create Conversation
    ConversationEngine->>Database: Save Inbound Message
    
    ConversationEngine->>ContextBuilder: Build Client Context
    ContextBuilder->>Database: Fetch Client Data
    ContextBuilder->>Database: Fetch Loyalty Info
    ContextBuilder->>Database: Fetch Appointments
    ContextBuilder->>Database: Fetch Conversation History
    ContextBuilder->>GroqAPI: Summarize Old Messages (>7 days)
    ContextBuilder-->>ConversationEngine: Enriched Context
    
    ConversationEngine->>TransferRules: Evaluate Transfer Triggers
    alt Transfer Triggered
        TransferRules-->>ConversationEngine: Transfer Required
        ConversationEngine->>Database: Update Conversation Status
        ConversationEngine->>SocketIO: Emit conversation:transferred
        ConversationEngine-->>Client: Transfer Notification
    else Continue with AI
        ConversationEngine->>GroqAPI: Generate AI Response (with retry)
        GroqAPI->>GroqAPI: Check Token Limit
        alt Token Limit OK
            GroqAPI->>GroqAPI: Retry Logic (5 attempts)
            GroqAPI-->>ConversationEngine: AI Response + Token Usage
            ConversationEngine->>Database: Save AI Message
            ConversationEngine->>Database: Update Conversation
            ConversationEngine->>SocketIO: Emit conversation:message
            ConversationEngine-->>Client: AI Response
        else Token Limit Exceeded
            GroqAPI-->>ConversationEngine: Token Limit Error
            ConversationEngine->>SocketIO: Emit ai:token_alert
            ConversationEngine->>Database: Transfer to Human
            ConversationEngine-->>Client: Fallback Message
        end
    end
```