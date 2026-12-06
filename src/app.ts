import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import Fastify from 'fastify';
import type { FastifyError, FastifyInstance } from 'fastify';
import { loadUser, requireRole } from './modules/accounts/auth.ts';
import { accountRoutes } from './modules/accounts/routes.ts';
import { query } from './shared/db.ts';
import { notFound } from './shared/errors.ts';
import { html, sendPage } from './shared/html.ts';

export async function buildApp(options: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? false });
  await app.register(cookie);
  await app.register(formbody);

  app.decorateRequest('user', null);
  app.addHook('onRequest', loadUser);

  app.setNotFoundHandler(async () => {
    throw notFound();
  });

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) request.log.error(error);
    return sendPage(reply.code(status), {
      title: status >= 500 ? 'Erro inesperado' : error.message,
      body: html`<a href="/login">Entrar com outra conta</a>`,
    });
  });

  app.get('/health', async () => {
    await query('SELECT 1');
    return { status: 'ok' };
  });

  await app.register(accountRoutes);

  app.get('/', (_request, reply) => sendPage(reply, { title: 'Eventos', body: html`<p>Nenhum evento à venda.</p>` }));
  app.get('/organizer/events', { onRequest: requireRole('organizer') }, (_request, reply) =>
    sendPage(reply, { title: 'Meus eventos', body: html`<p>Nenhum evento.</p>` }),
  );

  return app;
}
