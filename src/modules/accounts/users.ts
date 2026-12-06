import { query } from '../../shared/db.ts';
import { newId } from '../../shared/ids.ts';
import { hashPassword, verifyPassword } from './passwords.ts';

export type Role = 'participant' | 'organizer';
export type User = { id: string; name: string; email: string; role: Role };

/** Devolve null se o e-mail já está em uso. */
export async function createUser(input: { name: string; email: string; password: string; role: Role }): Promise<User | null> {
  const rows = await query<User>(
    `INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, lower($3), $4, $5)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email, role`,
    [newId('usr'), input.name, input.email, await hashPassword(input.password), input.role],
  );
  return rows[0] ?? null;
}

export async function authenticate(email: string, password: string): Promise<User | null> {
  const [row] = await query<User & { password_hash: string }>(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = lower($1)',
    [email],
  );
  if (!row || !(await verifyPassword(password, row.password_hash))) return null;
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}
