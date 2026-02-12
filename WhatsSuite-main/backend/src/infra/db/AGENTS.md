# Database Layer (Repositories)

## OVERVIEW
PostgreSQL data access layer using `pg` driver with repository pattern.

## WHERE TO LOOK

| Task | Location | Notes |
|------|----------|-------|
| User data | `userRepository.js`, `userConnectionRepository.js` | CRUD, soft deletes |
| Chat data | `chatRepository.js`, `chatMessageRepository.js` | Complex queries, joins |
| Queue data | `queueRepository.js`, `queueUserRepository.js` | Membership logic |
| WhatsApp | `whatsappSessionRepository.js`, `whatsappAuditRepository.js` | Session state |
| Broadcast | `massMessagingRepository.js`, `broadcastRepository.js` | Campaigns tracking |
| Audit | `auditRepository.js`, `authEventRepository.js` | Compliance logs |
| System | `systemSettingsRepository.js`, `metricsRepository.js` | Configuration |

## CONVENTIONS

- **Naming**: `{entity}Repository.js`, camelCase exports
- **Queries**: Parameterized with `$1, $2, ...` placeholders
- **Mapping**: `mapRowTo{Entity}()` functions for row → entity conversion
- **Returns**: Arrays for lists, null for not-found, object for singletons
- **SQL**: Column names in `snake_case` (e.g., `user_id`, `created_at`)

## ANTI-PATTERNS

- NEVER interpolate values into SQL (SQL injection risk)
- NEVER use `SELECT *` - always explicit columns
- NEVER handle HTTP errors in repositories
- NEVER use transactions in repository methods (caller's responsibility)
- NEVER return domain entities directly - return plain objects

## UNIQUE PATTERNS

- **Soft delete pattern**: `WHERE deleted_at IS NULL` in all queries
- **Audit pattern**: Separate `*AuditRepository` tables track changes
- **Migration tracking**: `schema_migrations` table tracks applied files
- **Connection pooling**: Reuses connections from `pool` (configured in `postgres.js`)
- **Conflict handling**: `ON CONFLICT ... DO NOTHING` pattern for idempotent inserts

## CRITICAL DEPENDENCIES

- `pg` pool from `postgres.js`
- Domain entities from `../../domain/`
- Logger from `../../infra/logging/logger.js`
