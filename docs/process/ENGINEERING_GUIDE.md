# How to work in this code

- `frontend/` Next.js (read frontend/AGENTS.md first). Screens: `src/app/(dashboard)/`. Sidebar: `src/lib/workspace-navigation.ts`.
- `backend/` NestJS. One folder per feature in `src/modules/`. New SQL: `scripts/migrations/`, and refresh `schema/01-schema.sql`.
- `ai-service/` Python document reading; only the backend calls it.
- Run: `python scripts/acceptance-local.py restart --frontend-port 3001` (stop before `npm run build` in frontend).
- Test: `npm test` in backend, `npm run test:workspace` in frontend.

Rules: the server decides fees, roles and ownership; the browser only displays them. Keep history for anything involving money. Comment the reason behind a rule, not what the line does. Never commit secrets or student files.
