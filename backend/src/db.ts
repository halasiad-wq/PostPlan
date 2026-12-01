import pg from "pg";
import { config } from "./config";

pg.types.setTypeParser(20, (v) => parseInt(v, 10)); // COUNT() -> number
pg.types.setTypeParser(1082, (v) => v); // DATE -> 'YYYY-MM-DD'

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 10,
  options: "-c timezone=UTC",
});
export const query = <T extends pg.QueryResultRow = any>(
  text: string,
  params?: unknown[],
) => pool.query<T>(text, params);

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore */
    }
    throw e;
  } finally {
    client.release();
  }
}
