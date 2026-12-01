import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createApp } from "../backend/src/app";
import { pool, query } from "../backend/src/db";
import { migrate } from "../backend/src/migrate";
import { ensureDemoAccount as seedDemo } from "../backend/src/seed";
import { digest, hashPassword } from "../backend/src/auth";
const origin = "http://localhost:3000",
  token = process.env.INTERNAL_API_TOKEN!;
let base = "",
  server: ReturnType<ReturnType<typeof createApp>["listen"]>,
  legacyId = "",
  legacyHash = "";
class Client {
  cookie = "";
  csrf = "";
  user: any;
  async call(
    path: string,
    method = "GET",
    body?: any,
    expected = 200,
    headers: Record<string, string> = {},
  ) {
    const r = await fetch(base + "/api" + path, {
      method,
      headers: {
        "x-postplan-service": token,
        "x-postplan-original-host": "localhost:3000",
        ...(method === "GET"
          ? {}
          : { Origin: origin, "X-CSRF-Token": this.csrf }),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        ...(body !== undefined
          ? {
              "Content-Type": Buffer.isBuffer(body)
                ? "image/png"
                : "application/json",
            }
          : {}),
        ...headers,
      },
      ...(body !== undefined
        ? { body: Buffer.isBuffer(body) ? body : JSON.stringify(body) }
        : {}),
    });
    const set = r.headers
      .getSetCookie()
      .find((x) => x.startsWith("postplan_session="));
    if (set) this.cookie = set.split(";")[0];
    const data = await (r.headers.get("content-type")?.includes("json")
      ? r.json()
      : r.text());
    if (data?.csrfToken) this.csrf = data.csrfToken;
    assert.equal(
      r.status,
      expected,
      `${method} ${path}: ${JSON.stringify(data)}`,
    );
    return data;
  }
  async init() {
    await this.call("/auth/session");
    return this;
  }
  async login(email: string) {
    await this.init();
    await this.call("/auth/login", "POST", {
      email,
      password: "PostPlanLocal2026!",
    });
    this.user = (await this.call("/auth/me")).user;
    return this;
  }
  async register(
    name = "Test Owner",
    email = "test-" + randomUUID() + "@example.test",
    extra: any = {},
  ) {
    await this.init();
    const r = await this.call(
      "/auth/register",
      "POST",
      {
        name,
        email,
        password: "A local password 2026!",
        workspaceName: name,
        ...extra,
      },
      201,
    );
    this.user = (await this.call("/auth/me")).user;
    return r;
  }
}
const owner = new Client(),
  editor = new Client(),
  viewer = new Client(),
  second = new Client(),
  free = new Client(),
  admin = new Client(),
  pending = new Client(),
  suspended = new Client();
let brand: any,
  post: any,
  checkout: any,
  media: any,
  invite: any,
  registered: any,
  recoveryClient: Client;
const postBody = (businessId: string, extra: any = {}) => ({
  businessId,
  weekStart: "2026-11-23",
  dayOfWeek: 0,
  title: "A careful test post",
  caption: "Made for our local audience.",
  status: "draft",
  ...extra,
});
before(async () => {
  await query(await fs.readFile("backend/db/schema.sql", "utf8"));
  legacyHash = await hashPassword("Legacy stays intact 2026!");
  legacyId = (
    await query(
      "INSERT INTO users(name,email,password_hash) VALUES('Legacy Owner','legacy@example.test',$1) RETURNING id",
      [legacyHash],
    )
  ).rows[0].id;
  await migrate();
  await seedDemo();
  server = createApp({ authRateLimitMax: 10000 }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = "http://127.0.0.1:" + (server.address() as any).port;
  await Promise.all([
    owner.login("owner@postplan.test"),
    editor.login("editor@postplan.test"),
    viewer.login("viewer@postplan.test"),
    second.login("second@postplan.test"),
    free.login("free@postplan.test"),
    admin.login("admin@postplan.test"),
    pending.login("pending@postplan.test"),
    suspended.login("suspended@postplan.test"),
  ]);
  brand = (await owner.call("/businesses"))[0];
});
after(async () => {
  const schema = (
    await query(
      "SELECT table_name,column_name,data_type,is_nullable FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position",
    )
  ).rows;
  await fs.mkdir("test-results", { recursive: true });
  await fs.writeFile(
    "test-results/schema.json",
    JSON.stringify(schema, null, 2),
  );
  await new Promise<void>((r) => server.close(() => r()));
  await pool.end();
});
test("legacy upgrade preserves user IDs, password hashes and creates an approved tenant", async () => {
  const r = (
    await query(
      "SELECT u.*,w.status FROM users u JOIN workspaces w ON w.id=u.workspace_id WHERE u.id=$1",
      [legacyId],
    )
  ).rows[0];
  assert.equal(r.password_hash, legacyHash);
  assert.equal(r.role, "owner");
  assert.equal(r.status, "approved");
});
test("migration reruns preserve records and the ledger", async () => {
  const before = (await query("SELECT count(*) FROM users")).rows[0].count;
  await migrate();
  assert.equal(
    (await query("SELECT count(*) FROM users")).rows[0].count,
    before,
  );
  assert.equal(
    (await query("SELECT count(*) FROM schema_migrations")).rows[0].count,
    2,
  );
});
test("seed reruns preserve modified user data and password hashes", async () => {
  await query("UPDATE users SET name='Local Teacher Owner' WHERE id=$1", [
    legacyId,
  ]);
  await seedDemo();
  assert.equal(
    (await query("SELECT name FROM users WHERE id=$1", [legacyId])).rows[0]
      .name,
    "Local Teacher Owner",
  );
});
test("health checks real database availability", async () => {
  const r = await fetch(base + "/api/health");
  assert.equal(r.status, 200);
  assert.equal((await r.json()).database, "PostgreSQL");
});
test("private gateway rejects an absent service credential", async () => {
  assert.equal((await fetch(base + "/api/businesses")).status, 401);
});
test("anonymous sessions cannot read a workspace", async () => {
  await (await new Client().init()).call("/businesses", "GET", undefined, 401);
});
test("session cookies are HttpOnly and SameSite and database tokens are hashed", async () => {
  const r = await fetch(base + "/api/auth/session", {
    headers: { "x-postplan-service": token },
  });
  assert.match(r.headers.get("set-cookie")!, /HttpOnly/);
  assert.match(r.headers.get("set-cookie")!, /SameSite=Lax/);
  assert.equal(
    (
      await query("SELECT count(*) FROM sessions WHERE token_hash=$1", [
        owner.cookie.split("=")[1],
      ])
    ).rows[0].count,
    0,
  );
});
test("writes reject a missing CSRF token", async () => {
  await owner.call("/posts", "POST", postBody(brand.id), 403, {
    "X-CSRF-Token": "",
  });
});
test("writes reject a foreign origin", async () => {
  await owner.call("/posts", "POST", postBody(brand.id), 403, {
    Origin: "https://unrelated.example",
  });
});
test("registration makes an owner with a pending Free workspace and a one-time recovery key", async () => {
  recoveryClient = new Client();
  registered = await recoveryClient.register();
  assert.equal(recoveryClient.user.role, "owner");
  assert.equal(recoveryClient.user.plan, "free");
  assert.equal(recoveryClient.user.workspaceStatus, "pending");
  assert.match(registered.recoveryKey, /^[a-f0-9]{64}$/);
});
test("registration rejects role escalation fields", async () => {
  const c = await new Client().init();
  await c.call(
    "/auth/register",
    "POST",
    {
      name: "No Admin",
      email: "evil@example.test",
      password: "Valid long password!",
      role: "admin",
    },
    400,
  );
});
test("concurrent duplicate email registrations return a conflict rather than an internal error", async () => {
  const a = await new Client().init(),
    b = await new Client().init();
  const email = "duplicate@example.test";
  const body = { name: "Duplicate", email, password: "Valid long password!" };
  const call = (c: Client) =>
    fetch(base + "/api/auth/register", {
      method: "POST",
      headers: {
        "x-postplan-service": token,
        "x-postplan-original-host": "localhost:3000",
        Origin: origin,
        "X-CSRF-Token": c.csrf,
        Cookie: c.cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const statuses = (await Promise.all([call(a), call(b)]))
    .map((r) => r.status)
    .sort();
  assert.deepEqual(statuses, [201, 409]);
});
test("owner creates a brand and reads the persisted values", async () => {
  brand = await owner.call(
    "/businesses",
    "POST",
    {
      name: "Test Brand",
      type: "other",
      audience: "Local families",
      platform: "Instagram",
      description: "A real API CRUD example",
      color: "#5451d6",
      image: "/images/plants.webp",
    },
    201,
  );
  assert.equal(
    (await owner.call("/businesses")).find((b: any) => b.id === brand.id).name,
    "Test Brand",
  );
});
test("brand update changes the same record ID", async () => {
  const updated = await owner.call("/businesses/" + brand.id, "PUT", {
    name: "Test Brand Updated",
    type: "other",
    audience: "Local families",
    platform: "Facebook",
  });
  assert.equal(updated.id, brand.id);
  assert.equal(updated.name, "Test Brand Updated");
});
test("a second tenant cannot update or delete the brand", async () => {
  await second.call(
    "/businesses/" + brand.id,
    "PUT",
    {
      name: "Wrong tenant",
      type: "other",
      audience: "People",
      platform: "Instagram",
    },
    404,
  );
  await second.call("/businesses/" + brand.id, "DELETE", undefined, 404);
});
test("editors and viewers cannot create brands", async () => {
  for (const c of [editor, viewer])
    await c.call(
      "/businesses",
      "POST",
      {
        name: "Forbidden",
        type: "other",
        audience: "People",
        platform: "Instagram",
      },
      403,
    );
});
test("Free plan blocks a second brand", async () => {
  await free.call(
    "/businesses",
    "POST",
    { name: "Extra", type: "other", audience: "People", platform: "Instagram" },
    403,
  );
});
test("owner creates and updates a post through CRUD", async () => {
  post = await owner.call("/posts", "POST", postBody(brand.id), 201);
  const updated = await owner.call("/posts/" + post.id, "PATCH", {
    title: "Updated post",
  });
  assert.equal(updated.id, post.id);
  assert.equal(updated.title, "Updated post");
});
test("post reads and writes are tenant scoped", async () => {
  await second.call("/posts/" + post.id, "GET", undefined, 404);
  await second.call("/posts/" + post.id, "PATCH", { title: "No access" }, 404);
  await second.call("/posts/" + post.id, "DELETE", undefined, 404);
  await second.call("/posts", "POST", postBody(brand.id), 404);
  assert.ok(!(await second.call("/posts")).some((p: any) => p.id === post.id));
});
test("viewer mutation fails even with a valid session and CSRF token", async () => {
  await viewer.call("/posts", "POST", postBody(brand.id), 403);
  await viewer.call("/posts/" + post.id, "PATCH", { title: "Forbidden" }, 403);
});
test("impossible dates and non-Monday weeks are rejected", async () => {
  for (const weekStart of ["2026-02-30", "2026-11-24", "1999-12-27"])
    await owner.call("/posts", "POST", postBody(brand.id, { weekStart }), 400);
});
test("editor submits review; owner approves; editor changes return it to Draft", async () => {
  await editor.call("/posts/" + post.id, "PATCH", { status: "in_review" });
  await owner.call("/posts/" + post.id, "PATCH", { status: "approved" });
  const p = await editor.call("/posts/" + post.id, "PATCH", {
    caption: "Revised by editor",
  });
  assert.equal(p.status, "draft");
});
test("editor cannot approve or edit published posts", async () => {
  await editor.call("/posts/" + post.id, "PATCH", { status: "approved" }, 403);
  await owner.call("/posts/" + post.id, "PATCH", { status: "published" });
  await editor.call(
    "/posts/" + post.id,
    "PATCH",
    { caption: "Forbidden" },
    403,
  );
  await editor.call("/posts/" + post.id, "DELETE", undefined, 403);
});
test("pending workspaces may draft but cannot approve or publish", async () => {
  const b = await pending.call(
    "/businesses",
    "POST",
    {
      name: "Pending brand",
      type: "other",
      audience: "People",
      platform: "Instagram",
    },
    201,
  );
  const p = await pending.call("/posts", "POST", postBody(b.id), 201);
  await pending.call("/posts/" + p.id, "PATCH", { status: "scheduled" }, 403);
});
test("suspended workspaces are readable but cannot mutate", async () => {
  await suspended.call("/businesses");
  await suspended.call(
    "/businesses",
    "POST",
    {
      name: "Forbidden",
      type: "other",
      audience: "People",
      platform: "Instagram",
    },
    403,
  );
});
test("seven-day local generation saves seven editable drafts atomically", async () => {
  const r = await owner.call(
    "/plans/generate",
    "POST",
    { businessId: brand.id, weekStart: "2026-11-23", language: "ar" },
    201,
  );
  assert.equal(r.posts.length, 7);
  assert.deepEqual(
    r.posts.map((p: any) => p.dayOfWeek).sort(),
    [0, 1, 2, 3, 4, 5, 6],
  );
  assert.ok(
    r.posts.every((p: any) => p.status === "draft" && p.language === "ar"),
  );
});
test("Free quota rejects the entire seven-day plan when only three posts remain", async () => {
  const fb = (await free.call("/businesses"))[0];
  const before = (await free.call("/dashboard")).usage.used;
  await free.call("/plans/generate", "POST", { businessId: fb.id }, 403);
  assert.equal((await free.call("/dashboard")).usage.used, before);
});
test("concurrent requests cannot exceed the monthly quota", async () => {
  const fb = (await free.call("/businesses"))[0];
  const jobs = Array.from({ length: 8 }, () =>
    fetch(base + "/api/posts", {
      method: "POST",
      headers: {
        "x-postplan-service": token,
        "x-postplan-original-host": "localhost:3000",
        Origin: origin,
        "X-CSRF-Token": free.csrf,
        Cookie: free.cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(postBody(fb.id)),
    }),
  );
  const responses = await Promise.all(jobs);
  assert.equal(responses.filter((r) => r.status === 201).length, 3);
  assert.equal(responses.filter((r) => r.status === 403).length, 5);
  assert.equal((await free.call("/dashboard")).usage.used, 10);
});
test("deleting a post never refunds its monthly usage", async () => {
  const p = (await free.call("/posts"))[0];
  await free.call("/posts/" + p.id, "DELETE", undefined, 204);
  assert.equal((await free.call("/dashboard")).usage.used, 10);
});
test("the old direct plan-changing endpoint is disabled", async () => {
  await owner.call("/auth/plan", "PATCH", { plan: "studio" }, 409);
});
test("billing denies non-owners and cross-workspace checkouts", async () => {
  await editor.call("/billing", "GET", undefined, 403);
  await viewer.call("/billing/checkouts", "POST", { plan: "pro" }, 403);
  checkout = await owner.call(
    "/billing/checkouts",
    "POST",
    { plan: "studio" },
    201,
  );
  await second.call(
    "/billing/checkouts/" + checkout.id + "/complete",
    "POST",
    { result: "success" },
    404,
  );
});
test("declining payment keeps the current plan and creates no invoice", async () => {
  const c = await owner.call(
    "/billing/checkouts",
    "POST",
    { plan: "studio" },
    201,
  );
  await owner.call("/billing/checkouts/" + c.id + "/complete", "POST", {
    result: "decline",
  });
  assert.equal((await owner.call("/billing")).subscription.id, "pro");
});
test("successful payment applies server prices and creates exactly one invoice even on replay", async () => {
  const a = await owner.call(
      "/billing/checkouts/" + checkout.id + "/complete",
      "POST",
      { result: "success" },
    ),
    b = await owner.call(
      "/billing/checkouts/" + checkout.id + "/complete",
      "POST",
      { result: "success" },
    );
  assert.equal(a.invoice.id, b.invoice.id);
  assert.equal(a.invoice.amount, 19900);
  assert.equal(
    (
      await query("SELECT count(*) FROM invoices WHERE checkout_id=$1", [
        checkout.id,
      ])
    ).rows[0].count,
    1,
  );
  await second.call("/billing/invoices/" + a.invoice.id, "GET", undefined, 404);
});
test("checkout rejects client-supplied prices", async () => {
  await owner.call(
    "/billing/checkouts",
    "POST",
    { plan: "pro", amount: 1 },
    400,
  );
});
test("cancellation retains paid access until expiry; downgrade preserves posts", async () => {
  await owner.call("/billing/cancel", "POST");
  assert.equal((await owner.call("/billing")).subscription.id, "studio");
  const count = (await owner.call("/posts")).length;
  await owner.call("/billing/downgrade", "POST");
  assert.equal((await owner.call("/billing")).subscription.id, "free");
  assert.equal((await owner.call("/posts")).length, count);
  await owner.call("/billing/trial", "POST");
  assert.equal((await owner.call("/billing")).subscription.id, "pro");
  await owner.call("/billing/trial", "POST", undefined, 409);
});
test("expired subscriptions resolve to Free without a background scheduler", async () => {
  await query(
    "UPDATE subscriptions SET period_end=now()-interval '1 minute' WHERE workspace_id=$1",
    [second.user.workspaceId],
  );
  assert.equal((await second.call("/auth/me")).user.plan, "free");
  assert.equal((await second.call("/dashboard")).subscription.id, "free");
  await query(
    "UPDATE subscriptions SET period_end=now()+interval '30 days' WHERE workspace_id=$1",
    [second.user.workspaceId],
  );
});
test("manual metrics require a published post and calculate analytics from stored values", async () => {
  await owner.call("/posts/" + post.id + "/metrics", "PUT", {
    likes: 12,
    comments: 3,
    reach: 100,
  });
  const a = await owner.call("/analytics");
  assert.ok(a.totals.likes >= 12);
  await editor.call(
    "/posts/" + post.id + "/metrics",
    "PUT",
    { likes: 1, comments: 1, reach: 1 },
    403,
  );
  await owner.call(
    "/posts/" + post.id + "/metrics",
    "PUT",
    { likes: -1, comments: 0, reach: 0 },
    400,
  );
});
test("workspace invitations assign an editor and are single use", async () => {
  invite = await owner.call(
    "/workspace/invites",
    "POST",
    { email: "invited@example.test", role: "editor" },
    201,
  );
  const c = await new Client().init();
  await c.call(
    "/auth/register",
    "POST",
    {
      name: "Invited Editor",
      email: "invited@example.test",
      password: "Valid invited password!",
      inviteToken: invite.token,
    },
    201,
  );
  const u = (await c.call("/auth/me")).user;
  assert.equal(u.role, "editor");
  assert.equal(u.workspaceId, owner.user.workspaceId);
  await (
    await new Client().init()
  ).call(
    "/auth/register",
    "POST",
    {
      name: "Replay",
      email: "invited@example.test",
      password: "Valid invited password!",
      inviteToken: invite.token,
    },
    400,
  );
});
test("team deactivation revokes that member’s existing sessions", async () => {
  const team = await owner.call("/workspace/team");
  const id = team.members.find(
    (m: any) => m.email === "invited@example.test",
  ).id;
  await owner.call("/workspace/members/" + id, "DELETE", undefined, 204);
  assert.equal(
    (await query("SELECT count(*) FROM sessions WHERE user_id=$1", [id]))
      .rows[0].count,
    0,
  );
});
test("only platform administrators can review workspaces", async () => {
  await owner.call("/admin", "GET", undefined, 403);
  await owner.call(
    "/admin/workspaces/" + pending.user.workspaceId + "/review",
    "POST",
    { status: "approved" },
    403,
  );
  await admin.call(
    "/admin/workspaces/" + pending.user.workspaceId + "/review",
    "POST",
    { status: "approved", note: "Classroom review complete" },
  );
  assert.equal(
    (await pending.call("/auth/me")).user.workspaceStatus,
    "approved",
  );
});
test("template CRUD is tenant scoped and shared templates cannot be edited", async () => {
  const temp = await owner.call(
    "/templates",
    "POST",
    {
      name: "Custom test",
      category: "Community",
      title: "Hello {brand}",
      caption: "For {audience}",
      platform: "Instagram",
    },
    201,
  );
  await second.call(
    "/templates/" + temp.id,
    "PUT",
    {
      name: "Forbidden",
      category: "Test",
      title: "Test",
      caption: "Test",
      platform: "Instagram",
    },
    404,
  );
  const shared = (await owner.call("/templates")).find((t: any) => t.shared);
  await owner.call("/templates/" + shared.id, "DELETE", undefined, 404);
  await owner.call("/templates/" + temp.id, "DELETE", undefined, 204);
});
test("valid images are re-encoded and private to the tenant", async () => {
  const png = await sharp({
    create: { width: 20, height: 20, channels: 3, background: "#5451d6" },
  })
    .png()
    .toBuffer();
  media = await owner.call("/media", "POST", png, 201, {
    "X-File-Name": "sample.png",
  });
  assert.equal(media.width, 20);
  const r = await fetch(base + "/api/media/" + media.id, {
    headers: { "x-postplan-service": token, Cookie: owner.cookie },
  });
  assert.equal(r.headers.get("content-type"), "image/webp");
  assert.equal(r.headers.get("cache-control"), "no-store");
  await second.call("/media/" + media.id, "GET", undefined, 404);
});
test("fake images and viewer uploads are rejected", async () => {
  await owner.call("/media", "POST", Buffer.from("<script>fake</script>"), 400);
  await viewer.call("/media", "POST", Buffer.from("fake"), 403);
});
test("referenced images cannot be deleted until detached", async () => {
  await owner.call("/posts/" + post.id, "PATCH", { mediaId: media.id });
  await owner.call("/media/" + media.id, "DELETE", undefined, 409);
  await owner.call("/posts/" + post.id, "PATCH", { mediaId: null });
  await owner.call("/media/" + media.id, "DELETE", undefined, 204);
});
test("CSV export escapes formula-leading cells and is scoped", async () => {
  await owner.call("/posts/" + post.id, "PATCH", { title: "=SUM(1,2)" });
  const csv = await owner.call("/exports/posts");
  assert.ok(csv.includes("'=SUM(1,2)"));
  assert.ok(!csv.includes("Bloom & Stem"));
});
test("notifications are recipient scoped", async () => {
  const n = (await owner.call("/notifications"))[0];
  await second.call(
    "/notifications/" + n.id + "/read",
    "PATCH",
    undefined,
    404,
  );
  await owner.call("/notifications/" + n.id + "/read", "PATCH");
});
test("removed messaging endpoint returns not found", async () => {
  await viewer.call(
    "/assistant",
    "POST",
    { message: "Test removed route" },
    404,
  );
});

test("recovery consumes the one-time key and revokes old sessions", async () => {
  const c = await new Client().init();
  await c.call("/auth/recover", "POST", {
    email: recoveryClient.user.email,
    key: registered.recoveryKey,
    password: "Changed local password 2026!",
  });
  await recoveryClient.call("/auth/me", "GET", undefined, 401);
  await c.call(
    "/auth/recover",
    "POST",
    {
      email: recoveryClient.user.email,
      key: registered.recoveryKey,
      password: "Changed local password 2026!",
    },
    401,
  );
});
test("logout invalidates the old cookie on the server", async () => {
  const c = await new Client().login("viewer@postplan.test");
  const cookie = c.cookie;
  await c.call("/auth/logout", "POST");
  c.cookie = cookie;
  await c.call("/auth/me", "GET", undefined, 401);
});
test("session revocation denies a second signed-in browser", async () => {
  const a = await new Client().login("viewer@postplan.test"),
    b = await new Client().login("viewer@postplan.test");
  await a.call("/auth/sessions/revoke-others", "POST");
  await b.call("/auth/me", "GET", undefined, 401);
});
test("post and brand deletion completes CRUD without restoring usage", async () => {
  const before = (await owner.call("/dashboard")).usage.used;
  await owner.call("/posts/" + post.id, "DELETE", undefined, 204);
  await owner.call("/posts/" + post.id, "GET", undefined, 404);
  await owner.call("/businesses/" + brand.id, "DELETE", undefined, 204);
  assert.equal((await owner.call("/dashboard")).usage.used, before);
});
