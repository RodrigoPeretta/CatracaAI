import { readdir, readFile } from 'node:fs/promises';
import { withTransaction } from './db.ts';

const directory = new URL('../../migrations/', import.meta.url);
const LOCK_ID = 727_001;

export async function migrate(): Promise<void> {
  const files = (await readdir(directory)).filter((f) => f.endsWith('.sql')).sort();
  await withTransaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
    await tx.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
    const { rows } = await tx.query<{ name: string }>('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.name));
    for (const file of files) {
      if (applied.has(file)) continue;
      await tx.query(await readFile(new URL(file, directory), 'utf8'));
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    }
  });
}
