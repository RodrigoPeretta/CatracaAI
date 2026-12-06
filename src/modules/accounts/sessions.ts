import { createHash, randomBytes } from 'node:crypto';
import { query } from '../../shared/db.ts';
import type { User } from './users.ts';

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  await query(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '30 days')`, [
    hash(token),
    userId,
  ]);
  return token;
}

export async function findSessionUser(token: string): Promise<User | null> {
  const rows = await query<User>(
    `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hash(token)],
  );
  return rows[0] ?? null;
}

export async function deleteSession(token: string): Promise<void> {
  await query('DELETE FROM sessions WHERE token_hash = $1', [hash(token)]);
}
