import fs from 'node:fs';
import path from 'node:path';
import { pool } from './db';

export async function migrate() {
  const sql = fs.readFileSync(path.resolve(__dirname, '../db/schema.sql'), 'utf8');
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(sql);
      return;
    } catch (e: any) {
      const transient = /ECONNREFUSED|starting up|ENOTFOUND|EAI_AGAIN/.test(String(e.code || e.message));
      if (attempt >= 15 || !transient) throw e;
      console.log(`[db] waiting for database (attempt ${attempt})...`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

if (require.main === module) {
  migrate().then(() => { console.log('[db] schema is up to date'); return pool.end(); })
    .catch((e) => { console.error(e); process.exit(1); });
}
