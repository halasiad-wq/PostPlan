import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import pg from "pg";
export async function localDatabase() {
  const directory = path.resolve(".data/local");
  await mkdir(directory, { recursive: true });
  const password = existsSync(path.join(directory, "password"))
    ? (await readFile(path.join(directory, "password"), "utf8")).trim()
    : randomBytes(32).toString("hex");
  if (!existsSync(path.join(directory, "password")))
    await writeFile(path.join(directory, "password"), password, {
      mode: 0o600,
    });
  const connectionString = `postgresql://postplan:${password}@127.0.0.1:55446/postgres`;
  const probe = new pg.Pool({
    connectionString,
    connectionTimeoutMillis: 1000,
    max: 1,
  });
  let ready = false;
  try {
    await probe.query("SELECT 1");
    ready = true;
  } catch {
  } finally {
    await probe.end();
  }
  let owned: import("embedded-postgres").default | undefined;
  if (!ready) {
    const { default: EmbeddedPostgres } = await import("embedded-postgres");
    const report = (msg: unknown) => {
      if (/FATAL|ERROR|PANIC/.test(String(msg)))
        console.error(String(msg).replaceAll(password, "[private]"));
    };
    owned = new EmbeddedPostgres({
      databaseDir: path.join(directory, "postgres"),
      user: "postplan",
      password,
      port: 55446,
      persistent: true,
      authMethod: "scram-sha-256",
      postgresFlags: ["-h", "127.0.0.1", "-c", "io_method=sync"],
      onLog: report,
      onError: report,
    });
    if (!existsSync(path.join(directory, "postgres/PG_VERSION")))
      await owned.initialise();
    try {
      await owned.start();
    } catch {
      throw new Error(
        "PostPlan PostgreSQL could not start on port 55446. Stop an earlier PostPlan process or configure a different local PostgreSQL database. Existing data was preserved.",
      );
    }
  }
  return {
    connectionString,
    stop: async () => {
      await owned?.stop();
    },
  };
}
