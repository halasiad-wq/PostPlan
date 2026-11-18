# PostPlan

A SaaS for small businesses that answers the daily question **"What should I post today?"**
The owner enters their business, target audience, platform and promotion. PostPlan generates a full week of post ideas with ready-to-use captions, shown in a content calendar with a dashboard and (Pro) analytics.

Built for the Cloud Computing laboratory: React + TypeScript frontend, Express + TypeScript REST API, PostgreSQL database, JWT authentication, Docker deployment.

---

## Quick start (Docker, recommended)

Requirements: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose).

```bash
git clone <this-repo-url> postplan
cd postplan
docker compose up --build
```

Open **http://localhost:8080**.

| Demo account | |
|---|---|
| Email | `demo@postplan.app` |
| Password | `demo1234` |

Or click **Create an account** to register. Every account only sees its own data.
The demo account is created automatically (set `SEED_DEMO=false` in `.env` to disable it).

Stop with `Ctrl+C`. Remove containers and the database volume with `docker compose down -v`.
Ports in use? Copy `.env.example` to `.env` and change `APP_PORT` / `DB_PORT`.

The database schema is created automatically when the API starts (no manual migration step).

---

## Features

| Area | What it does |
|---|---|
| Accounts | Register, log in (JWT), per-user data isolation |
| Businesses | CRUD: name, type, target audience, main platform |
| Plan generator | Weekly plan (Mon-Sun) with a post idea and caption per day, using the business details and an optional promotion (rule/template-based, no AI) |
| Content calendar | Week view, previous/next week, add / edit / delete posts, status Draft / Scheduled / Published |
| Posts list | Search, filter by status and platform, sort by date / created / engagement |
| Dashboard | Posts by status, usage vs. plan limit, upcoming posts |
| Free plan | 10 posts per month, enforced on the server |
| Pro plan | Unlimited posts, analytics, per-post performance tracking (likes, comments, reach entered by the owner) |

Plan switching is a **simulated** upgrade (no payment integration). Analytics come from numbers the owner types in; there is no Instagram/Facebook API integration.
"AI assistance" and "templates" from the original idea are listed as post-MVP (see `implementation-plan.md`).

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 4, React Router |
| Backend | Node.js 22, Express 5, TypeScript, Zod validation |
| Database | PostgreSQL 16 using `pg` and a plain SQL schema |
| Auth | JWT (HS256, 7 days), bcrypt password hashing |
| Security | helmet, auth rate limiting, CORS allow-list, parameterised SQL |
| Tests | Vitest + Supertest (API smoke + security), real PostgreSQL |
| DevOps | Multi-stage Dockerfile, Docker Compose, GitHub Actions CI |

**Deviation from the suggested stack:** Prisma ORM was replaced by `pg` with a plain `db/schema.sql`. Reason: Prisma downloads native engine binaries at install time, which was blocked in the build environment, so it could not be installed and verified. All queries are parameterised and the schema is applied automatically at startup.

---

## Architecture

```
Browser (React SPA)
   |  fetch /api/*   Authorization: Bearer <JWT>
   v
Express API (TypeScript) ---------> PostgreSQL
 |- routes/auth.ts        register, login, me, plan switch
 |- routes/businesses.ts  business CRUD
 |- routes/content.ts     generator, posts CRUD, metrics, dashboard, analytics
 |- schemas.ts            Zod validation
 |- generator.ts          weekly plan templates
 '- serves frontend/dist  (production build, SPA fallback)
```

Project layout:

```
postplan/
|- backend/   src/ (API), db/schema.sql, test/ (Vitest + Supertest)
|- frontend/  src/ (pages, components, API client)
|- Dockerfile, docker-compose.yml, .env.example
|- implementation-plan.md, test-results.md
'- .github/workflows/ci.yml
```

### Database

| Table | Purpose |
|---|---|
| `users` | email (unique), name, `password_hash`, plan (`free`/`pro`) |
| `businesses` | belongs to a user: name, type, audience, platform |
| `posts` | belongs to a user and a business: week_start, day_of_week, title, caption, platform, promotion, status, likes, comments, reach |

Deleting a user or business cascades to its posts. Every query filters by the signed-in user's id; another user's record returns `404`.

### REST API

All endpoints except `/api/health`, `/api/auth/register` and `/api/auth/login` need `Authorization: Bearer <token>`.

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Create account, returns token + user |
| POST | `/api/auth/login` | Log in, returns token + user |
| GET | `/api/auth/me` | Current user |
| PATCH | `/api/auth/plan` | Switch plan (simulated) |
| GET/POST | `/api/businesses` | List / create |
| PUT/DELETE | `/api/businesses/:id` | Update / delete |
| POST | `/api/plans/generate` | Generate a weekly plan `{businessId, promotion?, weekStart?}` |
| GET | `/api/posts` | List; query: `status, platform, businessId, weekStart, q, sort` |
| POST | `/api/posts` | Create a post |
| GET/PATCH/DELETE | `/api/posts/:id` | Read / update / delete |
| PUT | `/api/posts/:id/metrics` | Pro: save likes, comments, reach (post must be published) |
| GET | `/api/dashboard` | Counts, usage, upcoming posts |
| GET | `/api/analytics` | Pro: totals and best performing posts |

Errors use `{ "error": { "message", "code", "fields?" } }` with proper status codes (400, 401, 403, 404, 409, 413, 429).

---

## Local development (without Docker for the app)

Requirements: Node.js 20+ (22 recommended) and PostgreSQL 13+.

1. Create the databases (one for the app, one for tests):
   ```sql
   CREATE USER postplan WITH PASSWORD 'choose-a-password';
   CREATE DATABASE postplan OWNER postplan;
   CREATE DATABASE postplan_test OWNER postplan;
   ```
   Or start only PostgreSQL with Docker: `docker compose up -d db` (port 5433, user/db `postplan`).
2. Backend:
   ```bash
   cd backend
   cp .env.example .env        # edit DATABASE_URL (and optionally JWT_SECRET)
   npm install
   npm run dev                 # API on http://localhost:8080, applies the schema on start
   ```
3. Frontend (second terminal):
   ```bash
   cd frontend
   npm install
   npm run dev                 # http://localhost:5173 (proxies /api to :8080)
   ```
4. Optional demo data: `cd backend && npm run seed:demo`.

Migrations: `backend/db/schema.sql` is idempotent (`CREATE TABLE IF NOT EXISTS`) and runs on every API start. Run it manually with `npm run migrate`.

Production build without Docker: `cd frontend && npm run build`, then `cd ../backend && npm run build && npm start`; the API serves `frontend/dist` on port 8080.

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string (set by Docker Compose) |
| `JWT_SECRET` | no | Token signing secret. If empty, a random one is generated at start (sessions end on restart). Set it in production. |
| `PORT` | no | API port, default 8080 |
| `SEED_DEMO` | no | `true` creates the demo account on start |
| `DEMO_PASSWORD` | no | Password for the demo account (default `demo1234`) |
| `CORS_ORIGIN` | no | Comma-separated allowed origins for cross-origin use |
| `AUTH_RATE_LIMIT_MAX` | no | Login/register attempts per 15 min per IP, default 30 |

No secrets are committed. `.env` files are git-ignored; only `.env.example` files are tracked. The Docker Compose default database password is for local demos only: override it with `POSTGRES_PASSWORD` for anything shared.

---

## Testing

```bash
cd backend
export DATABASE_URL=postgres://postplan:<password>@localhost:5432/postplan_test
npm test
```

26 automated API tests run against a real PostgreSQL database:

- **Smoke:** health, register, login, protected access, business CRUD, plan generation, post edit/delete, data persists across a fresh login, Pro-only analytics and metrics.
- **Security:** missing / garbage / tampered / wrong-secret / `alg=none` tokens rejected; no cross-user read, edit, delete or metrics access; input validation (bad emails, short passwords, bad UUIDs, enums, lengths, negative metrics, malformed JSON, oversized body); SQL-injection text treated as data; bcrypt hashes stored and no password data in responses; security headers; auth rate limiting; Free-plan limit enforced on the server, including 6 parallel requests.

Results and the manual checks are in [`test-results.md`](test-results.md).

---

## Known limitations

- Logout is client-side (the JWT is deleted from the browser); tokens are stateless and expire after 7 days.
- The Free-plan limit counts posts currently existing that were created this calendar month (UTC); deleting a post frees one slot.
- Captions are template-based, not AI generated. Analytics are manual input. Payments are simulated.
- No email verification or password reset.
- The Docker build was written to the same pattern as the tested local build, but Docker was not available in the build environment (see `test-results.md`).

---

## Publishing to GitHub

```bash
git remote add origin https://github.com/<your-user>/postplan.git
git push -u origin main
```
(Create the empty repository on GitHub first. Make it private if your course requires it.)
