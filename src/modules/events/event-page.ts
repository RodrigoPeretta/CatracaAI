import type { FastifyReply } from 'fastify';
import { formatDate } from '../../shared/dates.ts';
import { html, sendPage } from '../../shared/html.ts';
import type { Html } from '../../shared/html.ts';
import { formatPrice } from '../../shared/money.ts';
import type { User } from '../accounts/users.ts';
import { availableSeatsOf } from '../tickets/tickets.ts';
import type { Event } from './events.ts';

export const eventSummary = (event: Event) =>
  html`<p>${formatDate(event.startsAt)}, ${event.venue}. ${formatPrice(event.priceCents)}</p>`;

function purchaseForm(event: Event, user: User | null): Html {
  if (!user) return html`<p><a href="/login">Entre</a> ou <a href="/signup">crie uma conta</a> para comprar.</p>`;
  if (user.role !== 'participant') return html``;
  return html`<form method="post" action="/events/${event.id}/purchases">
    <label>Número do cartão
      <input name="cardNumber" inputmode="numeric" pattern="[0-9]{16}" title="16 dígitos" autocomplete="off" required>
    </label>
    <button>Comprar</button>
  </form>`;
}

export async function sendEventPage(reply: FastifyReply, event: Event, message?: string): Promise<FastifyReply> {
  const soldOut = (await availableSeatsOf(event)) === 0;
  return sendPage(reply, {
    title: event.name,
    message,
    body: html`${eventSummary(event)}
      ${soldOut ? html`<p><strong>Ingressos esgotados</strong></p>` : purchaseForm(event, reply.request.user)}`,
  });
}
