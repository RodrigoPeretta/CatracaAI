import type { FastifyInstance } from 'fastify';
import { formatDate } from '../../shared/dates.ts';
import { notFound } from '../../shared/errors.ts';
import { field } from '../../shared/form.ts';
import { html, sendPage } from '../../shared/html.ts';
import { currentUser, requireRole } from '../accounts/auth.ts';
import { sendEventPage } from '../events/event-page.ts';
import { findEventOnSale } from '../events/events.ts';
import { isValidCard } from '../gateway/simulated.ts';
import { purchaseTicket } from './purchase.ts';
import { listBuyerTickets, TICKET_STATUS_LABELS } from './tickets.ts';

const participant = { onRequest: requireRole('participant') };

export async function ticketRoutes(app: FastifyInstance): Promise<void> {
  app.post('/events/:id/purchases', participant, async (request, reply) => {
    const user = currentUser(request);
    const event = await findEventOnSale((request.params as { id: string }).id);
    if (!event) throw notFound();

    const cardNumber = field(request.body, 'cardNumber');
    if (!isValidCard(cardNumber)) {
      return sendEventPage(reply.code(422), event, 'O número do cartão precisa ter 16 dígitos');
    }
    const result = await purchaseTicket({ eventId: event.id, buyerEmail: user.email, buyerUserId: user.id, cardNumber });
    if (result === 'event_not_available') throw notFound();
    if (result === 'sold_out') return sendEventPage(reply.code(409), event, 'Ingressos esgotados');
    return reply.redirect('/my-tickets', 303);
  });

  app.get('/my-tickets', participant, async (request, reply) => {
    const tickets = await listBuyerTickets(currentUser(request).id);
    return sendPage(reply, {
      title: 'Meus ingressos',
      body:
        tickets.length === 0
          ? html`<p>Nenhum ingresso.</p>`
          : html`<table>
              <tr><th>Evento</th><th>Data</th><th>Status</th><th>Código</th></tr>
              ${tickets.map(
                (t) => html`<tr><td>${t.eventName}</td><td>${formatDate(t.startsAt)}</td>
                  <td>${TICKET_STATUS_LABELS[t.status]}</td><td><code>${t.code}</code></td></tr>`,
              )}
            </table>`,
    });
  });
}
