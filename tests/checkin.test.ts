import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { CHECK_IN, decideCheckIn } from '../src/modules/checkin/decision.ts';
import { checkIn } from '../src/modules/checkin/operation.ts';
import { lockEvent } from '../src/modules/events/events.ts';
import type { Ticket } from '../src/modules/tickets/tickets.ts';
import { pool, query, withTransaction } from '../src/shared/db.ts';
import type { Tx } from '../src/shared/db.ts';
import { Browser, buy, CARD, createPublishedEvent, ORGANIZER_A, ORGANIZER_B, settle, ticketsOf } from './helpers.ts';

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

describe('F05 página de gestão', () => {
  const submit = (browser: Browser, eventId: string, code: string) =>
    browser.post(`/organizer/events/${eventId}/check-in`, { code });
  const statusOf = (body: string) => /<p role="status">(.*?)<\/p>/.exec(body)?.[1];

  it('responde 200 com a página de gestão e a mensagem; ignora espaços e caixa', async () => {
    const { id, codes } = await eventWith(CARD.approved);
    const first = await submit(organizer, id, `  ${codes[0]!.toLowerCase()} `);
    expect([first.statusCode, statusOf(first.body)]).toEqual([200, 'Entrada liberada']);
    expect(first.body).toContain('Dados do evento');
    expect(first.body).toContain(`action="/organizer/events/${id}/check-in"`);
    expect(statusOf((await submit(organizer, id, codes[0]!)).body)).toBe('Ingresso já utilizado');
  });

  it('código vazio, ausente ou estranho é inexistente', async () => {
    const { id } = await eventWith(CARD.approved);
    for (const code of ['', '   ', 'ZZZZZZZZ', "' OR 1=1 --", '\0', 'ç'.repeat(500)]) {
      const response = await submit(organizer, id, code);
      expect([response.statusCode, statusOf(response.body)], code).toEqual([200, 'Ingresso inválido para este evento']);
    }
    const missing = await organizer.post(`/organizer/events/${id}/check-in`);
    expect(statusOf(missing.body)).toBe('Ingresso inválido para este evento');
  });

  it('a página sem resultado não contém nenhuma das mensagens', async () => {
    const { id } = await eventWith();
    const { body } = await organizer.get(`/organizer/events/${id}`);
    for (const message of Object.values(CHECK_IN)) expect(body).not.toContain(message);
  });

  it('o campo continua na página do evento cancelado (X15)', async () => {
    const { id, codes } = await eventWith(CARD.approved);
    const other = await eventWith(CARD.approved);
    await simulateCancellation(id);
    expect((await organizer.get(`/organizer/events/${id}`)).body).toContain('name="code"');
    expect(statusOf((await submit(organizer, id, codes[0]!)).body)).toBe('Evento cancelado');
    expect(statusOf((await submit(organizer, id, other.codes[0]!)).body)).toBe('Ingresso inválido para este evento');
  });

  it('só o dono faz check-in, e o código vale só no próprio evento (X09)', async () => {
    const { id, codes } = await eventWith(CARD.approved);
    const other = await eventWith(CARD.approved);
    const code = codes[0]!;
    const organizerB = await new Browser(app).login(ORGANIZER_B);
    expect((await submit(organizerB, id, code)).statusCode).toBe(404);
    expect((await submit(organizer, 'evt_0', code)).statusCode).toBe(404);
    expect((await submit(participant, id, code)).statusCode).toBe(403);
    const visitor = await submit(new Browser(app), id, code);
    expect([visitor.statusCode, visitor.headers.location]).toEqual([303, '/login']);
    expect(statusOf((await submit(organizer, other.id, code)).body)).toBe('Ingresso inválido para este evento');
    expect(await marks(id)).toEqual([false]);
    expect(statusOf((await submit(organizer, id, code)).body)).toBe('Entrada liberada');
  });
});

describe('F05 simultaneidade', () => {
  it('10 check-ins do mesmo código liberam uma entrada só, em 10 rodadas (F05-A3)', async () => {
    for (let round = 0; round < 10; round++) {
      const { id, codes } = await eventWith(CARD.approved);
      const url = `/organizer/events/${id}/check-in`;
      const pages = await Promise.all(Array.from({ length: 10 }, () => organizer.post(url, { code: codes[0]! })));
      const count = (message: string) => pages.filter((p) => p.body.includes(message)).length;
      expect([count('Entrada liberada'), count('Ingresso já utilizado')]).toEqual([1, 9]);
    }
  });

  /** Segura a trava do evento, espera o check-in parar nela, aplica `change` e solta. */
  async function checkInDuring(eventId: string, code: string, change: (tx: Tx) => Promise<unknown>) {
    let result!: ReturnType<typeof checkIn>;
    await withTransaction(async (tx) => {
      await lockEvent(tx, eventId);
      const { rows } = await tx.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      result = checkIn(eventId, code);
      const waiting = 'SELECT pid FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))';
      await expect.poll(async () => (await query(waiting, [rows[0]!.pid])).length, { timeout: 3_000 }).toBe(1);
      await change(tx);
    });
    return result;
  }

  it('cancelamento em andamento: o check-in espera e responde evento cancelado', async () => {
    const { id, codes } = await eventWith(CARD.approved);
    const message = await checkInDuring(id, codes[0]!, async (tx) => {
      await tx.query(CANCEL_EVENT, [id]);
      await tx.query(CANCEL_TICKETS, [id]);
    });
    expect(message).toBe('Evento cancelado');
    expect(await marks(id)).toEqual([false]);
  });

  it('o ingresso é lido depois da trava', async () => {
    const { id, codes } = await eventWith(CARD.approved);
    const message = await checkInDuring(id, codes[0]!, (tx) =>
      tx.query('UPDATE tickets SET checked_in_at = now() WHERE event_id = $1', [id]),
    );
    expect(message).toBe('Ingresso já utilizado');
  });
});
