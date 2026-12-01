import { architectureSvg, databaseSvg } from "./diagrams.mjs";
export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const p = (s) => `<p>${s}</p>`,
  h = (title, body) => `<h2>${title}</h2>${p(body)}`,
  list = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
export const table = (head, rows) =>
  `<table><thead><tr>${head.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
export const page = (title, body, chapter = "PostPlan") => ({
  title,
  body,
  chapter,
});
export const accounts = [
  ["owner@postplan.test", "Owner", "Juniper Studio · Pro · three brands"],
  ["editor@postplan.test", "Editor", "Juniper Studio · drafts and review"],
  ["viewer@postplan.test", "Viewer", "Juniper Studio · read-only"],
  ["admin@postplan.test", "Administrator", "Platform workspace reviews"],
  ["free@postplan.test", "Owner", "Free plan and quota limit"],
  ["second@postplan.test", "Owner", "Separate workspace"],
  ["pending@postplan.test", "Owner", "Awaiting approval"],
  ["suspended@postplan.test", "Owner", "Suspended; read-only"],
];
export const plans = table(
  ["Plan", "Price / 30 days", "New posts / UTC month", "Brands", "People"],
  [
    ["Free", "ILS 0", "10", "1", "1"],
    ["Pro", "ILS 99", "100", "5", "5"],
    ["Studio", "ILS 199", "500", "20", "20"],
  ],
);
export function makeContent(schema, identity, shots) {
  const identityBlock = `<div class="identity"><strong>${esc(identity.name)}</strong><br>Student ID: ${esc(identity.studentId)}<br>${esc(identity.university)}<br>${esc(identity.course)}</div>`;
  const image = (name, caption, cls = "") =>
    shots[name]
      ? `<figure class="${cls}"><img src="data:image/png;base64,${shots[name]}" alt="${esc(caption)}"><figcaption>${caption}</figcaption></figure>`
      : "";
  const svg = (s) =>
    `<img class="diagram" src="data:image/svg+xml;base64,${Buffer.from(s).toString("base64")}" alt="System diagram">`;
  const architecture = [
    page(
      "System architecture",
      p(
        "The existing React/Vite interface and Express API are separate processes. Node.js runs server JavaScript; the browser runs the built React interface. PostgreSQL stores records, and a private local store holds uploaded images.",
      ) +
        svg(architectureSvg) +
        p(
          "The launcher binds services to loopback and generates a private gateway credential. Normal use needs no cloud account or API key.",
        ),
      "Architecture",
    ),
    page(
      "Following one request",
      h(
        "Sign in and read",
        "The browser first obtains an anonymous session and CSRF token. Sign-in verifies the password and rotates the cookie. Calendar requests pass through the frontend gateway to Express. The API resolves the current user and workspace before querying that workspace’s posts.",
      ) +
        h(
          "Save a draft",
          "The API verifies Origin, CSRF, active membership, role and workspace status. It validates the fields, locks the workspace, checks the effective subscription and monthly allowance, then inserts the post and usage event in one transaction. A failure rolls the transaction back.",
        ) +
        h(
          "Open an image",
          "An image request includes the session cookie. The API checks the workspace before reading the private file or local bucket object. API and uploaded-image responses are no-store.",
        ) +
        h(
          "Keep credentials on the server",
          "Only server processes receive the database URL, storage credentials or internal gateway token. The browser receives no such credentials. The frontend overwrites internal headers rather than trusting values supplied by a client.",
        ),
      "Architecture",
    ),
    page(
      "Local runtime and PWA",
      table(
        ["Runtime", "Processes", "Persistent state"],
        [
          [
            "npm run dev",
            "Vite + Express + PostgreSQL",
            "Project .data folder",
          ],
          [
            "build, then npm start",
            "Static gateway + compiled API + PostgreSQL",
            "Same .data folder",
          ],
          [
            "Optional Docker Compose",
            "frontend, backend, db and minio",
            "Separate Docker volumes",
          ],
        ],
      ) +
        h(
          "PWA updates",
          "A manifest, icons and standalone display support installation. Each build changes the service-worker version. The worker activates and removes only old PostPlan offline caches. An open page offers Update now so an unsaved draft is not discarded. Only the public offline page and icon are cached.",
        ) +
        h(
          "Hosting in this submission",
          "Development and evaluation use local Node.js processes and PostgreSQL. No PaaS or IaaS service is used. The supplied Docker Compose file defines a separate local configuration; its runtime was not tested.",
        ) +
        h(
          "Verification boundary",
          "The ordinary Node workflow and production build were tested. Docker configuration is included, but its runtime was not tested because Docker was unavailable.",
        ),
      "Architecture",
    ),
  ];
  const descriptions = {
    users:
      "Identity, password hash, active flag and current workspace. Email is unique. Current access comes from subscriptions, not the legacy plan field.",
    workspaces:
      "Tenant root. owner_id is unique; status records platform review. trial_used prevents repeating a trial.",
    sessions:
      "Hashed opaque credential, CSRF token and expiry. A nullable user supports the anonymous sign-in session.",
    recovery_keys:
      "One hashed, one-time recovery key per account. Consumption revokes sessions.",
    team_invites:
      "Hashed, expiring, single-use editor/viewer invitation bound to email and workspace.",
    businesses:
      "A tenant-owned brand. Name, audience and platform drive generation. Original user_id remains as provenance.",
    posts:
      "Caption and manual workflow state. Date is week_start plus day_of_week. Composite brand/image foreign keys include workspace_id.",
    media_assets:
      "Private image metadata and object key. Binary data lives on disk or in local MinIO.",
    templates:
      "Reusable captions. A null workspace_id means a shared read-only template.",
    usage_events:
      "Post-creation ledger. Deleting the post nulls post_id but leaves usage counted.",
    plans:
      "Server-owned prices in integer minor units, plus feature and resource limits.",
    subscriptions:
      "One row per workspace. Effective access falls back to Free after expiry.",
    checkouts:
      "Simulator request with server-derived price. Status is pending, paid or declined.",
    invoices:
      "One receipt per successful checkout, enforced by unique checkout_id. SIM prefix distinguishes simulator receipts.",
    notifications:
      "Recipient-scoped messages and read time; not an email queue.",
    activity:
      "Workspace action history with an actor; administrators can inspect platform activity.",
    rate_limits:
      "Expiring counters for authentication and mutation throttling.",
    local_setup:
      "Seed marker, preventing later starts from resetting existing passwords and edits.",
    schema_migrations:
      "Applied SQL filenames and checksums; detects edits to applied migrations.",
  };
  const groups = [
    [
      "Identity and membership",
      ["users", "workspaces", "sessions", "recovery_keys", "team_invites"],
    ],
    [
      "Brands and content",
      ["businesses", "posts", "media_assets", "templates", "usage_events"],
    ],
    [
      "Subscriptions and receipts",
      ["plans", "subscriptions", "checkouts", "invoices"],
    ],
    [
      "Operational records",
      [
        "notifications",
        "activity",
        "rate_limits",
        "local_setup",
        "schema_migrations",
      ],
    ],
  ];
  const database = [
    page(
      "Database design",
      p(
        "All workspaces share PostgreSQL. Workspace identifiers and server authorization isolate records. The diagram covers the main business relationships; the following dictionary covers every application and operational table.",
      ) +
        svg(databaseSvg) +
        h(
          "Integrity",
          "Primary keys identify records; foreign keys enforce references. Unique keys prevent duplicate emails and invoice replay. Checks constrain roles, statuses and nonnegative metrics. Migrations run transactionally under an advisory lock.",
        ),
      "Database",
    ),
    ...groups.map(([title, names]) =>
      page(
        title,
        names
          .map((name) => {
            const cols = schema.filter((c) => c.table_name === name);
            if (!cols.length) throw new Error("Missing schema " + name);
            return `<section class="entity"><h2>${name}</h2><p>${descriptions[name]}</p><div class="columns">${cols.map((c) => `<code>${esc(c.column_name)}</code> ${esc(c.data_type.replace("timestamp with time zone", "timestamptz"))}${c.is_nullable === "YES" ? "?" : ""}`).join(" · ")}</div></section>`;
          })
          .join("") +
          p(
            '<span class="note">? means nullable. Full constraints/indexes are in backend/db/schema.sql and backend/db/002_workspaces.sql.</span>',
          ),
        "Database",
      ),
    ),
  ];
  const problem =
    "A small shop may have good photos and offers but no clear plan for what to post. Notes spread across phones, drafts and messages. When more than one person helps, it becomes hard to know which version is ready and who approved it.";
  const proposal = [
    page(
      "PostPlan",
      `<div class="subtitle">Social media content planning for small businesses</div>${identityBlock}` +
        h("The problem", problem) +
        h(
          "The implemented product",
          "PostPlan brings business profiles, a weekly calendar and editable drafts into one shared workspace. Owners can manage brands, invite a colleague and review content before recording it as scheduled or published.",
        ) +
        p(
          "The submission runs locally. It demonstrates the product and SaaS design without requiring deployment or a paid service.",
        ),
      "Project proposal",
    ),
    page(
      "Scope and acceptance",
      h(
        "Users",
        "Owners organize brands, team and subscriptions. Editors prepare drafts and submit them for review. Viewers follow the plan without changing it. A platform administrator reviews workspace applications.",
      ) +
        h(
          "Included workflow",
          "Register → add a brand → generate or write content → review → approve → copy to a social account → manually record publishing and results. Plans limit posts, brands and members; a simulator demonstrates payment success, decline and invoices.",
        ) +
        h(
          "Acceptance checks",
          "The teacher starts the complete system locally, signs in as each role, completes CRUD and sees persistence after restart. Tests must reject foreign-workspace access, unauthorized mutations and attempts to exceed quotas.",
        ) +
        h(
          "Boundaries",
          "No social-network OAuth, automatic publishing, fetched analytics, real payment or cloud deployment is included. Weekly drafts use local templates filled with business details.",
        ),
      "Project proposal",
    ),
  ];
  const report = [
    page(
      "PostPlan",
      `<div class="subtitle">Final project report</div>${identityBlock}<div class="cover-mark">Plan a week.<br>Share the work.</div><p class="note">Local submission · source code, PostgreSQL application and editable presentation</p>`,
      "Final report",
    ),
    page(
      "Problem and product",
      p(problem) +
        h(
          "What the system does",
          "A single application serves multiple business workspaces. Each workspace has its own brands, team rules, content and subscription. The backend uses the session to identify the tenant; a form cannot choose another workspace ID to gain access.",
        ) +
        h(
          "Why a local submission",
          "Deployment is optional in the lab brief. The source ZIP uses local PostgreSQL and images, so the teacher can evaluate it without using a student’s personal accounts or provider key.",
        ) +
        h(
          "What changed in the existing code",
          "The React/Vite and Express stack was retained. User-owned records were migrated to shared workspaces. The application now includes explicit roles, revocable database sessions, approvals, team invitations, subscription simulation, private images, Arabic layout and a PWA.",
        ),
      "Product",
    ),
    page(
      "Requirements and roles",
      table(
        ["Lab requirement", "Implementation"],
        [
          [
            "Registration and login",
            "Owner registration, persisted sessions, logout and recovery",
          ],
          [
            "Roles and permissions",
            "Administrator, owner, editor and viewer; API enforced",
          ],
          ["CRUD", "Brands, posts and custom templates"],
          [
            "Dashboard",
            "Stored counts, monthly allowance, upcoming content and activity",
          ],
          [
            "Authorized data",
            "Server-derived workspace and composite foreign keys",
          ],
          ["Persistence", "PostgreSQL migrations and restart-safe local data"],
          [
            "Cloud deployment / online URL",
            "Optional in the brief; excluded by the local scope",
          ],
        ],
      ) +
        table(
          ["Role", "Permissions"],
          [
            ["Administrator", "Review applications and platform summaries"],
            [
              "Owner",
              "Manage workspace, brands, team, billing, content and approval",
            ],
            ["Editor", "Draft content and submit it for review"],
            ["Viewer", "Read workspace content"],
          ],
        ),
      "Requirements",
    ),
    page(
      "From idea to reviewed content",
      h(
        "One concrete CRUD example",
        "Create a brand called Corner Bakery. It receives an ID. Read it in Brands, update its audience and name using that same ID, then delete the temporary record. Every operation checks the role and workspace. Deleting a brand also removes its posts but does not refund monthly usage.",
      ) +
        h(
          "A seven-day plan",
          "Choose a brand and Monday week. Seven prepared patterns use the brand, audience, promotion and language. All seven drafts save together only if enough allowance remains. Editors can revise captions and submit them for review.",
        ) +
        h(
          "Status rules",
          "Draft → In review → Approved → Scheduled → Published is the intended sequence. Owners may set statuses directly. Editors cannot approve or publish; editing approved content returns it to Draft. Pending/rejected workspaces can prepare drafts. Suspended workspaces are read-only.",
        ) +
        h(
          "Manual publishing and results",
          "Users copy content to social accounts. Scheduled and Published are internal records. Pro/Studio owners enter published-post metrics manually. Engagement is likes + comments; the rate is engagement ÷ reach × 100, with a zero-reach guard.",
        ),
      "Workflow",
    ),
    ...architecture,
    ...database,
    page(
      "Subscriptions and consistency",
      plans +
        h(
          "Trial and local payment",
          "Each workspace can use one 14-day Pro trial. Checkout reads the server price and offers success or decline. Success creates one SIM invoice and activates a 30-day period. A replay returns the same invoice. Renewing the same plan extends its period; there is no automatic charge.",
        ) +
        h(
          "Quota and expiry",
          "A workspace row lock serializes creation and entitlement checks. Usage counts posts created in the UTC calendar month, even after deletion. Paid/trial expiry resolves to Free on the next request. Existing content remains after downgrade; lower limits apply to new creation.",
        ) +
        h(
          "Cancellation",
          "Cancel renewal retains access until the period ends. Switch to Free acts immediately without deleting records. No payment-provider transaction is created.",
        ),
      "SaaS billing",
    ),
    page(
      "Security decisions",
      h(
        "Sessions and recovery",
        "bcrypt hashes passwords. Opaque session credentials are hashed in PostgreSQL. Cookies use HttpOnly and SameSite=Lax, with eight-hour expiry and a five-session default limit. Logout/revocation removes sessions. CSRF tokens, exact Origin checks and throttling protect writes. Recovery uses a hashed, one-time key.",
      ) +
        h(
          "Tenant boundary",
          "SQL is parameterized and workspace scoped. Composite foreign keys prevent posts attaching another tenant’s brand/image. Administrators use separate review endpoints, rather than a bypass for reading private captions or images.",
        ) +
        h(
          "Files and cache",
          "Images are decoded, resized and re-encoded to WebP without original metadata. Uploaded images and API responses are no-store. Only a public offline page and icon enter the PWA cache.",
        ) +
        h(
          "Local limits",
          "Local HTTP intentionally omits the Secure cookie flag, and the launcher binds to loopback. Sessions, role checks and private media access are enforced by the local backend. Classroom accounts use the documented sample password.",
        ),
      "Security",
    ),
    page(
      "Verification",
      table(
        ["Check", "Observed result"],
        [
          ["Frontend and backend compilation", "Passed"],
          ["API/security/integrity tests", "51 passed; 0 failed"],
          ["Edge browser workflows", "13 passed; 0 failed"],
          [
            "Clean ZIP install and restart",
            "Passed; account, session and brand persisted",
          ],
          ["Arabic at a 390px viewport", "Passed"],
          [
            "PWA installation and offline cache",
            "Passed in a regular browser profile",
          ],
          ["New worker with an open draft", "Prompt appeared; draft retained"],
          [
            "Production dependency audit",
            "No advisories returned at check time",
          ],
          ["Docker runtime", "Not tested: Docker unavailable"],
        ],
      ) +
        h(
          "What was tested",
          "Disposable PostgreSQL tests cover migration preservation, ownership, CSRF, quota concurrency, atomic generation, invoice replay, expiry, invitations, recovery, revoked sessions and private media. Browser tests use the actual forms for CRUD, checkout, uploads, viewer restrictions, Arabic and PWA behavior.",
        ) +
        p(
          "Passing checks support the tested scenarios. They do not prove every possible defect or environment has been covered.",
        ),
      "Verification",
    ),
    page(
      "The working interface",
      image(
        "Overview.png",
        "Owner overview: workspace counts and monthly allowance.",
        "wide",
      ) +
        image(
          "Arabic_Mobile.png",
          "Arabic mobile content view and right-to-left navigation.",
          "mobile-shot",
        ),
      "Interface",
    ),
    page(
      "Local handoff",
      h(
        "Run locally",
        "Install Node.js 24 LTS. Extract the ZIP, run npm ci, then npm run dev. Open http://localhost:3000. The launcher generates database credentials, migrates and seeds once. Keep .data to preserve work. A compiled run uses npm run build and npm start.",
      ) +
        h(
          "Evaluation files",
          "Teacher_Access.pdf lists sample accounts. Live_Demonstration_Guide.pdf follows a repeatable path. Presentation.pptx is editable with speaker notes. A separate bilingual study guide explains the concepts.",
        ) +
        h(
          "Repository and deployment",
          "This is a local source ZIP. No new repository, collaborator invitation, online URL or deployment is claimed for PostPlan. The reusable GitHub Actions workflow is configuration, not evidence of a hosted run.",
        ) +
        h(
          "Implemented boundaries",
          "Publishing status and performance metrics are entered manually. Checkout is a local payment simulator and collects no money. The application runs locally; no social-network account or external payment processor is connected.",
        ),
      "Delivery",
    ),
    page(
      "References and evidence",
      list([
        "Cloud Computing – Lab Project.pdf: supplied course brief and optional deployment requirement.",
        '<a href="https://csrc.nist.gov/pubs/sp/800/145/final">NIST SP 800-145</a>: cloud characteristics and service models.',
        '<a href="https://nodejs.org/en/about">Node.js: About</a>: JavaScript runtime.',
        '<a href="https://www.postgresql.org/docs/18/ddl-constraints.html">PostgreSQL 18: Constraints</a>: relational integrity.',
        '<a href="https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps">MDN: Progressive web apps</a>: manifests and service workers.',
        "Implementation: package-lock.json, backend/db, backend/src, frontend/src, tests and scripts.",
        "Verification: deliverables/sources/Verification.json and Verification_Log.txt.",
        "Photo/font attribution: docs/ASSETS.md and frontend/public/images/credits.json.",
      ]) +
        h(
          "Included designs",
          "The complete standalone architecture and database sections are reproduced earlier in this report. The data dictionary was generated from the migrated test database.",
        ),
      "References",
    ),
  ];
  const teacher = [
    page(
      "Teacher access",
      p(
        "Install Node.js 24 LTS, extract the ZIP and open a terminal in the project root folder, alongside package.json. No hosted link, personal account or provider key is needed.",
      ) +
        `<pre>npm ci\nnpm run dev</pre>` +
        p(
          'Open <strong>http://localhost:3000</strong>. All initial passwords: <strong class="mono">PostPlanLocal2026!</strong>.',
        ) +
        table(["Account", "Role", "Scenario"], accounts) +
        p(
          "These are fictional local accounts. New accounts and password changes persist in .data on this computer. Another extracted copy creates a separate local database.",
        ),
      "Access",
    ),
    page(
      "Create an account and check roles",
      h(
        "Register yourself",
        "Create account gives the Owner role, a pending workspace and Free limits. Save the one-time recovery key. Sign out, then sign in as admin@postplan.test and approve the workspace under Platform. Return to the new owner account.",
      ) +
        h(
          "Compare roles",
          "Use separate browser profiles, or sign out between accounts. An owner invites a new editor/viewer by copying a Team invitation link. No email is sent. Existing sample emails cannot be reinvited.",
        ) +
        h(
          "Try billing and isolation",
          "Simulate decline and success on Subscription and inspect the SIM invoice. No card is needed. The second workspace shows different records. Pending/suspended accounts show workflow restrictions.",
        ) +
        h(
          "Startup problems",
          "Run commands in the root folder, not frontend/backend. If port 3000 is busy use npm run dev -- --port 3001. Do not delete .data to fix an account issue. If the computer blocks embedded PostgreSQL, use an existing local PostgreSQL as explained in README.",
        ) +
        h(
          "Alternative Docker path",
          "Compose is supplied with separate persistent volumes. Its runtime was not tested on the preparation computer.",
        ),
      "Access",
    ),
  ];
  const demo = [
    page(
      "Live demonstration route",
      table(
        ["Step", "Action", "Explain"],
        [
          [
            "Start",
            "npm ci; npm run dev",
            "Browser, Node processes and PostgreSQL",
          ],
          ["Owner", "owner@postplan.test", "Tenant and effective plan"],
          [
            "Brand CRUD",
            "Add, read, edit, delete a temporary brand",
            "Same ID; role and workspace checks",
          ],
          [
            "Content",
            "Generate seven drafts; edit a caption",
            "Atomic save and quota",
          ],
          ["Review", "Editor submits; owner approves", "API-enforced roles"],
          ["Media", "Upload a PNG and attach it", "Private image access"],
          [
            "Billing",
            "Decline, then success; open invoice",
            "Simulator and idempotency",
          ],
          ["Viewer", "viewer@postplan.test", "Read-only access"],
          ["Platform", "admin@postplan.test", "Review an application"],
          [
            "PWA",
            "Install or inspect; reload offline",
            "Public fallback; no private cache",
          ],
        ],
      ) +
        p(
          'Sample password: <strong class="mono">PostPlanLocal2026!</strong>. Allow about 8–12 minutes. Pause on one CRUD example and one rejected action so the explanation stays concrete.',
        ),
      "Demonstration",
    ),
    page(
      "Questions to be ready for",
      h(
        "Why SaaS?",
        "One product serves several businesses, with isolated records, team permissions and plans. The submitted runtime is local, so do not claim completed elastic cloud infrastructure.",
      ) +
        h(
          "Where is the backend?",
          "Express handles sessions, rules, validation, billing and SQL. React presents the interface. Vite develops/builds it. Node.js runs JavaScript on the server; it is not a second frontend framework.",
        ) +
        h(
          "What if requests arrive together?",
          "Creation locks the workspace before checking allowance. Another transaction waits and then sees the updated usage. Both requests cannot spend the same remaining quota.",
        ) +
        h(
          "How are weekly drafts created?",
          "The generator fills seven reusable patterns with the brand, audience, promotion and language. It saves seven editable drafts together. The user reviews the wording and facts before using them.",
        ) +
        h(
          "What does the demonstration record?",
          "The application records content, manual publishing statuses, manually entered metrics and simulated subscription receipts. These are the workflows demonstrated by the supplied local accounts.",
        ),
      "Demonstration",
    ),
  ];
  return { proposal, architecture, database, report, teacher, demo };
}
