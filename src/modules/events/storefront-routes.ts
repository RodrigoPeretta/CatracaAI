import type { FastifyInstance } from 'fastify';
import { formatDate } from '../../shared/dates.ts';
import { notFound } from '../../shared/errors.ts';
import { html, sendPage } from '../../shared/html.ts';
import { formatPrice } from '../../shared/money.ts';
import { findEventOnSale, listEventsOnSale } from './events.ts';
import type { Event } from './events.ts';

const summary = (event: Event) => html`<p>${formatDate(event.startsAt)}, ${event.venue}. ${formatPrice(event.priceCents)}</p>`;

export async function storefrontRoutes(app: FastifyInstance): Promise<void> {
  app.get('/', async (_request, reply) => {
    const events = await listEventsOnSale();
    return sendPage(reply, {
      title: 'Eventos',
      body: html`${events.length === 0 && html`<p>Nenhum evento à venda.</p>`}
        ${events.map((e) => html`<article><h2><a href="/events/${e.id}">${e.name}</a></h2>${summary(e)}</article>`)}`,
    });
  });

  app.get('/events/:id', async (request, reply) => {
    const event = await findEventOnSale((request.params as { id: string }).id);
    if (!event) throw notFound();
    return sendPage(reply, { title: event.name, body: summary(event) });
  });
}
