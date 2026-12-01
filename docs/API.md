# API guide

All routes are below `/api`. The browser uses same-origin cookies, not Authorization bearer tokens. First `GET /auth/session` obtains a CSRF token and anonymous cookie. For each mutation include `Origin` and `X-CSRF-Token`. The gateway supplies its private service header. A successful sign-in rotates the cookie and CSRF token. `GET /auth/me` returns the authenticated user and effective plan.

| Group | Routes | Scope |
| --- | --- | --- |
| Health | GET /health | Live database check, public |
| Identity | GET /auth/session, GET /auth/me; POST /auth/register, /login, /logout, /recover | Registration cannot choose a role |
| Account | PATCH /auth/profile; POST /auth/password, /auth/recovery-key | Current account |
| Sessions | GET /auth/sessions; DELETE /auth/sessions/:id; POST /auth/sessions/revoke-others | Current account |
| Brands | GET/POST /businesses; PUT/DELETE /businesses/:id | Workspace; owner mutations |
| Posts | GET/POST /posts; GET/PATCH/DELETE /posts/:id | Workspace and role |
| Generation | POST /plans/generate | Seven drafts, owner/editor |
| Metrics | PUT /posts/:id/metrics | Owner, Pro/Studio, published post |
| Dashboard | GET /dashboard; GET /analytics | Workspace; analytics paid |
| Export | GET /exports/posts | Workspace CSV |
| Templates | GET/POST /templates; PUT/DELETE /templates/:id | Shared read; tenant custom write |
| Media | GET/POST /media; GET/DELETE /media/:id | Private tenant files |
| Workspace | GET/PATCH /workspace; POST /workspace/resubmit | Owner mutations |
| Team | GET /workspace/team; POST /workspace/invites; DELETE /workspace/invites/:id, /workspace/members/:id | Owner |
| Billing | GET /billing; POST /billing/checkouts; POST /billing/checkouts/:id/complete; POST /billing/trial, /cancel, /downgrade; GET /billing/invoices/:id | Owner and workspace |
| Notifications | GET /notifications; PATCH /notifications/:id/read | Current recipient |
| Platform | GET /admin; POST /admin/workspaces/:id/review; GET /admin/activity | Administrator |

Post list accepts `status`, `platform`, `businessId`, `weekStart`, `q`, `sort`, `page`, `pageSize` (maximum 100). Dates are real date-only values; weekStart must be a Monday between 2000 and 2100. A post date is weekStart + dayOfWeek (0–6).

Errors use `{error:{message,code?,fields?}}`, with 400 for validation, 401 for missing/invalid identity, 403 for forbidden roles/limits, 404 for absent or foreign-tenant records, 409 for conflicts and 429 for throttling. Requests and responses are no-store.
