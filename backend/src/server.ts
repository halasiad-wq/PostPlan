import { createApp } from "./app";
import { config } from "./config";
import { pool } from "./db";
import { migrate } from "./migrate";
import { ensureDemoAccount } from "./seed";
import { initializeBucket } from "./routes/media";
async function main() {
  await migrate();
  if (process.env.SEED_DEMO === "true") await ensureDemoAccount();
  await initializeBucket();
  const server = createApp({
    authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || undefined,
  }).listen(config.port, config.host, () =>
    console.log("PostPlan backend ready on port " + config.port),
  );
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    await pool.end();
  };
  process.on("SIGTERM", () => void stop());
  process.on("SIGINT", () => void stop());
}
main().catch((e) => {
  console.error("PostPlan startup failed:", e?.message || "Unknown error");
  process.exitCode = 1;
});
