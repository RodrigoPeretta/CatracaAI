import pg from 'pg';
import type { QueryResultRow } from 'pg';
import { config } from './config.ts';

export type Tx = pg.PoolClient;

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

// Sem este ouvinte, a queda de uma conexão ociosa derrubaria o processo.
pool.on('error', (error) => console.error('conexão ociosa com o banco caiu:', error.message));

export async function query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool.query<T>(sql, params)).rows;
}

export async function withTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const tx = await pool.connect();
  let failure: Error | undefined;
  try {
    await tx.query('BEGIN');
    const result = await fn(tx);
    await tx.query('COMMIT');
    return result;
  } catch (error) {
    await tx.query('ROLLBACK').catch((e: Error) => {
      failure = e; // conexão inutilizável: descartar em vez de devolver ao pool
    });
    throw error;
  } finally {
    tx.release(failure);
  }
}
