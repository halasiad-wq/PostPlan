import { createApp } from './app';
import { config } from './config';
import { migrate } from './migrate';
import { ensureDemoAccount } from './seed';

async function main() {
  await migrate();
  if (process.env.SEED_DEMO === 'true') await ensureDemoAccount();
  createApp({ authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || undefined })
    .listen(config.port, () => console.log(`[api] PostPlan listening on http://localhost:${config.port}`));
}
main().catch((e) => { console.error(e); process.exit(1); });
