# AGENTS.md

## Tech Stack (IMPORTANT: NOT Laravel)
- **Backend**: Node.js 18+ (ESM), Express, Socket.IO, PostgreSQL, Redis, Baileys (WhatsApp SDK)
- **Frontend**: React 18, Vite, Material UI v5, React Router, Socket.IO client
- **Infrastructure**: Docker, Docker Compose, Nginx reverse proxy

## Build & Development Commands

### Backend (Node.js)
```bash
cd backend
npm run dev          # Development with --watch
npm start            # Production
npm run start:qa     # QA environment
npm run start:prod   # Production (explicit)
npm run health       # Health check endpoint
npm run seed:admin   # Create initial admin user
```

### Frontend (React)
```bash
cd frontend
npm run dev          # Development server (port 5173, HTTPS)
npm run build:dev    # Build for development
npm run build:qa     # Build for QA
npm run build:prod   # Build for production
npm run preview      # Preview build (development mode)
```

### Docker
```bash
docker compose build         # Build all containers
docker compose up            # Start in foreground
docker compose up -d         # Start in background
docker compose down          # Stop all containers
docker compose logs -f backend  # Follow backend logs
docker compose ps            # Container status
```

### Running a Single Test
**No test framework configured**. Project has no test files, jest/vitest config, or test scripts. When adding tests, configure Vitest for frontend and Mocha/Jest for backend.

## Code Style Guidelines

### Backend (Node.js ESM)

#### Imports
- Always use `.js` extension in imports (ESM requirement)
- Group imports: node: protocol → external packages → internal modules
```javascript
import fs from 'node:fs';
import bcrypt from 'bcrypt';
import logger from '../infra/logging/logger.js';
import { AppError } from '../shared/errors.js';
```

#### Naming Conventions
- **Classes/Entities**: PascalCase (`User`, `AppError`)
- **Functions/Methods**: camelCase (`findByEmail`, `validateCredentials`)
- **Variables**: camelCase (`userEmail`, `isActive`)
- **Constants**: UPPER_SNAKE_CASE (`ROLES`, `MAX_BYTES`)
- **Files**: camelCase (`userService.js`, `errorHandler.js`)

#### Error Handling
- Use `AppError` class for all application errors (defined in `shared/errors.js`)
- Centralized error handler middleware in `interfaces/http/middlewares/errorHandler.js`
- Always include HTTP status code and descriptive message
- Log errors with request ID for audit trails
```javascript
throw new AppError('Invalid credentials', 401, { field: 'email' });
```

#### Database Queries
- Use PostgreSQL driver `pg` with parameterized queries
- Never interpolate values (SQL injection risk)
- Column names in snake_case (`user_id`, `created_at`)
- Repository pattern for data access (`infra/db/*Repository.js`)

#### Logging
- Use Pino logger (never `console.log`)
- Include structured context: `{ requestId, userId, tag }`
- Tags for easy filtering: 'AUTH', 'WHATSAPP', 'AUTO_ASSIGN'

#### Architecture Layers
```
src/
├── interfaces/   # HTTP routes, middleware, validators
├── services/     # Business logic, orchestration
├── domain/       # Entities, value objects
├── infra/        # DB, cache, logging, storage
├── shared/       # Errors, utilities, helpers
└── config/       # Environment, constants
```

### Frontend (React + Vite)

#### Imports
- Group imports: React → external packages → internal modules → styles
```javascript
import { useEffect } from 'react';
import { Button, Box } from '@mui/material';
import { apiClient } from '../api/client.js';
```

#### Component Organization
- Functional components with hooks (no class components)
- Props destructuring with defaults
- File naming: PascalCase for components (`MessageInput.jsx`)
- Co-locate styles using `sx` prop (MUI) or styled-components
- Separate concerns: hooks, services, components

#### State Management
- Context API for global state (AuthContext, ChatContext, etc.)
- Custom hooks for reusable logic (`usePermissions`, `useChatEvents`)
- Local state with useState/useReducer

#### API Calls
- Use centralized `apiClient` from `api/client.js`
- Always handle errors with try-catch
- Use `ApiError` class for typed errors
- Include timeout handling (default 15s)

#### Material UI Guidelines
- Use `sx` prop for one-off styles (not `styled()` unless reusable)
- Respect theme colors via `theme.palette`
- Follow semantic color system: primary, success, warning, error, info
- Use `theme.semanticColors` for custom semantic tokens

#### Error Boundaries
- Wrap routes with `ErrorBoundary` component
- Provide fallback UI for component errors

## Important Patterns

### Authentication Flow
- JWT tokens stored in memory (not localStorage)
- Redis session storage with revocation support
- Role-based access control: ADMIN, SUPERVISOR, AGENTE
- Always validate JWT on protected routes via middleware

### Socket.IO Integration
- Token in `Authorization` header OR `?token=` query param
- Join rooms: `agent:{userId}`, `queue:{queueId}`, `role:{role}`
- Events via socketHub for type-safe emissions

### Docker Development
- Use volumes for hot reloading backend code
- Environment variables in `.env` (never commit)
- Build frontend locally or via Docker (choose one)
- Nginx terminates TLS, proxies `/api/v1` to backend, serves frontend static files

### Security Notes
- All routes use HTTPS in production (`HTTP_REQUIRE_HTTPS=true`)
- Rate limiting and backpressure middleware enabled
- Helmet for security headers
- Input sanitization middleware
- Audit logging for all auth events

## When Modifying Code
1. **Backend**: Follow layered architecture → routes → controllers → services → repositories
2. **Frontend**: Keep components pure where possible, use memoization for expensive renders
3. **Database**: Add migrations in `backend/migrations/` (SQL files)
4. **Types**: Not using TypeScript - document function signatures clearly with JSDoc
5. **API**: All endpoints return `{ success, data, message, code, requestId }`

---

## Sub-Directories Knowledge Base

Detailed AGENTS.md files for complex domains:

| Directory | Description | Key Sections |
|-----------|-------------|--------------|
| [`backend/src/services/`](./backend/src/services/AGENTS.md) | Business logic layer (30 files) | Chat, user, queue, WhatsApp, broadcast operations |
| [`backend/src/infra/db/`](./backend/src/infra/db/AGENTS.md) | Repository layer (26 files) | PostgreSQL access patterns, mapping conventions |
| [`backend/src/interfaces/`](./backend/src/interfaces/AGENTS.md) | API layer (48 files) | Routes, controllers, middleware, validators |
| [`frontend/src/components/`](./frontend/src/components/AGENTS.md) | UI components (51 files) | React patterns, MUI usage, state management |
| [`backend/migrations/`](./backend/migrations/AGENTS.md) | Database schema (56 SQL files) | Migration conventions, naming, evolution patterns |

**Workflow**: Start with root AGENTS.md for overview, then dive into sub-directory AGENTS.md for domain-specific details.
