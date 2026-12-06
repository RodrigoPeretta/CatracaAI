import { query } from '../../shared/db.ts';
import { html } from '../../shared/html.ts';
import type { Html } from '../../shared/html.ts';
import { formatPrice } from '../../shared/money.ts';
import type { Event } from '../events/events.ts';
import { availableSeatsOf } from '../tickets/tickets.ts';

type Totals = { confirmed: number; pending: number; checkedIn: number; refunded: number; revenueCents: number };

/** R12. Conta os ingressos a cada abertura: não há número gravado que possa divergir deles. */
async function loadTotals(eventId: string): Promise<Totals> {
  // float8 no lugar do bigint da soma, que o driver devolveria como texto. É exato até 2^53 centavos.
  const rows = await query<Totals>(
    `SELECT count(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
       count(*) FILTER (WHERE status = 'pending')::int AS pending,
       count(*) FILTER (WHERE status = 'confirmed' AND checked_in_at IS NOT NULL)::int AS "checkedIn",
       count(*) FILTER (WHERE status = 'refunded')::int AS refunded,
       coalesce(sum(paid_cents) FILTER (WHERE status = 'confirmed'), 0)::float8 AS "revenueCents"
     FROM tickets WHERE event_id = $1`,
    [eventId],
  );
  return rows[0]!;
}

export async function dashboardSection(event: Event): Promise<Html> {
  const [totals, seats] = await Promise.all([loadTotals(event.id), availableSeatsOf(event)]);
  const numbers = {
    Confirmados: totals.confirmed,
    Pendentes: totals.pending,
    'Check-ins': totals.checkedIn,
    'Vagas disponíveis': seats,
    Receita: formatPrice(totals.revenueCents),
    Estornados: totals.refunded,
  };
  return html`<h2>Painel</h2>
    <table>${Object.entries(numbers).map(([label, value]) => html`<tr><th>${label}</th><td>${value}</td></tr>`)}</table>`;
}
