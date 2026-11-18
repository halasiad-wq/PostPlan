import { hashPassword } from './auth';
import { pool, query } from './db';
import { generateWeek, mondayOf } from './generator';

export const DEMO_EMAIL = 'demo@postplan.app';

// Creates a demo account with one business and a sample week (idempotent).
export async function ensureDemoAccount() {
  const exists = await query('SELECT 1 FROM users WHERE email = $1', [DEMO_EMAIL]);
  if (exists.rows[0]) return;
  const hash = await hashPassword(process.env.DEMO_PASSWORD || 'demo1234');
  const u = (await query(`INSERT INTO users (name, email, password_hash) VALUES ('Demo Owner', $1, $2) RETURNING id`, [DEMO_EMAIL, hash])).rows[0];
  const b = (await query(`INSERT INTO businesses (user_id, name, type, audience, platform) VALUES ($1,'Bean There Cafe','coffee_shop','University students','Instagram') RETURNING id`, [u.id])).rows[0];
  const week = mondayOf(new Date());
  const metrics = [[120, 14, 950], [86, 9, 700], [240, 31, 1800]];
  for (const g of generateWeek({ name: 'Bean There Cafe', type: 'coffee_shop', audience: 'University students', platform: 'Instagram', promotion: '20% student discount' })) {
    const published = g.dayOfWeek < 3;
    const [likes, comments, reach] = published ? metrics[g.dayOfWeek] : [0, 0, 0];
    await query(
      `INSERT INTO posts (user_id, business_id, week_start, day_of_week, title, caption, platform, promotion, status, likes, comments, reach)
       VALUES ($1,$2,$3,$4,$5,$6,'Instagram','20% student discount',$7,$8,$9,$10)`,
      [u.id, b.id, week, g.dayOfWeek, g.title, g.caption, published ? 'published' : g.dayOfWeek === 3 ? 'scheduled' : 'draft', likes, comments, reach]);
  }
  console.log(`[seed] demo account created: ${DEMO_EMAIL}`);
}

if (require.main === module) {
  ensureDemoAccount().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
}
