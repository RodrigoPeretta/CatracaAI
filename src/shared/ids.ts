import { randomBytes } from 'node:crypto';

export function newId(prefix: 'usr' | 'evt' | 'tkt'): string {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}
