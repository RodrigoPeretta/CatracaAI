import { pool } from '../src/shared/db.ts';
import { migrate } from '../src/shared/migrate.ts';
import { seed } from '../src/shared/seed.ts';

export default async function setup() {
  await migrate();
  await seed();
  await pool.end();
}
