import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import { config } from '../../shared/config.ts';
import { toIso } from '../../shared/dates.ts';
import { isEmail } from '../../shared/form.ts';
import { listEventsOnSale } from '../events/events.ts';
import { isValidCard } from '../gateway/simulated.ts';
import { purchaseTicket } from '../tickets/purchase.ts';
import { availableSeats, findTicket } from '../tickets/tickets.ts';

const sha256 = (text: string) => createHash('sha256').update(text).digest();

// Compara os hashes: têm o mesmo tamanho, e o tempo não revela a chave.
function isValidKey(key: unknown): boolean {
  return typeof key === 'string' && timingSafeEqual(sha256(key), sha256(config.partnerApiKey));
}

const sendError = (reply: FastifyReply, status: number, error: string) => reply.code(status).send({ error });

/** Devolve null se o corpo é inválido. */
function parsePurchase(body: unknown): { buyerEmail: string; cardNumber: string } | null {
  const { buyerEmail, cardNumber } = (body ?? {}) as Record<string, unknown>;
  // O byte nulo não cabe no PostgreSQL.
  if (typeof buyerEmail !== 'string' || !isEmail(buyerEmail) || buyerEmail.includes('\0')) return null;
  return isValidCard(cardNumber) ? { buyerEmail, cardNumber } : null;
}

export async function partnerApiRoutes(app: FastifyInstance): Promise<void> {
  // Só JSON. O leitor de formulário vem da área web e aceitaria a compra.
  app.removeContentTypeParser(['application/x-www-form-urlencoded', 'text/plain']);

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

  app.post('/events/:id/purchases', async (request, reply) => {
    const input = parsePurchase(request.body);
    if (!input) return sendError(reply, 422, 'invalid_request');
    const eventId = (request.params as { id: string }).id;
    const result = await purchaseTicket({ ...input, eventId, buyerUserId: null });
    if (result === 'event_not_available') return sendError(reply, 404, result);
    if (result === 'sold_out') return sendError(reply, 409, result);
    return reply.code(202).send({ ticketId: result.id, code: result.code, status: result.status });
  });

  app.get('/tickets/:id', async (request, reply) => {
    const ticket = await findTicket((request.params as { id: string }).id);
    if (!ticket) return sendError(reply, 404, 'ticket_not_found');
    return {
      ticketId: ticket.id,
      code: ticket.code,
      eventId: ticket.eventId,
      status: ticket.status,
      checkedIn: ticket.checkedInAt !== null,
    };
  });
}
