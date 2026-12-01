import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { localDatabase } from "./local-db";
import { gracefulExit } from "exit-hook";
const production = process.env.POSTPLAN_MODE === "production";
if (production && !existsSync("frontend/dist/index.html"))
  throw new Error("Run npm run build before npm start.");
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const args = process.argv.slice(2);
let frontendPort = Number(process.env.APP_PORT || 3000);
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--port" || args[i] === "-p")
    frontendPort = Number(args[++i]);
  else throw new Error("Use --port followed by a local port.");
}
if (!Number.isInteger(frontendPort) || frontendPort < 1 || frontendPort > 65535)
  throw new Error("Choose a valid local port.");
async function reserve(port = 0) {
  const s = createServer();
  await new Promise<void>((resolve, reject) => {
    s.once("error", reject);
    s.listen(port, "127.0.0.1", resolve);
  });
  const actual = (s.address() as { port: number }).port;
  await new Promise<void>((r) => s.close(() => r()));
  return actual;
}
try {
  await reserve(frontendPort);
} catch {
  console.error(
    `Port ${frontendPort} is already in use. Try npm run dev -- --port ${frontendPort + 1}.`,
  );
  process.exit(1);
}
let local: Awaited<ReturnType<typeof localDatabase>> | undefined;
if (!process.env.DATABASE_URL) {
  local = await localDatabase();
  process.env.DATABASE_URL = local.connectionString;
}
const address = new URL(process.env.DATABASE_URL!);
if (!["localhost", "127.0.0.1", "[::1]", "db"].includes(address.hostname))
  throw new Error("The classroom launcher requires a local database.");
const backendPort = await reserve(),
  token = randomBytes(32).toString("base64url");
const backend = spawn(
  process.execPath,
  production
    ? ["backend/dist/server.js"]
    : ["--import", "tsx", "backend/src/server.ts"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: production ? "production" : "development",
      PORT: String(backendPort),
      HOST: "127.0.0.1",
      INTERNAL_API_TOKEN: token,
      APP_ORIGIN: "",
      SEED_DEMO: local ? "true" : process.env.SEED_DEMO || "false",
    },
  },
);
let frontend: ChildProcess | undefined,
  stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of [frontend, backend])
    if (child && child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise<void>((r) => {
        child.once("exit", () => r());
        setTimeout(r, 3000).unref();
      });
    }
  await local?.stop();
  gracefulExit(code);
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
// The local handoff verifier uses an IPC channel for graceful Windows shutdown.
process.on("message", (value) => {
  if (
    value &&
    typeof value === "object" &&
    "type" in value &&
    value.type === "stop"
  )
    void stop();
});
backend.on("exit", (code) => {
  if (!stopping) void stop(code || 1);
});
let ready = false;
for (let i = 0; i < 150; i++) {
  if (backend.exitCode !== null) break;
  try {
    if ((await fetch(`http://127.0.0.1:${backendPort}/api/health`)).ok) {
      ready = true;
      break;
    }
  } catch {}
  await new Promise((r) => setTimeout(r, 150));
}
if (!ready) {
  await stop(1);
  throw new Error("The backend did not become ready.");
}
frontend = spawn(
  process.execPath,
  production
    ? ["--import", "tsx", path.resolve("scripts/frontend.ts")]
    : [
        path.resolve("node_modules/vite/bin/vite.js"),
        "--host",
        "127.0.0.1",
        "--port",
        String(frontendPort),
        "--strictPort",
      ],
  {
    cwd: production ? process.cwd() : "frontend",
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(frontendPort),
      HOST: "127.0.0.1",
      POSTPLAN_BACKEND_URL: `http://127.0.0.1:${backendPort}`,
      INTERNAL_API_TOKEN: token,
      DATABASE_URL: "",
      S3_SECRET_ACCESS_KEY: "",
    },
  },
);
frontend.on("exit", (code) => {
  if (!stopping) void stop(code || 1);
});
console.log(
  `PostPlan: http://localhost:${frontendPort}\nClassroom accounts: admin@postplan.test, owner@postplan.test, editor@postplan.test, viewer@postplan.test\nInitial password: PostPlanLocal2026!`,
);
