# Test results

Environment: Ubuntu 24, Node 22, PostgreSQL 16 (local), run on a fresh copy of the project (`npm ci`, build, test, start).

## Automated API tests (Vitest + Supertest, real PostgreSQL)

Command: `cd backend && npm test`
Result: **2 files, 26 tests, 26 passed, 0 failed.**

### Smoke tests (4)
| Check | Result |
|---|---|
| Health endpoint responds | Pass |
| Register -> login -> /me -> create business -> generate 7-post week -> edit -> fresh login still shows the data (also verified directly in the database) -> search/filter -> delete | Pass |
| Dashboard counts and usage; analytics and metrics blocked on Free (403), unlocked on Pro, 409 if post not published, totals and ranking correct | Pass |
| Business CRUD | Pass |

### Security tests (22)
| Check | Result |
|---|---|
| 9 protected endpoints reject requests with no token (401) | Pass |
| Garbage, tampered, wrong-secret and `alg=none` tokens rejected | Pass |
| Wrong password and unknown email return the same error | Pass |
| Auth rate limiting returns 429 | Pass |
| User B cannot read, edit, delete, add metrics to, or generate for user A's data (all 404); lists stay empty | Pass |
| Invalid registration input rejected (short name, bad email, short/oversized password, empty body) | Pass |
| Duplicate email rejected (409) | Pass |
| Invalid post, business, metrics, id and sort inputs rejected (400) | Pass |
| Malformed JSON (400) and oversized body (413) | Pass |
| SQL-injection string in search is treated as data; table intact | Pass |
| Password stored as bcrypt hash; no password data in register/login/me responses | Pass |
| `X-Content-Type-Options` present, `X-Powered-By` removed | Pass |
| Free limit of 10 posts/month enforced (partial plan 7+3, then 403 `PLAN_LIMIT`), lifted on Pro | Pass |
| 6 parallel generate requests cannot exceed 10 posts | Pass |

## Real-browser end-to-end run (Playwright / Chromium, against the production build)
Register via the UI -> dashboard -> add business -> generate week with a promotion -> edit a post -> reload page (data persists) -> Analytics locked on Free -> upgrade to Pro -> Analytics unlocked -> log out. All steps passed with no JavaScript console errors. Login page also rendered at 390px mobile width.
This browser run was a one-off manual script and is not included as an automated test in the repository.

## Build and startup checks
| Check | Result |
|---|---|
| `backend`: `npm ci`, `npm run build` (tsc strict) | Pass |
| `frontend`: `npm ci`, `npm run build` (tsc + Vite) | Pass |
| Production server starts, applies schema, seeds demo account, serves API and SPA (deep link `/calendar` returns the app) | Pass |
| Demo login (`demo@postplan.app`) works | Pass |

## Not tested / limitations
- **Docker (`docker compose up --build`) was NOT run**: Docker was not available in the build environment. The Dockerfile and compose file follow the same steps that were verified manually (build frontend, build backend, run `node dist/server.js` with a PostgreSQL `DATABASE_URL`). Please run it once before submitting.
- GitHub Actions workflow (`.github/workflows/ci.yml`) has not been executed.
- No automated frontend unit tests; no load or penetration testing; not tested in Safari/Firefox.
- Logout is client-side only (stateless JWT), so it is not covered by an API test.
