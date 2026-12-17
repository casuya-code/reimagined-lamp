# 3D Studio (Local)

A non-AI, hand-controlled 3D figure rigging and animation web app with a public landing page, auth, and local PostgreSQL persistence.

## Stack
- Client: Vite + TypeScript (Three.js)
- Server: Node.js + Express + TypeScript (`pg`)
- Database: Local PostgreSQL

## Prerequisites
- Node.js 18+
- PostgreSQL 14+ running locally

## 1) Create the database
Option A (local PostgreSQL):
```sql
CREATE DATABASE 3d_studio;
```

Option B (Docker, recommended for local dev):
```bash
docker compose up -d db
```
The SQL files in `database/init/` are mounted into the container and run automatically on first boot.

## 2) Configure environment
Copy `.env.example` to `.env` at repo root (or set env vars in your shell/PM). Required:
- `DATABASE_URL` (example: `postgresql://postgres:postgres@localhost:5432/3d_studio`)
- `JWT_SECRET` (long random string; **32+ chars required in production**)
- `CLIENT_ORIGIN` (example: `http://localhost:5173`)
- `PORT` (default `4000`)

## 3) Run database init scripts (local PostgreSQL only)
If you are not using Docker, run the SQL files in order:
```bash
psql "postgresql://postgres:postgres@localhost:5432/3d_studio" -f database/init/01_users.sql
psql "postgresql://postgres:postgres@localhost:5432/3d_studio" -f database/init/02_password_resets.sql
psql "postgresql://postgres:postgres@localhost:5432/3d_studio" -f database/init/03_projects.sql
```
(If you use Windows PowerShell with `psql` installed, the same commands work.)

## 4) Install dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

## 5) Run locally
In two terminals:
```bash
npm --prefix server run dev
npm --prefix client run dev
```
Or from repo root:
```bash
npm run dev
```
- Client: `http://localhost:5173`
- API: `http://localhost:4000`
- Health check: `GET http://localhost:4000/api/health`

## Quality checks
```bash
npm run typecheck   # typecheck server + client
npm run build       # build server + client
npm run test        # server smoke tests (run after build)
npm run smoke       # build + smoke tests
```

## Notes
- Auth uses an httpOnly cookie (`3d_studio_session` by default). API requests must use `credentials: 'include'`.
- Password reset emails are logged to the server console in dev (no SMTP required) unless you configure SMTP env vars.
- API includes basic hardening: request size limit, auth/password rate limits, zod validation, safe error responses, and security headers.
- Keep 3D scene rendering in `client/src/scene3d/`, input/drag in `client/src/interactions/`, UI/pages in `client/src/pages/` and `client/src/components/`, backend in `server/src/`, DB SQL in `database/init/`.

## Production checklist
- Set a strong `JWT_SECRET` (32+ chars) and `COOKIE_SECURE=true` behind HTTPS.
- Set `CLIENT_ORIGIN` to your real frontend origin.
- Run database migrations/init SQL before first start.
- Use `npm run build` and run the server with `npm --prefix server run start`.
- Serve the built client (`client/dist`) behind a static host/reverse proxy and proxy `/api` to the server.