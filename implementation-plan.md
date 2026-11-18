# PostPlan: Implementation Plan

## 1. Project overview and SaaS concept
PostPlan helps small business owners decide what to post. The owner enters business type, target audience, platform and promotion; the system generates a weekly content plan (idea + caption per day) shown in a calendar, with dashboard and Pro analytics. Business model: Free (10 posts/month) and Pro (unlimited, analytics).

## 2. Requirements
**Functional:** register/login; business CRUD; weekly plan generation; post CRUD with status; search/filter/sort; dashboard; Free-plan limit; Pro-only analytics and metrics entry; simulated plan switch.
**Non-functional:** user data isolation; password hashing; input validation on every endpoint; responsive UI; one-command deployment (Docker Compose); automated tests; no secrets in the repository.

## 3. System architecture
React SPA -> Express REST API -> PostgreSQL. The API also serves the built frontend, so one container + one database container run the whole system.

## 4. Technology stack
React 19, Vite, TypeScript, Tailwind CSS 4, React Router; Node 22, Express 5, TypeScript, Zod, JWT, bcryptjs, helmet, express-rate-limit; PostgreSQL 16 (`pg`); Vitest + Supertest; Docker.
Deviation: `pg` + SQL schema instead of Prisma (Prisma engine binaries could not be downloaded in the build environment).

## 5. Database schema
`users(id, email unique, name, password_hash, plan, created_at)` 1-N `businesses(id, user_id, name, type, audience, platform)` 1-N `posts(id, user_id, business_id, week_start, day_of_week, title, caption, platform, promotion, status, likes, comments, reach, created_at)`. Cascading deletes. See `backend/db/schema.sql`.

## 6. API endpoints
See the table in `README.md`.

## 7. Frontend pages
Login, Register, Dashboard, Calendar (+ post modal), Posts list, Businesses, Analytics (Pro), Plan. Components: toasts, modals, confirm dialog, status badges, empty states, loading indicators; sidebar on desktop, bottom nav on mobile.

## 8. Authentication and security design
bcrypt (cost 10), JWT HS256 (7 days) verified on every request with the user re-loaded from the DB; ownership checks in every SQL query (`AND user_id = $n`); Zod validation; helmet headers; CORS allow-list; rate limiting on login/register; generic login error; parameterised SQL; plan limits enforced server-side under a per-user advisory lock; no secrets in the repo.

## 9. Testing strategy
Automated Vitest + Supertest tests on a real PostgreSQL (smoke + security), a real-browser end-to-end run of the main journey, production build checks, manual Docker run by the reviewer.

## 10. Implementation phases
1. Plan and database. 2. Auth. 3. Business + posts + generator. 4. Plan limits, dashboard, analytics. 5. Frontend. 6. Tests. 7. Docker, docs, packaging.

## 11-14. Tasks, dependencies, priorities, verification

| # | Task | Depends on | Priority | Verification | Status |
|---|---|---|---|---|---|
| 1 | Database schema | none | High | Applied to PostgreSQL, tests use it | Completed |
| 2 | Config, DB pool, migrate-on-start | 1 | High | Server starts, schema applied | Completed |
| 3 | Register / login / me (JWT, bcrypt) | 2 | High | Smoke + security tests | Completed |
| 4 | Auth middleware, rate limit, error handler | 3 | High | Security tests (401, 429) | Completed |
| 5 | Business CRUD with ownership checks | 4 | High | Smoke + isolation tests | Completed |
| 6 | Weekly plan generator | 5 | High | Smoke test (7 posts, promotion text) | Completed |
| 7 | Posts CRUD, search/filter/sort | 5 | High | Smoke + validation tests | Completed |
| 8 | Free-plan limit (server-side, race-safe) | 7 | High | Limit + parallel-request tests | Completed |
| 9 | Pro analytics + metrics endpoints | 7, 8 | Medium | Smoke + 403 tests | Completed |
| 10 | Dashboard endpoint | 7 | Medium | Smoke test | Completed |
| 11 | Frontend shell, auth pages, routing | 3 | High | Browser E2E | Completed |
| 12 | Calendar, posts, businesses, plan, analytics pages | 11, 5-10 | High | Browser E2E | Completed |
| 13 | Automated smoke + security tests | 3-10 | High | 26/26 passing | Completed |
| 14 | Dockerfile + docker-compose | 12 | High | Written; not run (no Docker in build environment) | Blocked: needs verification by reviewer or on a machine with Docker |
| 15 | README, .env.example, CI workflow, packaging | all | High | Fresh-unzip install, test and build re-run | Completed |
| 16 | AI caption assistance (LLM) | 12 | Post-MVP | n/a | Pending (not in MVP) |
| 17 | Reusable template library | 12 | Post-MVP | n/a | Pending (not in MVP) |
| 18 | Instagram/Facebook API integration, real payments | n/a | Post-MVP | n/a | Pending (not in MVP) |

## 15. Final submission checklist
- [x] Backend, frontend, PostgreSQL persistence
- [x] Registration, login, protected routes, data isolation
- [x] CRUD, validation, error handling
- [x] Smoke and security tests documented with real results
- [x] README, `.env.example`, `.gitignore`, no secrets, no `node_modules`
- [x] Git repository initialised and committed
- [ ] `docker compose up --build` verified on a machine with Docker
- [ ] Pushed to GitHub (only with the owner's approval)
