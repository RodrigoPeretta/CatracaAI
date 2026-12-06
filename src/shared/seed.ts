import { createUser } from '../modules/accounts/users.ts';

export const SEED_USERS = [
  { name: 'Ana Organizadora', email: 'organizador.a@catraca.test', password: 'catraca-a', role: 'organizer' },
  { name: 'Beto Organizador', email: 'organizador.b@catraca.test', password: 'catraca-b', role: 'organizer' },
  { name: 'Paula Participante', email: 'participante@catraca.test', password: 'catraca-p', role: 'participant' },
] as const;

/** Roda a cada boot: createUser ignora e-mail que já existe. */
export async function seed(): Promise<void> {
  for (const user of SEED_USERS) await createUser(user);
}
