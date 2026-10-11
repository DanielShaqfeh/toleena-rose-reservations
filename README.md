# Toleena Rose — Reservation System

Internal reservation management system for chalet staff. See `PROJECT_SPEC.md` (in your outputs
folder / provided earlier) for the full requirements — roles, reservation types, pricing rules,
conflict logic, etc.

## Structure

```
toleena-rose-reservations/
  frontend/   React + TypeScript + Vite + Tailwind (see frontend/README.md)
  backend/    Node 22 + TypeScript + Express + PostgreSQL (see backend/README.md)
```

## Status

- ✅ Frontend (React + Vite) — see `frontend/README.md`.
- ✅ Backend API with auth, reservations, settings, staff and audit log — see `backend/README.md`.
- ✅ Frontend connected to the API (dev: run the backend on :8080, then `npm run dev` in `frontend/`; Vite proxies `/api`).

## Production checklist

- Serve both the app and the API over HTTPS behind a reverse proxy (Caddy or nginx). Set `TRUST_PROXY=1` so rate limits see real client IPs.
- Backend environment: strong random `JWT_ACCESS_SECRET`, `DATABASE_URL`, `CORS_ORIGINS` (exact frontend origin), `APP_URL`, SMTP settings, `NODE_ENV=production`. Never commit `.env`.
- Frontend and API on the same site (for example `app.example.com` and `api.example.com`, or one domain with `/api` proxied) so the refresh cookie works with `COOKIE_SAME_SITE=lax`.
- Add security headers on the static host that serves the frontend: `Content-Security-Policy` (`default-src 'self'`; allow `fonts.googleapis.com` and `fonts.gstatic.com`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `frame-ancestors 'none'`.
- Back up PostgreSQL regularly (`pg_dump`) and test a restore.
- Run `npm audit` in both folders before each release; keep Node on a supported version.
- Use a database user with only the rights the app needs. Migrations need DDL rights and `CREATE EXTENSION pg_trgm` once.
