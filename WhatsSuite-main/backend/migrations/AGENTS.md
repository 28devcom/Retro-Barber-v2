# Database Migrations

## OVERVIEW
56 versioned SQL migrations for PostgreSQL schema evolution.

## WHERE TO LOOK

| Task | File Pattern | Notes |
|------|---------------|-------|
| Initial schema | `001_init.sql` | Base tables |
| Core features | `002-015_*.sql` | Auth, messages, assignments |
| Hardening | `016-029_*.sql` | Security, audit, indexes |
| Advanced features | `030-057_*.sql` | Multitenant, broadcasts, warmup |

## CONVENTIONS

- **Naming**: `###_descriptive_name.sql` (zero-padded, sequential)
- **Execution**: Run on container startup via `migrationRunner.js`
- **Idempotence**: Use `IF NOT EXISTS` and `ON CONFLICT ... DO NOTHING`
- **Rollback**: Not supported - use new migration to fix
- **Comments**: `-- Feature: {name}` or `-- Ticket: {REF}` at file start

## ANTI-PATTERNS

- NEVER modify existing migrations after deployment
- NEVER include data seeding in migrations (use `scripts/seedAdmin.js`)
- NEVER drop columns without checking references
- NEVER use `SELECT *` in `CREATE TABLE AS` statements
- NEVER assume tables exist - always check in new migrations

## UNIQUE PATTERNS

- **Soft delete pattern**: Add `deleted_at` timestamp column, update WHERE clauses
- **Audit tables**: Every major table has `*_audit_log` tracking changes
- **Multitenant**: `tenant_id` columns with foreign key to `tenants` table
- **Hyper-scale**: Partitioning setup in `032_hyper_scale.sql`
- **Archiving**: Retention policies in `035_retention_archiving.sql`
- **Feature flags**: Feature toggles stored in `system_settings` table

## CRITICAL NOTES

- Migrations run automatically on backend container start
- Track applied migrations in `schema_migrations` table
- Always add indexes after table creation
- Use `TEXT` for JSON columns, not JSONB (for compatibility)
