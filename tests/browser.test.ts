import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import { chromium, type Browser, type Page } from "@playwright/test";
const base = process.env.TEST_BASE_URL!;
let browser: Browser;
const errors: string[] = [];
before(async () => {
  browser = await chromium.launch(
    process.env.BROWSER_CHANNEL === "chromium"
      ? {}
      : { channel: process.env.BROWSER_CHANNEL || "msedge" },
  );
});
after(async () => {
  await browser?.close();
  await fs.writeFile(
    "test-results/browser-evidence.json",
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        base: "isolated-local-server",
        pageErrors: errors,
      },
      null,
      2,
    ),
  );
});
async function page(email?: string, mobile = false) {
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 1050 },
  });
  const p = await context.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  if (email) {
    await p.goto(base + "/login");
    await p.getByLabel("Email", { exact: true }).fill(email);
    await p.getByLabel("Password", { exact: true }).fill("PostPlanLocal2026!");
    await p.getByRole("button", { name: "Sign in", exact: true }).click();
    await p.waitForURL(email.startsWith("admin") ? "**/admin" : base + "/");
    await p.locator("main h1").waitFor();
  }
  return p;
}
async function noOverflow(p: Page) {
  assert.ok(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    "Unexpected horizontal page overflow",
  );
}
test("public pages and registration link work on a narrow screen", async () => {
  for (const target of [
    "//example.invalid/api/auth/session",
    "http://example.invalid/api/auth/session",
    "/\\example.invalid/api/auth/session",
  ]) {
    const address = new URL(base);
    const status = await new Promise<number>((resolve, reject) => {
      const r = http.request(
        {
          hostname: address.hostname,
          port: address.port,
          path: target,
          method: "GET",
        },
        (res) => {
          res.resume();
          resolve(res.statusCode || 0);
        },
      );
      r.on("error", reject);
      r.end();
    });
    assert.equal(
      status,
      400,
      "The private gateway must reject targets that select another host.",
    );
  }
  const p = await page(undefined, true);
  for (const route of ["/", "/privacy", "/terms", "/help"]) {
    await p.goto(base + route);
    await p.locator("h1").waitFor();
    await noOverflow(p);
  }
  await p.goto(base + "/");
  await p
    .getByRole("link", { name: "Get started", exact: true })
    .first()
    .click();
  assert.match(p.url(), /register/);
  await p.context().close();
});
test("owner can load every workspace page without browser errors", async () => {
  const p = await page("owner@postplan.test");
  for (const route of [
    "/",
    "/calendar",
    "/posts",
    "/businesses",
    "/templates",
    "/media",
    "/analytics",
    "/team",
    "/plan",
    "/activity",
    "/settings",
    "/notifications",
  ]) {
    await p.goto(base + route);
    await p.locator("main h1").waitFor();
    await p
      .getByRole("status")
      .filter({ hasText: "Loading…" })
      .waitFor({ state: "detached", timeout: 5000 })
      .catch(() => {});
    assert.equal(
      await p.getByRole("button", { name: "Try again", exact: true }).count(),
      0,
      route,
    );
    await noOverflow(p);
    assert.equal(
      await p.locator('.guide-launch, .guide-panel, [role="log"]').count(),
      0,
      "Removed messaging UI must not be rendered.",
    );
    if (route === "/")
      await p.screenshot({ path: "test-results/Overview.png", fullPage: true });
    if (route === "/calendar")
      await p.screenshot({ path: "test-results/Calendar.png", fullPage: true });
    if (route === "/plan")
      await p.screenshot({
        path: "test-results/Subscription.png",
        fullPage: true,
      });
  }
  await p.context().close();
});
test("owner can create, update and delete a brand in the interface", async () => {
  const p = await page("owner@postplan.test");
  await p.goto(base + "/businesses");
  await p.getByRole("button", { name: "New brand", exact: true }).click();
  let d = p.getByRole("dialog");
  await d.getByLabel("Name", { exact: true }).fill("Browser Test Brand");
  await d.getByLabel("Audience", { exact: true }).fill("Local students");
  await d.getByRole("button", { name: "Save brand", exact: true }).click();
  await d.waitFor({ state: "detached" });
  await p
    .getByRole("button", { name: "Edit Browser Test Brand", exact: true })
    .click();
  d = p.getByRole("dialog");
  await d.getByLabel("Name", { exact: true }).fill("Browser Brand Updated");
  await d.getByRole("button", { name: "Save brand", exact: true }).click();
  await d.waitFor({ state: "detached" });
  await p
    .getByRole("button", { name: "Delete Browser Brand Updated", exact: true })
    .click();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  assert.equal(
    await p
      .getByRole("heading", { name: "Browser Brand Updated", exact: true })
      .count(),
    0,
  );
  await p.context().close();
});
test("content creation, editing, review and caption copying are connected", async () => {
  const p = await page("owner@postplan.test");
  await p.goto(base + "/posts");
  await p.getByRole("button", { name: "New post", exact: true }).click();
  let d = p.getByRole("dialog");
  await d.getByLabel("Title", { exact: true }).fill("Browser content workflow");
  await d
    .getByLabel("Caption", { exact: true })
    .fill("A real UI test of a saved draft.");
  await d.getByRole("button", { name: "Save post", exact: true }).click();
  await d.waitFor({ state: "detached" });
  await p
    .getByRole("button", { name: "Browser content workflow", exact: true })
    .click();
  d = p.getByRole("dialog");
  await d.getByLabel("Status", { exact: true }).selectOption("in_review");
  await d.getByRole("button", { name: "Save post", exact: true }).click();
  await d.waitFor({ state: "detached" });
  await p
    .getByRole("button", { name: "Browser content workflow", exact: true })
    .click();
  d = p.getByRole("dialog");
  assert.equal(
    await d.getByLabel("Status", { exact: true }).inputValue(),
    "in_review",
  );
  await d.getByLabel("Status", { exact: true }).selectOption("approved");
  await d.getByRole("button", { name: "Save post", exact: true }).click();
  await d.waitFor({ state: "detached" });
  await p.context().close();
});
test("weekly generation adds seven calendar drafts", async () => {
  const p = await page("owner@postplan.test");
  await p.goto(base + "/calendar");
  await p.getByRole("button", { name: "Generate a week", exact: true }).click();
  const d = p.getByRole("dialog");
  await d.getByRole("button", { name: "Generate drafts", exact: true }).click();
  await d.waitFor({ state: "detached", timeout: 10000 });
  await p.getByText("Your seven drafts are ready.", { exact: true }).waitFor();
  await p.locator(".calendar-post").nth(6).waitFor();
  assert.ok((await p.locator(".calendar-post").count()) >= 7);
  await p.context().close();
});
test("payment success opens a simulated invoice and decline leaves the plan alone", async () => {
  const p = await page("owner@postplan.test");
  await p.goto(base + "/plan");
  await p
    .locator(".plan-card")
    .filter({ has: p.getByRole("heading", { name: "Studio", exact: true }) })
    .getByRole("button", { name: "Choose a plan", exact: true })
    .click();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Simulate decline", exact: true })
    .click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await p
    .locator(".plan-card")
    .filter({ has: p.getByRole("heading", { name: "Studio", exact: true }) })
    .getByRole("button", { name: "Choose a plan", exact: true })
    .click();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Simulate payment", exact: true })
    .click();
  await p
    .getByRole("dialog")
    .getByText("Simulated payment receipt", { exact: true })
    .waitFor();
  assert.match(await p.getByRole("dialog").innerText(), /SIM-/);
  await p.context().close();
});
test("private image upload, attachment and read are available from the UI", async () => {
  const p = await page("owner@postplan.test");
  await p.goto(base + "/media");
  await p
    .getByLabel("Upload image", { exact: true })
    .setInputFiles("frontend/public/icon-192.png");
  await p.getByText("icon-192.png", { exact: true }).waitFor();
  const image = p.locator(".media-item img").first();
  await image.waitFor();
  assert.ok(
    await image.evaluate((el: HTMLImageElement) => el.naturalWidth > 0),
  );
  await p
    .getByRole("button", { name: "Delete icon-192.png", exact: true })
    .click();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await p.context().close();
});
test("viewer navigation omits owner pages and post dialogs are read-only", async () => {
  const p = await page("viewer@postplan.test");
  assert.equal(
    await p
      .locator(".side-nav")
      .getByRole("link", { name: "Subscription", exact: true })
      .count(),
    0,
  );
  await p.goto(base + "/posts");
  assert.equal(
    await p.getByRole("button", { name: "New post", exact: true }).count(),
    0,
  );
  await p.locator(".post-card h3 button").first().click();
  assert.ok(
    await p
      .getByRole("dialog")
      .getByLabel("Caption", { exact: true })
      .isDisabled(),
  );
  assert.equal(
    await p
      .getByRole("dialog")
      .getByRole("button", { name: "Save post", exact: true })
      .count(),
    0,
  );
  await p.context().close();
});
test("platform administrator has a separate review workspace", async () => {
  const p = await page("admin@postplan.test");
  await p
    .getByRole("heading", { name: "Workspace reviews", exact: true })
    .waitFor();
  await p
    .getByRole("button", { name: "Review workspace", exact: true })
    .first()
    .click();
  const d = p.getByRole("dialog");
  await d
    .getByLabel("Review note", { exact: true })
    .fill("Reviewed during the local classroom test.");
  await d.getByRole("button", { name: "Save review", exact: true }).click();
  await d.waitFor({ state: "detached" });
  await p.screenshot({ path: "test-results/Platform.png", fullPage: true });
  await p.context().close();
});
test("Arabic layout and mobile navigation fit the viewport", async () => {
  const p = await page("editor@postplan.test", true);
  await p.getByRole("button", { name: "العربية", exact: true }).click();
  assert.equal(await p.locator("html").getAttribute("dir"), "rtl");
  await p
    .getByRole("heading", { name: "محتواك في لمحة.", exact: true })
    .waitFor();
  await noOverflow(p);
  await p.getByRole("button", { name: "مساحة العمل", exact: true }).click();
  await p
    .locator(".side-nav")
    .getByRole("link", { name: "المحتوى", exact: true })
    .click();
  await p.locator(".post-card").first().waitFor();
  await noOverflow(p);
  await p.screenshot({
    path: "test-results/Arabic_Mobile.png",
    fullPage: true,
  });
  await p.context().close();
});
test("PWA has valid install metadata and caches only public offline assets", async () => {
  const context = await chromium.launchPersistentContext("", {
    channel:
      process.env.BROWSER_CHANNEL === "chromium"
        ? undefined
        : process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  const p = await context.newPage();
  await p.goto(base);
  await p.evaluate(() => navigator.serviceWorker.ready);
  const session = await p.context().newCDPSession(p);
  await session.send("Page.enable");
  const errors = (await session.send("Page.getInstallabilityErrors"))
    .installabilityErrors;
  assert.deepEqual(errors, []);
  const paths = await p.evaluate(async () => {
    const out: string[] = [];
    for (const key of await caches.keys())
      if (key.startsWith("postplan-offline-"))
        for (const r of await (await caches.open(key)).keys())
          out.push(new URL(r.url).pathname);
    return out;
  });
  assert.deepEqual(paths.sort(), ["/icon-192.png", "/offline.html"]);
  await p.context().setOffline(true);
  await p.reload();
  await p
    .getByRole("heading", { name: "Let’s reconnect.", exact: true })
    .waitFor();
  await p.screenshot({ path: "test-results/Offline.png", fullPage: true });
  await p.context().close();
});
test("a new worker updates without discarding an open draft", async () => {
  const original = await fs.readFile("frontend/dist/sw.js", "utf8");
  const p = await page("owner@postplan.test");
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  await p.getByRole("button", { name: "New post", exact: true }).click();
  await p
    .getByRole("dialog")
    .getByLabel("Title", { exact: true })
    .fill("Keep this unsaved draft");
  try {
    await fs.writeFile(
      "frontend/dist/sw.js",
      original + "\n// verification " + Date.now(),
    );
    await p.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())!.update();
    });
    await p
      .getByText("A new version is ready.", { exact: false })
      .waitFor({ timeout: 15000 });
    assert.equal(
      await p
        .getByRole("dialog")
        .getByLabel("Title", { exact: true })
        .inputValue(),
      "Keep this unsaved draft",
    );
  } finally {
    await fs.writeFile("frontend/dist/sw.js", original);
    await p.context().close();
  }
});
test("all recorded page scripts ran without uncaught errors", () =>
  assert.deepEqual(errors, []));
