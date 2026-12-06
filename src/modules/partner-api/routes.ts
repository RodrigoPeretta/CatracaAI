import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import { config } from '../../shared/config.ts';
import { toIso } from '../../shared/dates.ts';
import { listEventsOnSale } from '../events/events.ts';
import { availableSeats } from '../tickets/tickets.ts';

const sha256 = (text: string) => createHash('sha256').update(text).digest();

// Compara os hashes: têm o mesmo tamanho, e o tempo não revela a chave.
function isValidKey(key: unknown): boolean {
  return typeof key === 'string' && timingSafeEqual(sha256(key), sha256(config.partnerApiKey));
}

const sendError = (reply: FastifyReply, status: number, error: string) => reply.code(status).send({ error });

export async function partnerApiRoutes(app: FastifyInstance): Promise<void> {
  // Vem antes da leitura do corpo e vale também para caminho que não existe, por causa do setNotFoundHandler abaixo.
  app.addHook('onRequest', async (request, reply) => {
    if (!isValidKey(request.headers['x-api-key'])) return sendError(reply, 401, 'unauthorized');
  });

  app.setNotFoundHandler((_request, reply) => sendError(reply, 404, 'not_found'));

  // Aqui, erro 4xx só pode ser do Fastify ao ler o corpo: JSON malformado, outro Content-Type, corpo grande demais.
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if ((error.statusCode ?? 500) < 500) return sendError(reply, 422, 'invalid_request');
    request.log.error(error);
    return sendError(reply, 500, 'internal_error');
  });

  app.get('/events', async () => {
    const events = await listEventsOnSale();
    const seats = await availableSeats(events);
    return events.map((e) => ({
      id: e.id,
      name: e.name,
      startsAt: toIso(e.startsAt),
      priceCents: e.priceCents,
      availableSeats: seats.get(e.id),
    }));
  });
}
