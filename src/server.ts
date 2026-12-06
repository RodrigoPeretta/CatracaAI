import { buildApp } from './app.ts';
import { config } from './shared/config.ts';
import { pool } from './shared/db.ts';
import { migrate } from './shared/migrate.ts';
import { seed } from './shared/seed.ts';

await migrate();
await seed();

const app = await buildApp({ logger: true });
await app.listen({ host: '0.0.0.0', port: config.port });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
