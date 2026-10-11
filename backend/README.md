# Toleena Rose API

Node 22 · TypeScript · Express 5 · PostgreSQL (Drizzle ORM) · zod · JWT.

## Local development

```bash
cp .env.example .env          # set DATABASE_URL and JWT_ACCESS_SECRET
npm install
npm run db:migrate
ADMIN_EMAIL=you@example.com ADMIN_NAME="Your Name" ADMIN_PASSWORD='a-strong-password' npm run admin:create
npm run dev
```

`npm test` runs the suite against a throwaway embedded PostgreSQL; no database setup is needed.

## Production (Docker)

The stack (database, API, and the web container that serves the frontend and proxies `/api`) is defined in the repository root:
copy `.env.example` to `.env` there, fill it in, then run `docker compose up -d --build` from the root.

```bash
docker compose run --rm -e ADMIN_EMAIL=... -e ADMIN_NAME=... -e ADMIN_PASSWORD=... api node dist/scripts/createAdmin.js
```

The container applies migrations on start, runs as a non-root user and exposes `/api/health/live` and `/api/health/ready`.
On a server, put a TLS-terminating reverse proxy (Caddy or nginx) in front of the web container; the API keeps `TRUST_PROXY=1`.
The server refuses to start in production with placeholder secrets.

## Security model

- Access token: 15-minute JWT, role and status re-read from the database on every request.
- Refresh token: opaque, stored hashed, rotated on every use; reuse revokes the whole session family. httpOnly cookie scoped to `/api/auth`, `Secure` in production.
- Cookie endpoints verify `Origin` / `Sec-Fetch-Site`; CORS is an exact allowlist.
- Passwords use argon2id. Failed logins lock the account temporarily; responses never reveal whether an account exists.
- Rate limits on login, refresh and token-link endpoints. The limiter is in-memory: with more than one API instance, switch to a shared store (e.g. Redis).
- Invites and password resets are emailed (SMTP). `POST /api/auth/forgot-password` always answers 202 so it never reveals which addresses exist, and is limited per IP and per account. Without `SMTP_HOST`, development prints the email to the log; production refuses to start without it.
- Past reservations are closed in the database: confirmed become `completed`, pending become `cancelled` (flagged `closed_automatically`, not restorable). A job runs at startup and every 5 minutes; reads also apply the same rule, so results are correct between runs.
- Viewers can only read current reservations.
- Invite and reset tokens are single-use, stored hashed and expire. Viewer links are revocable.
- Writes to reservations are serialized with an advisory lock, and a database exclusion constraint prevents overlapping bookings.

## API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/login`, `/refresh`, `/logout`, `/forgot-password`, `GET /api/auth/me` |
| Invites | `GET /api/invites/:token`, `POST /api/invites/:token/accept` |
| Reservations | `GET/POST /api/reservations`, `POST /quote`, `GET/PATCH/DELETE /:id`, `POST /:id/restore` |
| Settings | `GET/PATCH /api/settings` (patch: admin) |
| Staff (admin) | `GET/POST /api/staff`, `PATCH/DELETE /:id`, `POST /:id/link` |
| Viewer link | admin: `GET/DELETE /api/viewer-link`, `POST /regenerate`; public: `GET /api/viewer/:token/reservations` |
| Analytics (admin) | `GET /api/analytics?range=7d\|30d\|year` |
| Audit (admin) | `GET /api/audit-logs` |

Errors use `{ "error": { "code", "message", "details?", "requestId" } }`.
