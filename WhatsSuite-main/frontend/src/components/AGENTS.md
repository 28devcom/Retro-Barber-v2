# Frontend Components

## OVERVIEW
React 18 components using Material UI v5, organized by feature domain.

## WHERE TO LOOK

| Task | Location | Notes |
|------|----------|-------|
| Chat UI | `chatExclusive/*` (11 files) | Message bubbles, input, modals |
| WhatsApp sessions | `whatsapp/*` (4 files) | QR code, pairing, status |
| Users management | `users/*` (3 files) | Table, badges, forms |
| Queues management | `queues/*` (4 files) | Lists, forms, modals |
| Broadcast | `broadcast/*` (5 files) | Forms, history, templates |
| Charts | `charts/*` (4 files) | Premium MUI charts |
| Layout | `Layout.jsx`, `Sidebar.jsx`, `Header.jsx` | App shell |
| Routing | `ProtectedRoute.jsx`, `PermissionGate.jsx` | Auth guards |

## CONVENTIONS

- **Naming**: PascalCase with `.jsx` extension
- **Props**: Destructure with defaults at function signature
- **Styles**: Use `sx` prop for one-off, `styled()` for reusable
- **State**: Local via `useState`, global via Context hooks
- **API**: Use centralized service files, not `fetch` directly
- **Error handling**: Try-catch with `ApiError` handling

## ANTI-PATTERNS

- NEVER use class components
- NEVER embed large SVG icons - use `@mui/icons-material`
- NEVER duplicate `MessageBubble` logic - reuse from `chatExclusive/`
- NEVER hardcode colors - use `theme.palette` or `theme.semanticColors`
- NEVER pass complex objects through `location.state` - use URL params

## UNIQUE PATTERNS

- **PermissionGate**: Hides children based on role/permission props
- **ProtectedRoute**: Wraps Route, redirects unauthenticated users
- **chatExclusive/**: Domain-specific components isolated from generic UI
- **Modal composition**: Reuse `ConfirmDialog` for all destructive actions
- **Broadcast components**: Separate template selection from campaign management

## CRITICAL DEPENDENCIES

- `@mui/material` - Component library
- `@mui/icons-material` - Icons (import individually)
- `apiClient` - From `../api/client.js`
- Context providers - `AuthContext`, `ChatContext`, `ThemeModeContext`
- Custom hooks - `usePermissions`, `useChatEvents`, `useChatApi`
