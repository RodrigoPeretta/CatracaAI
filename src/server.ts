import { buildApp } from './app.ts';
import { startGatewayWorker } from './modules/gateway/worker.ts';
import { config } from './shared/config.ts';
import { pool } from './shared/db.ts';
import { migrate } from './shared/migrate.ts';
import { seed } from './shared/seed.ts';

await migrate();
await seed();

const app = await buildApp({ logger: true });
const stopWorker = startGatewayWorker();
await app.listen({ host: '0.0.0.0', port: config.port });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await stopWorker();
    await pool.end();
    process.exit(0);
  });
}
