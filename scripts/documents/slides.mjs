export function slides(identity) {
  return [
    {
      title: "PostPlan",
      kind: "cover",
      subtitle: "Social media content planning\nfor small businesses",
      body: [
        identity.name + " · " + identity.studentId,
        identity.university,
        identity.course,
      ],
      notes:
        "Introduce the problem and identify this as a local SaaS demonstration. It retains React/Vite and Express. No deployment is claimed.",
    },
    {
      title: "A small shop needs a clear weekly plan",
      kind: "bullets",
      body: [
        "Ideas and drafts are scattered across notes and messages.",
        "Teams need one version and a clear approval decision.",
        "PostPlan brings brands, drafts and a calendar together.",
      ],
      notes:
        "Use a café as the example. The challenge is organizing and reviewing content, rather than automatically operating the café’s social accounts.",
    },
    {
      title: "One product, separate workspaces",
      kind: "table",
      header: ["Role", "Responsibility"],
      rows: [
        ["Administrator", "Review workspace applications"],
        ["Owner", "Brands, billing, team and approvals"],
        ["Editor", "Draft and submit content for review"],
        ["Viewer", "Read the shared plan"],
      ],
      notes:
        "A workspace is the tenant boundary. A brand belongs to a workspace. Members collaborate but do not inherit owner billing permissions. Show a second tenant to demonstrate separation.",
    },
    {
      title: "From an idea to reviewed content",
      kind: "workflow",
      body: ["Write or generate", "Review and approve", "Copy and record"],
      notes:
        "Select a brand and Monday week. Seven local template drafts are saved atomically. Editors submit for review; owners approve. Copy to a social account manually. Scheduled and Published are internal tracking statuses.",
    },
    {
      title: "The local system has clear boundaries",
      kind: "architecture",
      body: [],
      notes:
        "The browser runs React. Vite is the development/build tool. The frontend gateway privately forwards /api to Express, running on Node.js. PostgreSQL persists records; image access goes through tenant checks. Docker is an optional local configuration.",
    },
    {
      title: "Workspace identifiers connect the records",
      kind: "database",
      body: [],
      notes:
        "Explain primary and foreign keys. One workspace has brands, members and a subscription. Posts reference their brand and workspace together. An attached image must belong to the same workspace. The report contains the complete 19-table dictionary.",
    },
    {
      title: "CRUD on one brand record",
      kind: "table",
      header: ["Operation", "API example"],
      rows: [
        ["Create", "POST /api/businesses"],
        ["Read", "GET /api/businesses"],
        ["Update", "PUT /api/businesses/:id"],
        ["Delete", "DELETE /api/businesses/:id"],
      ],
      notes:
        "Create Corner Bakery, read it, edit its audience using the same ID, then delete the temporary record. The API enforces ownership and role on every request, even if someone bypasses a hidden button.",
    },
    {
      title: "Plans control usage; checkout is simulated",
      kind: "table",
      header: ["Plan", "ILS / 30 days", "Posts / month", "Brands / people"],
      rows: [
        ["Free", "0", "10", "1 / 1"],
        ["Pro", "99", "100", "5 / 5"],
        ["Studio", "199", "500", "20 / 20"],
      ],
      notes:
        "Usage counts new posts per UTC calendar month. Deleting a post does not refund quota. One Pro trial lasts 14 days. Successful simulated payment creates one SIM invoice, even on replay. There is no real charge or automatic billing.",
    },
    {
      title: "Security is enforced in the API",
      kind: "bullets",
      body: [
        "Hashed passwords and revocable database sessions.",
        "CSRF and Origin checks for write requests.",
        "Workspace-scoped queries and composite foreign keys.",
        "Private, validated images and server-only credentials.",
      ],
      notes:
        "Distinguish authentication from authorization. Cookies are HttpOnly and SameSite; local HTTP intentionally omits Secure. The application binds to loopback for local evaluation. The local demo passwords are deliberately public.",
    },
    {
      title: "The dashboard reads real workspace records",
      kind: "screenshot",
      image: "Overview_Slide.png",
      body: ["Fictional brands and metrics; persistent PostgreSQL records."],
      notes:
        "Point to posts created, review count and monthly allowance. These numbers come from workspace records. Performance figures are entered manually, not pulled from Instagram or another platform.",
    },
    {
      title: "Installation and updates were checked",
      kind: "bullets",
      body: [
        "Installable PWA with a public offline fallback.",
        "New builds update the worker; open drafts are preserved.",
        "51 API checks and 13 browser checks passed.",
        "Arabic navigation tested at a 390px viewport.",
      ],
      notes:
        "Show the manifest or install control if available. The service worker caches no private pages or API data. A new worker offers Update now. Docker runtime was not tested because Docker was unavailable; do not claim otherwise.",
    },
    {
      title: "SaaS, PaaS and IaaS in this project",
      kind: "table",
      header: ["Service model", "PostPlan connection"],
      rows: [
        ["SaaS", "Shared product, isolated workspaces and plans"],
        ["PaaS", "Not used; local Node.js processes"],
        ["IaaS", "Not used; runs on the local computer"],
      ],
      notes:
        "The implementation uses local Node.js processes and PostgreSQL. No PaaS or IaaS service is used. Workspaces, roles, subscriptions and server-side data isolation demonstrate the SaaS application design. Docker Compose configuration is supplied, with its runtime explicitly marked untested.",
    },
    {
      title: "Run locally and demonstrate the workflow",
      kind: "closing",
      body: ["npm ci", "npm run dev", "http://localhost:3000"],
      notes:
        "Teacher_Access.pdf lists the accounts; the shared initial password is PostPlanLocal2026!. Show owner, editor, viewer and administrator. This submission runs locally. Show the manual content workflow and simulated subscription receipt.",
    },
  ];
}
