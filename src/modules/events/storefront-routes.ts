import type { FastifyInstance } from 'fastify';
import { notFound } from '../../shared/errors.ts';
import { html, sendPage } from '../../shared/html.ts';
import { availableSeats } from '../tickets/tickets.ts';
import { eventSummary, sendEventPage } from './event-page.ts';
import { findEventOnSale, listEventsOnSale } from './events.ts';

export async function storefrontRoutes(app: FastifyInstance): Promise<void> {
  app.get('/', async (_request, reply) => {
    const events = await listEventsOnSale();
    const seats = await availableSeats(events);
    return sendPage(reply, {
      title: 'Eventos',
      body: html`${events.length === 0 && html`<p>Nenhum evento à venda.</p>`}
        ${events.map(
          (e) => html`<article><h2><a href="/events/${e.id}">${e.name}</a></h2>${eventSummary(e)}
            ${seats.get(e.id) === 0 && html`<p><strong>Ingressos esgotados</strong></p>`}</article>`,
        )}`,
    });
  });

  app.get('/events/:id', async (request, reply) => {
    const event = await findEventOnSale((request.params as { id: string }).id);
    if (!event) throw notFound();
    return sendEventPage(reply, event);
  });
}
