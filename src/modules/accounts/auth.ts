import type { FastifyReply, FastifyRequest } from 'fastify';
import { HttpError } from '../../shared/errors.ts';
import { createSession, deleteSession, findSessionUser } from './sessions.ts';
import type { Role, User } from './users.ts';

declare module 'fastify' {
  interface FastifyRequest {
    user: User | null;
  }
}

const COOKIE = 'catraca_session';
// Sem Secure: o produto só roda em http local.
const COOKIE_OPTIONS = { path: '/', httpOnly: true, sameSite: 'lax', secure: false } as const;

export async function loadUser(request: FastifyRequest): Promise<void> {
  const token = request.cookies[COOKIE];
  if (token) request.user = await findSessionUser(token);
}

export async function signIn(reply: FastifyReply, user: User): Promise<void> {
  reply.setCookie(COOKIE, await createSession(user.id), { ...COOKIE_OPTIONS, maxAge: 30 * 24 * 60 * 60 });
}

export async function signOut(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = request.cookies[COOKIE];
  if (token) await deleteSession(token);
  reply.clearCookie(COOKIE, COOKIE_OPTIONS);
}

/** Usar como `onRequest` da rota. Nunca redireciona para a vitrine, que exibiria dados do evento. */
export function requireRole(role: Role) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.user) return reply.redirect('/login', 303);
    if (request.user.role !== role) throw new HttpError(403, 'Acesso negado');
  };
}

/** O usuário de uma rota protegida por requireRole. */
export function currentUser(request: FastifyRequest): User {
  if (!request.user) throw new HttpError(403, 'Acesso negado');
  return request.user;
}
