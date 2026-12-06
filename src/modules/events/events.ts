import { query } from '../../shared/db.ts';
import type { Tx } from '../../shared/db.ts';
import { notFound } from '../../shared/errors.ts';
import { newId } from '../../shared/ids.ts';

export type EventStatus = 'draft' | 'published' | 'cancelled';

export type EventInput = { name: string; venue: string; startsAt: Date; capacity: number; priceCents: number };

export type Event = EventInput & { id: string; organizerId: string; status: EventStatus };

const SELECT = `SELECT id, organizer_id AS "organizerId", name, venue, starts_at AS "startsAt",
  capacity, price_cents AS "priceCents", status FROM events`;

// "À venda" (R02) é exatamente o estado publicado: o cancelado é outro estado.
const ON_SALE = `status = 'published'`;

const values = (input: EventInput) => [input.name, input.venue, input.startsAt, input.capacity, input.priceCents];

// Um id fora do formato não existe. Evita levar ao banco texto que ele recusaria.
const isEventId = (id: string) => /^evt_[0-9a-f]+$/.test(id);

export async function createEvent(organizerId: string, input: EventInput): Promise<string> {
  const id = newId('evt');
  await query(
    `INSERT INTO events (name, venue, starts_at, capacity, price_cents, id, organizer_id) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [...values(input), id, organizerId],
  );
  return id;
}

export async function findEvent(id: string): Promise<Event | null> {
  if (!isEventId(id)) return null;
  return (await query<Event>(`${SELECT} WHERE id = $1`, [id]))[0] ?? null;
}

export async function findEventOnSale(id: string): Promise<Event | null> {
  if (!isEventId(id)) return null;
  return (await query<Event>(`${SELECT} WHERE id = $1 AND ${ON_SALE}`, [id]))[0] ?? null;
}

export async function listEventsOnSale(): Promise<Event[]> {
  return query<Event>(`${SELECT} WHERE ${ON_SALE} ORDER BY starts_at, id`);
}

export async function listOrganizerEvents(organizerId: string): Promise<Event[]> {
  return query<Event>(`${SELECT} WHERE organizer_id = $1 ORDER BY created_at DESC, id`, [organizerId]);
}

/** A linha do evento é a trava de compra, edição, publicação, cancelamento e check-in (docs/arquitetura.md). */
export async function lockEvent(tx: Tx, id: string): Promise<Event> {
  const event = await tryLockEvent(tx, id);
  if (!event) throw notFound();
  return event;
}

/** Como lockEvent, mas devolve null se o evento não existe. */
export async function tryLockEvent(tx: Tx, id: string): Promise<Event | null> {
  if (!isEventId(id)) return null;
  const { rows } = await tx.query<Event>(`${SELECT} WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0] ?? null;
}

export async function updateEvent(tx: Tx, id: string, input: EventInput): Promise<void> {
  await tx.query(
    'UPDATE events SET name = $1, venue = $2, starts_at = $3, capacity = $4, price_cents = $5 WHERE id = $6',
    [...values(input), id],
  );
}

export async function setEventStatus(tx: Tx, id: string, status: EventStatus): Promise<void> {
  await tx.query('UPDATE events SET status = $1 WHERE id = $2', [status, id]);
}
