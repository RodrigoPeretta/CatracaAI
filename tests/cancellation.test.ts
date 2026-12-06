import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { cancelEvent } from '../src/modules/cancellation/operations.ts';
import { settleDueTickets } from '../src/modules/gateway/worker.ts';
import { pool, query } from '../src/shared/db.ts';
import { Browser, buy, CARD, createEvent, createPublishedEvent, ORGANIZER_A, settle, ticketsOf } from './helpers.ts';

let app: FastifyInstance;
let a: Browser;
let participant: Browser;

beforeAll(async () => {
  app = await buildApp();
  a = await new Browser(app).login(ORGANIZER_A);
  participant = await new Browser(app).signup();
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

const statuses = async (eventId: string) => (await ticketsOf(eventId)).map((t) => t.status);

const eventStatus = async (eventId: string) =>
  (await query<{ status: string }>('SELECT status FROM events WHERE id = $1', [eventId]))[0]!.status;

/** Evento com um ingresso confirmado, um recusado e um pendente, nesta ordem. */
async function eventWithTickets(overrides: Record<string, string> = {}): Promise<string> {
  const id = await createPublishedEvent(a, overrides);
  await buy(participant, id, CARD.approved);
  await buy(participant, id, CARD.declined);
  await settle(id);
  await buy(participant, id, CARD.slowApproved);
  expect(await statuses(id)).toEqual(['confirmed', 'declined', 'pending']);
  return id;
}

describe('F06 operação de cancelamento', () => {
  it('estorna confirmado, cancela pendente e não muda recusado nem outro evento (R11)', async () => {
    const id = await eventWithTickets();
    const other = await eventWithTickets();
    expect(await cancelEvent(id)).toBeNull();
    expect(await eventStatus(id)).toBe('cancelled');
    expect(await statuses(id)).toEqual(['refunded', 'declined', 'cancelled']);
    expect(await eventStatus(other)).toBe('published');
    expect(await statuses(other)).toEqual(['confirmed', 'declined', 'pending']);
  });

  it('recusa rascunho e já cancelado (R11)', async () => {
    const id = await createEvent(a);
    expect(await cancelEvent(id)).toBe('Só um evento publicado pode ser cancelado');
    expect(await eventStatus(id)).toBe('draft');
    await a.post(`/organizer/events/${id}/publish`);
    expect(await cancelEvent(id)).toBeNull();
    expect(await cancelEvent(id)).toBe('Só um evento publicado pode ser cancelado');
    expect(await eventStatus(id)).toBe('cancelled');
  });

  it('preserva a marca de check-in no estorno', async () => {
    const id = await eventWithTickets();
    await query(`UPDATE tickets SET checked_in_at = now() WHERE event_id = $1 AND status = 'confirmed'`, [id]);
    const before = (await ticketsOf(id))[0]!.checked_in_at;
    expect(before).not.toBeNull();
    await cancelEvent(id);
    expect((await ticketsOf(id))[0]).toMatchObject({ status: 'refunded', checked_in_at: before });
  });

  it('a resposta tardia do gateway não muda nada (R11)', async () => {
    const id = await createPublishedEvent(a);
    await buy(participant, id, CARD.slowApproved);
    await buy(participant, id, CARD.slowDeclined);
    await cancelEvent(id);
    await settle(id);
    await settleDueTickets();
    expect(await statuses(id)).toEqual(['cancelled', 'cancelled']);
  });
});
