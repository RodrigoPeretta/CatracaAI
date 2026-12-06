import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import Fastify from 'fastify';
import type { FastifyError, FastifyInstance } from 'fastify';
import { loadUser } from './modules/accounts/auth.ts';
import { accountRoutes } from './modules/accounts/routes.ts';
import { cancellationRoutes } from './modules/cancellation/routes.ts';
import { checkInRoutes } from './modules/checkin/routes.ts';
import { organizerEventRoutes } from './modules/events/organizer-routes.ts';
import { storefrontRoutes } from './modules/events/storefront-routes.ts';
import { partnerApiRoutes } from './modules/partner-api/routes.ts';
import { partnerServerOptions } from './modules/partner-api/server-options.ts';
import { ticketRoutes } from './modules/tickets/routes.ts';
import { query } from './shared/db.ts';
import { notFound } from './shared/errors.ts';
import { html, sendPage } from './shared/html.ts';

export async function buildApp(options: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({ ...partnerServerOptions, logger: options.logger ?? false });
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
  await app.register(storefrontRoutes);
  await app.register(organizerEventRoutes);
  await app.register(ticketRoutes);
  await app.register(cancellationRoutes);
  await app.register(checkInRoutes);
  await app.register(partnerApiRoutes, { prefix: '/api/partner' });

  return app;
}
