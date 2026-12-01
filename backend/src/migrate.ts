import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { tx, pool } from "./db";
export async function migrate() {
  await tx(async (c) => {
    await c.query(
      "SELECT pg_advisory_xact_lock(hashtext('postplan-migrations'))",
    );
    await c.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const root = path.resolve(__dirname, "../db");
    const files = [
      "schema.sql",
      ...(await readdir(root)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort(),
    ];
    for (const file of files) {
      const sql = await readFile(path.join(root, file), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const old = await c.query(
        "SELECT checksum FROM schema_migrations WHERE name=$1",
        [file],
      );
      if (old.rows.length) {
        if (old.rows[0].checksum !== checksum)
          throw new Error(
            "An applied migration changed. Add a new migration instead.",
          );
        continue;
      }
      await c.query(sql);
      await c.query(
        "INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)",
        [file, checksum],
      );
      console.log("Applied migration " + file);
    }
  });
}
if (require.main === module)
  migrate()
    .then(() => pool.end())
    .catch(() => {
      console.error("Database migration failed.");
      process.exitCode = 1;
    });
