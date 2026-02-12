I have the following verification comments after thorough review and exploration of the codebase. Implement the comments by following the instructions in the comments verbatim.

---
## Comment 1: Outbound AI replies use wrong WhatsApp sender import and parameters, causing send failures

Update `conversationEngine.js` to import `sendWhatsAppMessage` from `../services/whatsappService.js`. Change the call sites to pass `remoteNumber` and `content` (string or payload) instead of `to` and `text`. Verify the function signature matches `sendWhatsAppMessage` to avoid runtime errors when sending AI replies.

### Referred Files
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services\conversationEngine.js
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services\whatsappService.js
---
## Comment 2: AI/human routing handler not implemented; inbound still always invokes AI engine

Create `services/messageHandler.js` with routing logic (bot active, business hours, conversation status, transfer rule checks). In `whatsappInboundService.js`, replace the direct `processInboundMessage` invocation with a call to `getRoutingDecision`; only invoke the AI engine when it returns `route: 'ai'`, otherwise leave the chat for human handling.

### Referred Files
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services\whatsappInboundService.js
---
## Comment 3: Conversation inactivity timeout and state transitions not added

Add a timeout service that tracks last activity per conversation (e.g., Redis TTL + periodic DB sweep) and closes or marks conversations per the 10-minute rule. Call the activity tracker after inbound and outbound messages in `conversationEngine.js`. Ensure state transitions cover active, waiting, transferred, completed, and abandoned as specified.

### Referred Files
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services\conversationEngine.js
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\server.js
---
## Comment 4: Socket.IO conversation events for admin dashboard are missing

Implement an `aiConversationEvents` module to emit `conversation:new`, `conversation:updated`, and `conversation:transferred` (and reuse socketHub). Invoke these emits at creation/update/transfer points in `conversationEngine.js` so admin listeners receive real-time updates.

### Referred Files
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services\conversationEngine.js
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\infra\realtime\socketHub.js
---
## Comment 5: Client identification via phone lookup not implemented in data store

Add a lookup helper in `dataStore.ts` (e.g., `findClientByPhone`) that normalizes phone numbers and returns the matching client record, and expose it through the store so inbound AI flows can resolve client identity by phone.

### Referred Files
- e:\Retro_Baber_v2\app\src\store\dataStore.ts
---