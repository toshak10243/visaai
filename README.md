# DigiAbroad

Study-abroad preparation platform: Next.js frontend, NestJS backend, Python document service, PostgreSQL.

## Local run (no Docker)

    python scripts/acceptance-local.py start --frontend-port 3001

Then open http://localhost:3001. Use `status`, `stop` or `restart` the same way.

## Single-server deployment

1. Copy `deploy/app.env.example` to `deploy/app.env` and fill it.
2. `docker compose --env-file deploy/app.env up --build -d`
3. Terminate HTTPS in front of nginx.

A new, empty database is created from `backend/schema/`. For an existing database apply the new files in `backend/scripts/migrations/` after a backup.

Not production ready yet: the compose setup has not been run end to end, TLS, backups and monitoring are not set up, and Terms/Privacy are unapproved drafts. See `CURRENT_CONTEXT.md` and `PENDING_TASKS.md`.
