# PostPlan requirements and evaluation map

PostPlan helps small businesses create and manage social media content plans. The existing React/Vite, Express/TypeScript and PostgreSQL stack is the implementation baseline. This project is a local university demonstration. It must not provision hosting, publish social media content to external services, create a GitHub repository or claim an online deployment.

The supplied Cloud Computing Lab project brief requires a real-world SaaS proposal, a web application, registration and authentication, multiple roles and permissions, CRUD, a user dashboard and isolation of authorized data. The brief explicitly marks a cloud database, cloud deployment and an online URL as optional. The user's expanded request adds local startup automation, subscription simulation, team workspaces, stronger authentication, bilingual UI, PWA support and a complete handoff package.

## Assignment requirements

| Requirement | PostPlan demonstration | Acceptance evidence |
| --- | --- | --- |
| Real-world SaaS problem | A business owner needs ideas, captions and an organized content calendar | Proposal describes that problem and the implemented workflow |
| Working web application | Browser interface backed by a real API and PostgreSQL | Fresh-extraction startup and production build |
| Registration and authentication | Owner registration, sign-in, sign-out and recovery | UI and API tests; logout revokes the server session |
| Multiple roles and permissions | Platform administrator, workspace owner and editor/member | Wrong-role mutations fail on the API, not only in navigation |
| CRUD | Business profiles, posts and reusable templates where implemented | Create one record, read it, update the same ID and delete/archive it |
| User dashboard | Real workspace counts, usage and upcoming content | Values agree with database records and current filters |
| Authorized data isolation | Workspace membership and server-derived scope | A second workspace cannot read or change another workspace's records |
| Persistence | PostgreSQL migrations and records retained across restarts | Restart and fresh-login checks without reseeding resets |
| Cloud database/deployment/link | Not included by the user's local-only scope | Report states this explicitly, with no invented hosted URL |

## SaaS additions requested for this project

- A workspace is the tenant boundary. A workspace may contain multiple business brands according to its plan. Members collaborate within a workspace without inheriting billing or administrator permissions.
- Subscription plans define server-enforced limits for brands, members and new posts. A local simulator demonstrates success, decline, invoices, renewal, cancellation and expiry. No real money is moved.
- A seven-day generator fills reusable local patterns using business name, audience, platform and promotion. It does not depend on external services.
- The calendar and post list share a date-only contract and consistent week boundaries. Status changes follow explicit permissions and review rules. Marking a post published records a manual status; it does not establish that Instagram, Facebook, TikTok or X received it.
- Analytics use manually entered or fictional demonstration metrics and say so. They must not be described as live platform insights.
- An optional media library validates images, tenant ownership and upload limits. Local assets and uploaded files work without cloud storage.
- English/Arabic navigation, forms and errors include right-to-left behavior. User-authored captions are not silently translated as though the translated text were the original.
- The PWA offers installation instructions and a safe public offline page. Private pages, session responses, billing and API records remain network-only. New builds update automatically without a reload loop.

## Required local evaluation path

The teacher extracts one source folder, installs the supported Node.js version, then runs `npm ci` and `npm run dev` from the project root. The launcher starts the local API/frontend and a dedicated persistent PostgreSQL installation where available. First startup applies migrations and seeds fictional accounts. Later startups preserve edits and passwords. It must not connect to or seed an unrelated hosted database.

Demo account information must be supplied for every implemented role. These are classroom accounts with clearly documented local passwords. The ZIP excludes personal environment files, provider keys, tokens, `.git`, `node_modules`, build caches and working database directories.

## Cloud concepts the student must explain

| Concept | Honest explanation for this submission |
| --- | --- |
| SaaS | A shared product with isolated workspaces, accounts, roles and subscriptions. The submitted runtime demonstrates that design locally. |
| PaaS | Not used. Node.js processes and PostgreSQL run locally. |
| IaaS | Not used. The supplied application runs on the local computer. |
| Local versus cloud | The evaluated application uses loopback addresses, local PostgreSQL and local image storage. |
| Docker | Container packaging and Compose are tools, not themselves SaaS, PaaS or proof that a cloud deployment occurred. |
| Content generation | Local templates produce seven editable drafts using brand details. |

## Handoff files

The assignment calls for a proposal/problem description, architecture, working application, database design, final report, a presentation and a live demonstration. The inherited user preferences additionally require standalone architecture/database PDFs reproduced completely inside the report, an editable PowerPoint with speaker notes, a separate Arabic/English study guide and a teacher account handout.

Suggested unnumbered filenames are `Project_Proposal.pdf`, `System_Architecture.pdf`, `Database_Design.pdf`, `Final_Project_Report.pdf`, `Presentation.pptx`, `Live_Demonstration_Guide.pdf`, `Teacher_Access.pdf`, `Submission_Checklist.txt` and `PostPlan_Study_Guide_AR_EN.pdf`. Final student identity must follow the user's clarification. Do not add an instructor name, an unrelated project URL or a repository invitation that does not exist for PostPlan.

## Suggested presentation sequence

1. Product and student details.
2. Small-business content-planning problem.
3. Workspace SaaS model and roles.
4. Business-to-weekly-plan workflow.
5. Local architecture and process boundaries.
6. Database entities and relationships.
7. One concrete CRUD example.
8. Plans, limits and payment simulation.
9. Authentication, authorization and recovery.
10. Calendar, review statuses and honest manual metrics.
11. PWA behavior and recorded verification.
12. Local setup, live-demo route and recorded runtime.

The assignment prescribes no page or slide count. The completed deck describes the implemented features, explicitly records that PaaS and IaaS are not used, and ends with local demonstration instructions.
