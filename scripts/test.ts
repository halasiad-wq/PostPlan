import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { gracefulExit } from "exit-hook";
const browser = process.argv.includes("--browser");
const root = process.cwd(),
  work = path.resolve(".work"),
  directory = path.join(work, "test-" + randomUUID());
await mkdir(directory, { recursive: true });
await mkdir("test-results", { recursive: true });
async function port() {
  const s = createServer();
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  const p = (s.address() as { port: number }).port;
  await new Promise<void>((r) => s.close(() => r()));
  return p;
}
let embedded: import("embedded-postgres").default | undefined,
  admin: pg.Pool | undefined,
  database = "",
  connection = "",
  children: ReturnType<typeof spawn>[] = [],
  output = "",
  code = 0;
async function run(file: string, env: NodeJS.ProcessEnv) {
  return new Promise<number>((resolve) => {
    const child = spawn(process.execPath, ["--import", "tsx", "--test", file], {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    children.push(child);
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (chunk) => {
        const text = chunk.toString();
        output += text;
        process.stdout.write(text);
      });
    child.once("exit", (c) => resolve(c ?? 1));
  });
}
async function wait(url: string) {
  for (let i = 0; i < 200; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("The isolated test service did not become ready.");
}
try {
  if (process.env.TEST_DATABASE_URL) {
    const u = new URL(process.env.TEST_DATABASE_URL);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))
      throw new Error("Tests require a local PostgreSQL host.");
    admin = new pg.Pool({ connectionString: u.href });
    database = "postplan_test_" + randomBytes(8).toString("hex");
    await admin.query("CREATE DATABASE " + database);
    u.pathname = "/" + database;
    connection = u.href;
  } else {
    const { default: EmbeddedPostgres } = await import("embedded-postgres");
    const password = randomBytes(24).toString("hex"),
      pgport = await port();
    embedded = new EmbeddedPostgres({
      databaseDir: path.join(directory, "postgres"),
      user: "postplan",
      password,
      port: pgport,
      persistent: true,
      authMethod: "scram-sha-256",
      postgresFlags: ["-h", "127.0.0.1", "-c", "io_method=sync"],
      onLog: () => {},
      onError: () => {},
    });
    await embedded.initialise();
    await embedded.start();
    connection = `postgresql://postplan:${password}@127.0.0.1:${pgport}/postgres`;
  }
  const token = randomBytes(32).toString("hex"),
    env = {
      ...process.env,
      DATABASE_URL: connection,
      INTERNAL_API_TOKEN: token,
      APP_ORIGIN: "http://localhost:3000",
      UPLOAD_DIR: path.join(directory, "uploads"),
      STORAGE_DRIVER: "local",
      SEED_DEMO: "true",
      NODE_ENV: "test",
    };
  code = await run("tests/api.test.ts", env);
  if (!code && browser) {
    const bp = await port(),
      fp = await port();
    const backend = spawn(process.execPath, ["backend/dist/server.js"], {
      env: {
        ...env,
        HOST: "127.0.0.1",
        PORT: String(bp),
        APP_ORIGIN: `http://localhost:${fp}`,
      },
      stdio: "ignore",
    });
    children.push(backend);
    await wait(`http://127.0.0.1:${bp}/api/health`);
    const front = spawn(
      process.execPath,
      ["--import", "tsx", "scripts/frontend.ts"],
      {
        env: {
          ...env,
          PORT: String(fp),
          HOST: "127.0.0.1",
          POSTPLAN_BACKEND_URL: `http://127.0.0.1:${bp}`,
        },
        stdio: "ignore",
      },
    );
    children.push(front);
    await wait(`http://127.0.0.1:${fp}/health`);
    code = await run("tests/browser.test.ts", {
      ...env,
      TEST_BASE_URL: `http://localhost:${fp}`,
      TEST_BACKEND_URL: `http://127.0.0.1:${bp}`,
    });
  }
} catch (e) {
  console.error(
    "Verification failed:",
    e instanceof Error ? e.message : "Unknown failure",
  );
  code = 1;
} finally {
  for (const child of children)
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise<void>((r) => {
        child.once("exit", () => r());
        setTimeout(r, 3000).unref();
      });
    }
  if (admin) {
    await admin
      .query("DROP DATABASE " + database + " WITH (FORCE)")
      .catch(() => {});
    await admin.end();
  }
  await embedded?.stop();
  if (directory.startsWith(work + path.sep + "test-"))
    await rm(directory, { recursive: true, force: true });
  await writeFile("test-results/verification.log", output);
  await writeFile(
    "test-results/verification.json",
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        status: code === 0 ? "passed" : "failed",
        api: true,
        browser,
        isolatedDatabase: true,
      },
      null,
      2,
    ),
  );
  console.log("Isolated verification complete; working data was preserved.");
  gracefulExit(code);
}
