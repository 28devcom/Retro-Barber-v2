I have created the following plan after thorough exploration and analysis of the codebase. Follow the below plan verbatim. Trust the files and references. Do not re-verify what's written in the plan. Explore only when absolutely necessary. First implement all the proposed file changes and then I'll review all the changes together at the end.

## Observations

The codebase follows a well-structured architecture with clear separation between frontend (React + Zustand) and backend (Node.js + Express + PostgreSQL). The AI assistant infrastructure is already in place with database tables (`ai_conversations`, `ai_messages`, `ai_transfer_rules`), backend services (`aiAssistantService.js`, `conversationEngine.js`), and Zustand store (`aiAssistantStore.ts`). Socket.IO real-time events are implemented in `aiConversationEvents.js` with events like `conversation:new`, `conversation:updated`, and `conversation:transferred`. The admin pages follow a consistent pattern using Framer Motion animations, shadcn/ui components, and Material UI styling with the dark theme (`#0a0a0a` background, `#C9A962` gold accent).

## Approach

Create a comprehensive real-time conversation monitoring dashboard (`AdminConversationsAI.tsx`) that displays active AI conversations, metrics, and alerts. The page will integrate with the existing `aiAssistantStore` for state management, use Socket.IO via `getEventsSocket` for real-time updates, and follow the established admin page patterns. The implementation will include metric cards, an alerts panel, a conversations table with filtering, and a detailed conversation modal with human takeover functionality. Transfer rules configuration will be integrated as a separate section within the page. API status indicators will monitor Groq and WhatsSuite health using existing backend endpoints.

## Implementation Steps

### 1. Create Main Dashboard Page Component

**File**: `file:src/pages/admin/AdminConversationsAI.tsx`

Create the main page component with the following structure:
- Import necessary dependencies: `motion` from `framer-motion`, icons from `lucide-react`, UI components from `@/components/ui`, and `useAIAssistantStore` from `@/store/aiAssistantStore`
- Set up state management for active tab (conversations/transfer-rules), selected conversation, modal visibility, and filters
- Implement Socket.IO connection using `getEventsSocket` from `file:WhatsSuite-main/frontend/src/lib/eventsSocket.js`
- Add event listeners for `conversation:new`, `conversation:updated`, `conversation:transferred`, `conversation:message`, and `conversation:timeout`
- Structure the page with header, metrics section, alerts panel, and main content area
- Use the same layout pattern as `file:src/pages/admin/AdminDashboard.tsx` with Framer Motion animations

### 2. Build Metrics Cards Section

Create four metric cards at the top of the dashboard:
- **Active Conversations**: Display count from `aiAssistantStore.conversations` filtered by `status: 'active'`
- **Appointments Today**: Fetch from backend API endpoint `/api/v1/ai/metrics/appointments-today` or calculate from `dataStore.appointments`
- **Success Rate**: Calculate from `aiAssistantStore.conversations` where `status: 'closed'` and no transfer occurred
- **Average Response Time**: Fetch from backend metrics endpoint or calculate from `aiMessages` `latencyMs` field
- Each card should show the value, a change indicator (green/red arrow with percentage), and an icon
- Use the same `StatCard` pattern from `file:src/pages/admin/AdminDashboard.tsx` with gold accent colors
- Add real-time updates when Socket.IO events are received

### 3. Implement Alerts Panel

Create a collapsible alerts panel below metrics:
- Display recent alerts from `aiAssistantStore.alertLogs` filtered by type (`transfer`, `system`, `sentiment_alert`)
- Show color-coded indicators: red for critical (bot stuck, transfer needed), yellow for warnings (waiting, timeout), green for success (completed)
- Each alert item should display: icon, message text, timestamp (relative time like "há 5 min"), and a "View" button
- Clicking "View" should open the conversation detail modal for that conversation
- Limit to 5 most recent alerts, with a "View All" link to expand
- Use `file:src/components/ui/alert.tsx` for styling consistency
- Subscribe to `conversation:updated` events to add new alerts in real-time

### 4. Create Conversations Table

Build the main conversations table with the following columns:
- **Cliente**: Display `clientName` or `clientPhone` if name is unavailable
- **Status**: Show status badge with appropriate color and icon (⚠️ warning for needs help, ⏸️ waiting, ✅ success for completed, 🔄 transferred)
- **Última Mensagem**: Display relative time from `lastMessageAt` field
- **Ações**: Render "Ver" and "Assumir" buttons (Assumir only for active/waiting conversations)
- Implement filtering by status using dropdown (All, Active, Waiting, Transferred, Closed)
- Add search functionality to filter by client name or phone
- Use `file:src/components/ui/table.tsx` for table structure
- Implement pagination if more than 20 conversations
- Update table in real-time when Socket.IO events are received

### 5. Build Conversation Detail Modal

Create a modal component to display full conversation history:
- **Header**: Show client name, phone, loyalty level (fetch from `dataStore.clients`), and status badge
- **Client Context Panel**: Display last visit date, favorite barber, total appointments, loyalty points, and any admin notes
- **Message History**: Render all messages from `aiAssistantStore.messages` for the conversation
  - Client messages: blue background, left-aligned
  - AI messages: gold background, right-aligned
  - System messages: gray background, centered
  - Highlight messages where bot failed to understand (check `sentiment: 'negative'` or `confidence < 0.5`)
- **Action Buttons**: 
  - "Deixar bot continuar": Close modal, no action
  - "Assumir conversa": Call `aiAssistantStore.transferConversation()` with reason "manual_takeover", update status to "transferred", emit Socket.IO event
  - "Transferir para humano": Same as Assumir but with different reason "explicit_transfer"
- Use `file:src/components/ui/dialog.tsx` for modal structure
- Add loading states while fetching messages

### 6. Implement Human Takeover Functionality

When admin clicks "Assumir conversa":
- Call backend API `POST /api/v1/ai/conversations/:id/transfer` with payload: `{ reason: 'manual_takeover', targetAgentId: currentUserId }`
- Update conversation status in `aiAssistantStore` to `'transferred'`
- Send WhatsApp message to client via backend: "Um atendente está assumindo a conversa..."
- Emit Socket.IO event `conversation:transferred` to notify other admins
- Show success toast notification
- Redirect to WhatsSuite chat interface or open chat in new tab using `chatId` from conversation
- Update conversation table to reflect new status

### 7. Create Transfer Rules Configuration Section

Add a second tab "Regras de Transferência" with the following:
- Display list of existing transfer rules from `aiAssistantStore.transferRules`
- Each rule card should show: name, trigger type, keywords/conditions, action, and active toggle
- "Nova Regra" button to open rule creation modal
- Rule creation form with fields:
  - **Nome da regra**: Text input
  - **Quando ativar**: Dropdown with options (keyword, sentiment, no_resolution, explicit_request, business_hours, queue_full)
  - **Condições**: Dynamic fields based on trigger type (keywords array for keyword type, threshold for sentiment, count for no_resolution)
  - **Ação**: Dropdown (transfer, notify, tag, close)
  - **Prioridade**: Dropdown (low, normal, high, urgent)
  - **Mensagem template**: Textarea for custom message to client
- Save button calls `aiAssistantStore.addTransferRule()`
- Edit and delete functionality for existing rules
- Drag-and-drop to reorder rules (affects `orderIndex` field)
- Use `file:src/components/ai/TransferRulesConfig.tsx` as reference if it exists

### 8. Add API Status Indicators

Create a status bar at the bottom or top-right of the dashboard:
- **Groq API Status**: Fetch from backend `/api/v1/ai/health/groq` endpoint
  - Show green checkmark if status is "operational"
  - Show red X if status is "down" or last request failed
  - Display uptime percentage and last check time
- **WhatsSuite Status**: Fetch from backend `/api/v1/health` endpoint
  - Same status indicators as Groq
- Poll these endpoints every 30 seconds for updates
- Show alert banner if either service is down
- Display historical uptime data in a tooltip on hover
- Use `file:src/components/ui/badge.tsx` for status badges

### 9. Integrate Real-Time Socket.IO Updates

Set up Socket.IO event handlers in `useEffect`:
- **conversation:new**: Add new conversation to `aiAssistantStore.conversations`, show toast notification, increment active conversations metric
- **conversation:updated**: Update existing conversation in store, refresh metrics if status changed
- **conversation:transferred**: Update conversation status, show alert in alerts panel, play notification sound (optional)
- **conversation:message**: Add message to `aiAssistantStore.messages`, update `lastMessageAt` in conversation, refresh conversation table
- **conversation:timeout**: Update conversation status to "abandoned", show warning alert
- Use the same pattern as `file:WhatsSuite-main/frontend/src/hooks/useChatEvents.js` for event handling
- Ensure proper cleanup in `useEffect` return function to remove listeners

### 10. Add Filtering and Search Functionality

Implement client-side filtering for conversations:
- **Status filter**: Dropdown with options (All, Active, Waiting, Transferred, Closed, Abandoned)
- **Priority filter**: Dropdown (All, Low, Normal, High, Urgent)
- **Date range filter**: Date picker for `createdAt` or `lastMessageAt` range
- **Search**: Text input to filter by `clientName` or `clientPhone` (case-insensitive)
- Apply filters using `useMemo` to avoid re-rendering on every state change
- Show "No conversations found" empty state when filters return no results
- Add "Clear filters" button to reset all filters

### 11. Implement Metrics Calculation Logic

Create helper functions to calculate dashboard metrics:
- **Active Conversations Count**: `conversations.filter(c => c.status === 'active').length`
- **Appointments Today**: Fetch from backend or filter `dataStore.appointments` by today's date
- **Success Rate**: `(closedWithoutTransfer / totalClosed) * 100`
- **Average Response Time**: Calculate mean of `messages.filter(m => m.senderType === 'ai').map(m => m.latencyMs)`
- **Change Percentages**: Compare current metrics with previous period (yesterday or last week)
- Store calculated metrics in component state and update when conversations change
- Use `useMemo` for expensive calculations

### 12. Add Loading and Error States

Implement proper loading and error handling:
- Show skeleton loaders for metrics cards while fetching initial data
- Display spinner in conversations table while loading
- Show error toast if API calls fail
- Add retry button for failed requests
- Use `file:src/components/ui/skeleton.tsx` for loading states
- Implement error boundary to catch React errors
- Show "Connection lost" banner if Socket.IO disconnects

### 13. Style According to Wireframe Specifications

Apply the exact styling from wireframe 1 in the spec:
- Background: `#0a0a0a` (dark)
- Card backgrounds: `#1a1a1a` with `1px solid #333` border
- Text colors: white for primary, `#999` for secondary, `#666` for tertiary
- Gold accent: `#C9A962` for values, buttons, and highlights
- Status badge colors: 
  - Warning: `#F59E0B` background with 20% opacity
  - Waiting: `#3B82F6` background with 20% opacity
  - Success: `#10B981` background with 20% opacity
- Alert icon colors: red `#EF4444`, yellow `#F59E0B`, green `#10B981`
- Button styles: `6px 12px` padding, `6px` border-radius, `1px solid #333` border
- Use `12px` border-radius for cards
- Font sizes: 28px for h1, 18px for h2, 14px for body, 12px for small text

### 14. Add Conversation Export Functionality

Implement export feature for conversation history:
- Add "Export" button in conversation detail modal
- Generate CSV or JSON file with all messages, timestamps, and metadata
- Include client context (name, phone, loyalty level)
- Use browser download API to save file
- Add option to export all conversations (filtered by current filters)
- Backend endpoint: `GET /api/v1/ai/conversations/:id/export`

### 15. Implement Keyboard Shortcuts

Add keyboard shortcuts for common actions:
- `Ctrl/Cmd + K`: Focus search input
- `Esc`: Close modal
- `Ctrl/Cmd + R`: Refresh conversations
- `Ctrl/Cmd + T`: Switch to transfer rules tab
- Use `useEffect` with `keydown` event listener
- Show keyboard shortcuts help modal with `?` key

## Sequence Diagram

```mermaid
sequenceDiagram
    participant Admin
    participant Dashboard as AdminConversationsAI
    participant Store as aiAssistantStore
    participant Socket as Socket.IO
    participant Backend as Backend API
    participant WhatsApp

    Admin->>Dashboard: Opens Conversas IA page
    Dashboard->>Store: fetchConversations()
    Store->>Backend: GET /api/v1/ai/conversations
    Backend-->>Store: Return conversations list
    Store-->>Dashboard: Update conversations state
    Dashboard->>Socket: Connect & subscribe to events
    
    Note over Dashboard: Display metrics, alerts, table
    
    WhatsApp->>Backend: New message from client
    Backend->>Socket: Emit conversation:message
    Socket-->>Dashboard: Receive event
    Dashboard->>Store: Update conversation
    Dashboard->>Dashboard: Refresh table & metrics
    
    Admin->>Dashboard: Clicks "Ver" on conversation
    Dashboard->>Store: fetchMessages(conversationId)
    Store->>Backend: GET /api/v1/ai/messages?conversationId=X
    Backend-->>Store: Return messages
    Store-->>Dashboard: Update messages state
    Dashboard->>Dashboard: Open modal with history
    
    Admin->>Dashboard: Clicks "Assumir conversa"
    Dashboard->>Store: transferConversation(id, reason)
    Store->>Backend: POST /api/v1/ai/conversations/:id/transfer
    Backend->>WhatsApp: Send "Atendente assumindo..."
    Backend->>Socket: Emit conversation:transferred
    Socket-->>Dashboard: Receive event
    Dashboard->>Dashboard: Update status, show toast
    Dashboard->>Dashboard: Redirect to chat interface
```

## API Endpoints Required

The following backend endpoints need to be available (most already exist in `file:WhatsSuite-main/backend/src/services/aiAssistantService.js`):

- `GET /api/v1/ai/conversations` - List conversations with filters
- `GET /api/v1/ai/conversations/:id` - Get single conversation
- `POST /api/v1/ai/conversations/:id/transfer` - Transfer to human
- `PUT /api/v1/ai/conversations/:id` - Update conversation
- `GET /api/v1/ai/messages?conversationId=X` - Get messages for conversation
- `GET /api/v1/ai/transfer-rules` - List transfer rules
- `POST /api/v1/ai/transfer-rules` - Create transfer rule
- `PUT /api/v1/ai/transfer-rules/:id` - Update transfer rule
- `DELETE /api/v1/ai/transfer-rules/:id` - Delete transfer rule
- `GET /api/v1/ai/metrics/dashboard` - Get dashboard metrics
- `GET /api/v1/ai/health/groq` - Check Groq API status
- `GET /api/v1/health` - Check WhatsSuite status
- `GET /api/v1/ai/conversations/:id/export` - Export conversation

## Component Structure

```
AdminConversationsAI.tsx
├── Header (title, description, tutorial button)
├── Tabs (Conversas | Regras de Transferência)
├── MetricsSection
│   ├── MetricCard (Active Conversations)
│   ├── MetricCard (Appointments Today)
│   ├── MetricCard (Success Rate)
│   └── MetricCard (Average Response Time)
├── AlertsPanel
│   └── AlertItem[] (recent alerts with view button)
├── ConversationsTable
│   ├── FilterBar (status, priority, search)
│   ├── TableHeader
│   └── ConversationRow[] (client, status, time, actions)
├── ConversationDetailModal
│   ├── ClientContextPanel
│   ├── MessageHistory
│   └── ActionButtons (continue, assume, transfer)
├── TransferRulesSection
│   ├── RulesList
│   └── RuleFormModal
└── APIStatusBar
    ├── GroqStatus
    └── WhatsSuiteStatus
```

## Testing Considerations

While no test framework is configured, consider these manual testing scenarios:
- Verify real-time updates when new conversations arrive
- Test human takeover flow end-to-end
- Confirm Socket.IO reconnection after network interruption
- Validate filtering and search functionality
- Test modal interactions and keyboard shortcuts
- Verify metrics calculations are accurate
- Test with multiple conversations (pagination)
- Confirm API error handling and retry logic