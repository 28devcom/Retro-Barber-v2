# API Layer (Routes, Controllers, Middlewares)

## OVERVIEW
HTTP interface layer with Express Router organized by resource domain.

## WHERE TO LOOK

| Task | Location | Notes |
|------|----------|-------|
| Route definitions | `routes/*.js` (18 files) | Resource endpoints |
| Controllers | `controllers/*.js` (16 files) | Request handling |
| Middleware | `middlewares/*.js` (13 files) | Cross-cutting logic |
| Validators | `validators/*.js` (10 files) | Input validation |

## CONVENTIONS

- **Routes**: `router.use('/resource', routeFiles)`, grouped by domain
- **Controllers**: Export `router` objects, use async handlers
- **Validators**: `express-validator` schemas before controllers
- **Middleware**: Stack order: requestContext → enforceHttps → helmet → cors → backpressure → rateLimit → sanitize → compression
- **Response**: `res.locals.requestId` for correlation, error handler catches all

## ANTI-PATTERNS

- NEVER implement business logic in controllers (delegate to services)
- NEVER return error details in production responses
- NEVER use synchronous operations in middleware
- NEVER skip middleware validation for any public endpoint
- NEVER hardcode status codes - use `http-status` package

## UNIQUE PATTERNS

- **responseWrapper**: Middleware adds `{ success, data, message, code, requestId }` to all responses
- **enforceHttps**: Forces HTTPS redirect unless `HTTP_REQUIRE_HTTPS=false`
- **backpressure**: Rejects requests when queue exceeds `HTTP_BACKPRESSURE_QUEUE`
- **rateLimit**: Per-user and global limits configured via env vars
- **sanitizeInput**: Strips dangerous characters from request bodies

## CRITICAL DEPENDENCIES

- `express` Router and middleware
- `express-validator` for input validation
- `http-status` for status codes
- `AppError` from `../../shared/errors.js`
- Pino logger for request tracing
