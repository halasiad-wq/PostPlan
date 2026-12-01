# PostPlan

A local SaaS demonstration for small businesses that need a shared social media content calendar. Built with React, Vite, Express, TypeScript and PostgreSQL.

## Start here

Install **Node.js 24 LTS** and extract the ZIP to a writable folder. Run these commands from the folder containing this README:

The source files sit directly in the project folder, alongside `package.json`, `frontend` and `backend`. The ZIP contains no extra `postplan` wrapper folder.

```sh
npm ci
npm run dev
```

Open **http://localhost:3000**. The first start creates a dedicated PostgreSQL cluster, applies migrations and adds fictional classroom accounts. No database installation, API key, deployment or Docker is required. Dependency installation requires internet access; normal local use does not.

If port 3000 is busy, use `npm run dev -- --port 3001`. Stop with Ctrl+C. Keep `.data` to preserve accounts, passwords, subscriptions and uploads between starts. An account on another computer is a separate local record; this ZIP supplies seed data rather than copying your working database.

## Classroom accounts

All initial passwords: **`PostPlanLocal2026!`**. These accounts are deliberately included for local evaluation.

| Email | Role / scenario |
| --- | --- |
| owner@postplan.test | Owner of Juniper Studio, Pro, three brands |
| editor@postplan.test | Editor in the same workspace; draft and review content |
| viewer@postplan.test | Read-only member of the same workspace |
| admin@postplan.test | Platform administrator; approve/reject/suspend workspaces |
| free@postplan.test | Free owner, one brand, limited monthly allowance |
| second@postplan.test | A separate workspace for checking data isolation |
| pending@postplan.test | Workspace awaiting approval |
| suspended@postplan.test | Workspace with read-only access after suspension |

You can also register a new account. Registration always creates a **Free owner** and a **pending workspace**. Sign in separately as the administrator and approve it on Platform. Owners invite editors/viewers using a copied, single-use invitation link. Save the recovery key shown once after registration; email delivery is not configured. For existing sample accounts, create a recovery key under Settings before trying recovery.

## What works

- Workspaces isolate brands, posts, custom templates, images, billing and activity. Owners, editors, viewers and platform administrators have distinct API permissions.
- Brand/post/template CRUD; search, filtering and pagination; weekly calendar; seven-draft generation in English or Arabic; draft/review/approval tracking and caption copying.
- Private image upload with decoding, metadata removal, resizing and tenant checks. Ten credited local photos and self-hosted fonts are included.
- Free / Pro / Studio plans, server-enforced limits, one 14-day trial, local checkout success/decline, replay-safe invoices, renewal, cancellation and expiry.
- Manual performance tracking, comparison bars and CSV export. Notifications, invitation links, activity history, profile/password changes and session revocation.
- English and Arabic interface with right-to-left layout, responsive navigation and an installable PWA. New builds update the service worker; an open page offers Update now so unsaved work is preserved.
- Weekly draft generation fills reusable local templates with brand details in English or Arabic.

**Publishing is manual.** PostPlan does not authenticate to social networks, send posts to them, fetch insights or run a timed publishing worker. `scheduled` is a planning status. `published` records a user action. Payments are a simulator and collect no money.

## Architecture and local data

Browser / installed PWA → React frontend and same-origin `/api` gateway → private Express API → PostgreSQL and private images. During development Vite is the frontend/gateway. A production build uses `scripts/frontend.ts`. A random server-to-server credential authenticates the gateway to the API and is never embedded in browser JavaScript.

Normal startup stores PostgreSQL under `.data/local/postgres` (loopback port 55446), its generated password under `.data/local/password`, and images under `.data/uploads`. The launcher binds both application processes to loopback. Do not run two PostPlan launchers against the same working data at once. If a previous process still owns the port, stop it before starting another.

For a local PostgreSQL you already manage, copy `.env.example` to `.env.local`, set `DATABASE_URL` to a loopback database and explicitly set `SEED_DEMO=true` if fictional records are wanted. The launcher rejects remote database hosts. Migrations preserve existing records and have checksums; do not edit an already-applied SQL file. Add a new numbered migration instead.

To back up a local classroom installation, stop the app cleanly, then copy the **whole `.data` folder** to a private location on the same OS/PostgreSQL version. For the configured local PostgreSQL, standard `pg_dump`/`pg_restore` can be used with a separate copy of uploads. Never send `.data`, environment files or a working database in a public source archive.

## Build and checks

```sh
npm run build
npm start
npm test
npm run test:browser
npm run check:env
npm run check:i18n
```

`npm start` serves the production build on the same local URL and retains data. `npm test` creates an isolated PostgreSQL database and never resets working data. Browser tests use Edge on Windows by default. Alternatively install Chromium with `npx playwright install chromium` and set `BROWSER_CHANNEL=chromium`. In Linux CI, provide a loopback `TEST_DATABASE_URL` for a PostgreSQL role allowed to create disposable databases. Test results are written under `test-results`.

## Optional local Docker setup

Docker Desktop with Compose is an alternative to the normal Node launcher:

```sh
npm run setup:docker
docker compose --env-file .env.docker up --build
```

Open **http://localhost:3000**. The supplied Compose file defines four local services: frontend, backend, PostgreSQL and MinIO. Only frontend is published to loopback; the API, database and image bucket stay on the Compose network. Generated `.env.docker` credentials are shared privately by the corresponding services. Docker volumes retain database and images. Use `docker compose --env-file .env.docker down` to stop while preserving volumes. Docker data is separate from the embedded PostgreSQL data.

Docker was not available on the preparation computer, so the container runtime path has **not** been execution-tested. The ordinary Node workflow is the evaluated path. No cloud services or deployment are included.

## Documentation and source handoff

`deliverables/submission` contains the proposal, standalone architecture/database PDFs, final report (including both sections in full), editable PowerPoint, teacher access sheet, demonstration guide and submission checklist. These describe the implemented local SaaS design and the observed verification results. No PaaS or IaaS service is used. `deliverables/study` contains a separate Arabic/English study guide. Editable report sources and diagrams are under `deliverables/sources` and `scripts/documents`.

`npm run documents` rebuilds PDFs using a local Chromium-based browser. PowerPoint generation uses `scripts/documents/build-powerpoint.ps1` on Windows with PowerPoint installed. `npm run package:source` creates the sanitized `artifacts/PostPlan_Source.zip` with source and final deliverables, excluding dependencies, build output, runtime data, personal environment files and Git metadata.

See `docs/SECURITY.md`, `docs/API.md`, `docs/REQUIREMENTS.md` and `docs/ASSETS.md` for the implementation boundaries and credits.
