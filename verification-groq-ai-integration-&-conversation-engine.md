I have the following verification comments after thorough review and exploration of the codebase. Implement the comments by following the instructions in the comments verbatim.

---
## Comment 1: Conversation engine and context builder not implemented; AI flow and 7-day summarization absent

Add the orchestrator `conversationEngine.js` under `e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services` to receive inbound WhatsApp messages, build context (client history, loyalty, appointments, preferences), summarize history older than 7 days, and call Groq before sending replies. Create a dedicated context builder module in the same folder to assemble that data and inject summaries. Wire the engine into the existing inbound path (e.g., via a controller/route) so messages flow through this logic.

### Referred Files
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services
---
## Comment 2: Groq service lacks retry/backoff and token-limit monitoring/alerts

Enhance `e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services\groqApiService.js` to wrap chat completions with up to 5 retries spaced by ~60s, handling 429/5xx transient errors. Add token accounting per call (prompt/completion/total), persist a daily counter (e.g., Redis), enforce the 100,000-token daily limit, and emit a one-time alert at 80% usage. Expose helpers to get/reset usage and fail fast when the cap is exceeded.

### Referred Files
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services\groqApiService.js
---
## Comment 3: Transfer-to-human detection via keywords/retry-count not present

In the AI conversation processing flow (new `conversationEngine.js` in `e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services`), track a per-conversation retry counter in `metadata`. Before calling Groq, check inbound content for the specified keywords (case-insensitive) and transfer immediately; after each unsuccessful AI attempt, increment the counter and transfer when it reaches 3. Use existing transfer utilities to update status and notify the client.

### Referred Files
- e:\Retro_Baber_v2\app\WhatsSuite-main\backend\src\services
---