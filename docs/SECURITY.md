# Local security model

The supported handoff is a local classroom demonstration. It is not a certified production service. Classroom passwords are documented for local evaluation.

## Trust boundaries

The browser reaches the frontend. The frontend proxies `/api` to a loopback/private backend and overwrites its internal authentication and original-host headers. `INTERNAL_API_TOKEN` exists only in those server processes. The normal launcher generates it at each startup. Browser bundles receive no database credentials or API keys. The backend does not trust arbitrary forwarded IP headers.

The API derives user, role and workspace from a persisted session. It never accepts the tenant ID or role from a form. Queries use parameters; ownership filters cover posts, brands, templates, notifications, invoices and uploads. Composite foreign keys stop posts referencing another workspace's brand or image. Workspace row locks serialize quota checks, invitations and subscription changes.

## Authentication

Passwords use bcrypt cost 12, minimum 10 characters and a maximum of 72 UTF-8 bytes. Session credentials are random 256-bit opaque tokens. Only their SHA-256 hashes are saved. Cookies are HttpOnly, SameSite=Lax, scoped to `/`, and expire after eight hours by default. A maximum of five active sessions is enforced. Logout deletes the server session; password changes revoke other sessions; owners can deactivate members; users can revoke their own other sessions.

CSRF tokens accompany mutations, including sign-in and registration. The API also verifies the exact Origin and rejects cross-site requests. Email and IP authentication limits and per-user write limits use PostgreSQL counters. Expired counters/sessions are cleaned periodically on API traffic.

Local HTTP cookies intentionally omit Secure so localhost evaluation works. No random JWT signing secret or browser localStorage bearer token is used.

Recovery is a one-time random key shown at registration or rotated after password confirmation. Its hash is stored. Successful recovery consumes the key, replaces the password and revokes sessions. No email provider or email-verification claim is included.

## Authorization and files

Owners manage brands, billing, team and content approval. Editors draft/review content; editing approved content returns it to Draft. Viewers read only. Administrators review workspaces; the platform endpoint does not provide private caption/image browsing. Pending/rejected workspaces can prepare drafts; approval is required for approved/scheduled/published statuses. Suspension blocks workspace mutations.

Uploads allow still JPEG, PNG and WebP only, limit the request to 5 MB and decoded images to 25 million pixels, decode/re-encode using Sharp, resize to 1800 pixels and remove original metadata. Storage keys are server-generated UUIDs under a workspace path. SVG and HTML uploads are rejected. Images are served after authentication and tenant checks with no-store caching. A referenced image cannot be deleted. The default store is local disk; Docker uses a private local MinIO bucket, with no browser bucket credentials.

## Billing and data integrity

Prices and entitlements come from PostgreSQL. Completion locks the workspace and checkout. A unique checkout/invoice relationship prevents replay creating multiple invoices. No real payment processor is integrated.

Post usage is an append-only creation ledger. Deletion leaves its quota event. Seven-draft creation commits all seven or none. Subscriptions are evaluated on each request, so expiry changes effective access without a scheduler. Downgrades retain existing records and apply lower limits to new creation.

## Implemented scope and verification limits

This project has no deployment, TLS termination, automated off-device backups, monitoring/on-call process, verified email delivery, external OAuth publishing or real billing. Docker configuration is supplied but was not execution-tested on the preparation computer. Automated tests cover important boundaries and workflows; they do not prove absence of every possible defect.
