import { pool, query } from '../../shared/db.ts';
import type { Tx } from '../../shared/db.ts';
import type { Event } from '../events/events.ts';

export type TicketStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'refunded';

export type Ticket = {
  id: string;
  eventId: string;
  code: string;
  status: TicketStatus;
  paidCents: number;
  checkedInAt: Date | null;
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  pending: 'pendente',
  confirmed: 'confirmado',
  declined: 'recusado',
  cancelled: 'cancelado',
  refunded: 'estornado',
};

export const TICKET_COLUMNS = `tickets.id, tickets.event_id AS "eventId", tickets.code, tickets.status,
  tickets.paid_cents AS "paidCents", tickets.checked_in_at AS "checkedInAt"`;

// Vagas ocupadas (R05).
const OCCUPIES_SEAT = `status IN ('pending', 'confirmed')`;

export async function findTicket(id: string): Promise<Ticket | null> {
  if (!/^tkt_[0-9a-f]+$/.test(id)) return null;
  return (await query<Ticket>(`SELECT ${TICKET_COLUMNS} FROM tickets WHERE id = $1`, [id]))[0] ?? null;
}

/** Passe a transação para ler sob a trava do evento. */
export async function findTicketByCode(code: string, db: Tx | typeof pool = pool): Promise<Ticket | null> {
  if (!/^[A-Z0-9]+$/.test(code)) return null;
  const { rows } = await db.query<Ticket>(`SELECT ${TICKET_COLUMNS} FROM tickets WHERE code = $1`, [code]);
  return rows[0] ?? null;
}

export async function listBuyerTickets(userId: string): Promise<(Ticket & { eventName: string; startsAt: Date })[]> {
  return query(
    `SELECT ${TICKET_COLUMNS}, events.name AS "eventName", events.starts_at AS "startsAt"
     FROM tickets JOIN events ON events.id = tickets.event_id
     WHERE buyer_user_id = $1 ORDER BY tickets.created_at DESC`,
    [userId],
  );
}

/** Chame com o evento travado: só assim a contagem continua valendo até o fim da transação. */
export async function countOccupiedSeats(tx: Tx, eventId: string): Promise<number> {
  const { rows } = await tx.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM tickets WHERE event_id = $1 AND ${OCCUPIES_SEAT}`,
    [eventId],
  );
  return rows[0]!.n;
}

/** Vagas disponíveis (R05) de cada evento, pelo id. */
export async function availableSeats(events: Event[]): Promise<Map<string, number>> {
  const rows = await query<{ id: string; n: number }>(
    `SELECT event_id AS id, count(*)::int AS n FROM tickets WHERE event_id = ANY($1) AND ${OCCUPIES_SEAT} GROUP BY event_id`,
    [events.map((e) => e.id)],
  );
  const occupied = new Map(rows.map((r) => [r.id, r.n]));
  return new Map(
    events.map((e) => [e.id, e.status === 'cancelled' ? 0 : Math.max(0, e.capacity - (occupied.get(e.id) ?? 0))]),
  );
}

export async function availableSeatsOf(event: Event): Promise<number> {
  return (await availableSeats([event])).get(event.id)!;
}
