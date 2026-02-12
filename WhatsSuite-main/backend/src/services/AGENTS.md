# Backend Services

## OVERVIEW
Business logic layer orchestrating domain operations across chats, users, queues, WhatsApp, and messaging.

## WHERE TO LOOK

| Task | Location | Notes |
|------|----------|-------|
| Chat operations | `chatService.js`, `chatAutoAssignmentService.js` | Assignment logic, status changes |
| User management | `userService.js`, `userConnectionService.js` | CRUD, session tracking |
| Queue management | `queueService.js`, `queueMembershipService.js` | Assignments, membership |
| WhatsApp integration | `whatsappService.js`, `whatsappInboundService.js` | Baileys SDK wrapper |
| Messaging | `messageService.js`, `massMessagingService.js` | Send/receive logic |
| Broadcast | Warmup services (8 files) | Engagement automation |
| Dashboard | `dashboardAggregatorService.js` | Metrics aggregation |

## CONVENTIONS

- **Service pattern**: Export named exports, no default
- **Error handling**: Throw `AppError` with status/message
- **Repository calls**: Never import repositories directly - use service layer
- **Transactions**: Use `pool.query` with transaction blocks when needed
- **Logging**: Always include `{ requestId, userId, tag }` context

## ANTI-PATTERNS

- NEVER call repositories directly from controllers
- NEVER handle HTTP concerns (validation, auth) in services
- NEVER use `console.log` - use Pino logger
- NEVER store secrets or JWT tokens in service state
- NEVER use synchronous DB operations in services

## UNIQUE PATTERNS

- **Auto-assignment**: `chatAutoAssignmentService.js` implements round-robin algorithm with Redis locks
- **Warmup engine**: 8 specialized services handle conversation simulation
- **Broadcast worker**: Separate `broadcast.worker.js` runs async TTS and spintax processing
- **Connection tracking**: `userConnectionService.js` monitors real-time presence via Socket.IO

## CRITICAL DEPENDENCIES

- `pg` - PostgreSQL queries
- `redis` - Caching, locks, sessions
- `socketHub` - Real-time event emissions
- `whatsappManager` - Baileys session management
