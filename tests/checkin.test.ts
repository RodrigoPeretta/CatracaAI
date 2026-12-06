import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { decideCheckIn } from '../src/modules/checkin/decision.ts';
import { checkIn } from '../src/modules/checkin/operation.ts';
import type { Ticket } from '../src/modules/tickets/tickets.ts';
import { pool, query } from '../src/shared/db.ts';
import { Browser, buy, CARD, createPublishedEvent, ORGANIZER_A, settle, ticketsOf } from './helpers.ts';

let app: FastifyInstance;
let organizer: Browser;
let participant: Browser;

beforeAll(async () => {
  app = await buildApp();
  organizer = await new Browser(app).login(ORGANIZER_A);
  participant = await new Browser(app).signup();
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

/** Evento publicado com um ingresso de cada cartão, já respondido pelo gateway. Devolve os códigos. */
async function eventWith(...cards: string[]): Promise<{ id: string; codes: string[] }> {
  const id = await createPublishedEvent(organizer);
  for (const card of cards) await buy(participant, id, card);
  await settle(id);
  return { id, codes: (await ticketsOf(id)).map((t) => t.code) };
}

/** Mesmo efeito do cancelamento (F06): confirmados estornados, pendentes cancelados e a marca de check-in preservada. */
const CANCEL_TICKETS = `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END
  WHERE event_id = $1 AND status IN ('confirmed', 'pending')`;
const CANCEL_EVENT = `UPDATE events SET status = 'cancelled' WHERE id = $1`;

async function simulateCancellation(eventId: string): Promise<void> {
  await query(CANCEL_EVENT, [eventId]);
  await query(CANCEL_TICKETS, [eventId]);
}

const marks = async (eventId: string) => (await ticketsOf(eventId)).map((t) => t.checked_in_at !== null);

describe('F05 decisão (R10)', () => {
  const published = { id: 'evt_1', status: 'published' } as const;
  const cancelled = { id: 'evt_1', status: 'cancelled' } as const;
  const ticket = (changes: Partial<Ticket> = {}): Ticket => ({
    id: 'tkt_1',
    eventId: 'evt_1',
    code: 'ABCDEFGH',
    status: 'confirmed',
    paidCents: 10000,
    checkedInAt: null,
    ...changes,
  });
  const used = { checkedInAt: new Date() };

  it('cada situação tem a mensagem exata', () => {
    expect(decideCheckIn(published, null)).toBe('Ingresso inválido para este evento');
    expect(decideCheckIn(published, ticket({ eventId: 'evt_2' }))).toBe('Ingresso inválido para este evento');
    expect(decideCheckIn(cancelled, ticket())).toBe('Evento cancelado');
    for (const status of ['pending', 'declined', 'cancelled', 'refunded'] as const) {
      expect(decideCheckIn(published, ticket({ status })), status).toBe('Ingresso não confirmado');
    }
    expect(decideCheckIn(published, ticket(used))).toBe('Ingresso já utilizado');
    expect(decideCheckIn(published, ticket())).toBe('Entrada liberada');
  });

  it('com mais de uma situação verdadeira, vale a primeira', () => {
    const foreign = ticket({ eventId: 'evt_2', status: 'declined', ...used });
    expect(decideCheckIn(cancelled, null)).toBe('Ingresso inválido para este evento');
    expect(decideCheckIn(cancelled, foreign)).toBe('Ingresso inválido para este evento');
    expect(decideCheckIn(published, foreign)).toBe('Ingresso inválido para este evento');
    for (const status of ['confirmed', 'pending', 'declined', 'cancelled', 'refunded'] as const) {
      expect(decideCheckIn(cancelled, ticket({ status, ...used })), status).toBe('Evento cancelado');
    }
    expect(decideCheckIn(published, ticket({ status: 'refunded', ...used }))).toBe('Ingresso não confirmado');
  });
});

describe('F05 operação', () => {
  it('só a entrada liberada marca o ingresso, e a marca não muda depois', async () => {
    const { id, codes } = await eventWith(CARD.declined, CARD.approved);
    const [declined, confirmed] = codes as [string, string];
    await buy(participant, id, CARD.slowApproved);
    const pending = (await ticketsOf(id))[2]!.code;

    expect(await checkIn(id, 'ZZZZZZZZ')).toBe('Ingresso inválido para este evento');
    expect(await checkIn(id, declined)).toBe('Ingresso não confirmado');
    expect(await checkIn(id, pending)).toBe('Ingresso não confirmado');
    expect(await marks(id)).toEqual([false, false, false]);

    expect(await checkIn(id, confirmed)).toBe('Entrada liberada');
    const before = await ticketsOf(id);
    expect(before.map((t) => t.checked_in_at !== null)).toEqual([false, true, false]);
    expect(await checkIn(id, confirmed)).toBe('Ingresso já utilizado');
    expect(await ticketsOf(id)).toEqual(before);
  });

  it('em evento cancelado, responde pela ordem de R10 e não marca nada (X15)', async () => {
    const { id, codes } = await eventWith(CARD.approved, CARD.approved, CARD.declined);
    const other = await eventWith(CARD.approved);
    const [unused, used, declined] = codes as [string, string, string];
    await checkIn(id, used);
    await simulateCancellation(id);

    for (const code of [unused, used, declined]) expect(await checkIn(id, code)).toBe('Evento cancelado');
    expect(await checkIn(id, other.codes[0]!)).toBe('Ingresso inválido para este evento');
    expect(await checkIn(id, 'ZZZZZZZZ')).toBe('Ingresso inválido para este evento');
    expect(await marks(id)).toEqual([false, true, false]);
    expect(await marks(other.id)).toEqual([false]);
  });
});
