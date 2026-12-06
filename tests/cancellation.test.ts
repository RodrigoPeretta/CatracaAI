import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { cancelEvent } from '../src/modules/cancellation/operations.ts';
import { settleDueTickets } from '../src/modules/gateway/worker.ts';
import { pool, query } from '../src/shared/db.ts';
import {
  Browser,
  buy,
  CARD,
  createEvent,
  createPublishedEvent,
  eventFields,
  ORGANIZER_A,
  ORGANIZER_B,
  settle,
  ticketsOf,
} from './helpers.ts';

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

describe('F06 página de gestão', () => {
  const url = (id: string) => `/organizer/events/${id}`;

  it('o dono cancela publicado; rascunho e já cancelado dão 409 (R11)', async () => {
    const id = await createEvent(a);
    const draft = await a.post(`${url(id)}/cancel`);
    expect(draft.statusCode).toBe(409);
    expect(draft.body).toContain('Só um evento publicado pode ser cancelado');

    await a.post(`${url(id)}/publish`);
    const done = await a.post(`${url(id)}/cancel`);
    expect([done.statusCode, done.headers.location]).toEqual([303, url(id)]);
    expect((await a.get(url(id))).body).toContain('<strong>cancelado</strong>');

    const again = await a.post(`${url(id)}/cancel`);
    expect(again.statusCode).toBe(409);
    expect(again.body).toContain('Só um evento publicado pode ser cancelado');
  });

  it('o botão só aparece em evento publicado', async () => {
    const id = await createEvent(a);
    const button = `<form method="post" action="${url(id)}/cancel"><button>`;
    expect((await a.get(url(id))).body).not.toContain(button);
    await a.post(`${url(id)}/publish`);
    expect((await a.get(url(id))).body).toContain(button);
    await a.post(`${url(id)}/cancel`);
    expect((await a.get(url(id))).body).not.toContain(button);
  });

  it('o evento cancelado sai da vitrine e não aceita compra (R02, R11)', async () => {
    const fields = eventFields();
    const id = await createPublishedEvent(a, fields);
    expect((await participant.get('/')).body).toContain(fields.name);
    await a.post(`${url(id)}/cancel`);
    expect((await participant.get('/')).body).not.toContain(fields.name);
    expect((await participant.get(`/events/${id}`)).statusCode).toBe(404);
    expect((await buy(participant, id)).statusCode).toBe(404);
    expect(await ticketsOf(id)).toEqual([]);
  });

  it('só o dono cancela (R13)', async () => {
    const fields = eventFields();
    const id = await eventWithTickets(fields);
    const b = await new Browser(app).login(ORGANIZER_B);
    const other = await b.post(`${url(id)}/cancel`);
    expect(other.statusCode).toBe(404);
    expect(other.body).not.toContain(fields.name);
    expect((await participant.post(`${url(id)}/cancel`)).statusCode).toBe(403);
    const visitor = await new Browser(app).post(`${url(id)}/cancel`);
    expect([visitor.statusCode, visitor.headers.location]).toEqual([303, '/login']);
    expect((await a.post(`${url('evt_0')}/cancel`)).statusCode).toBe(404);
    expect(await eventStatus(id)).toBe('published');
    expect(await statuses(id)).toEqual(['confirmed', 'declined', 'pending']);
  });

  it('Meus ingressos mostra estornado, recusado e cancelado', async () => {
    const id = await eventWithTickets();
    await a.post(`${url(id)}/cancel`);
    const rows = (await participant.get('/my-tickets')).body.split('<tr>');
    const labels = ['estornado', 'recusado', 'cancelado'];
    for (const [i, ticket] of (await ticketsOf(id)).entries()) {
      expect(rows.find((r) => r.includes(ticket.code))).toContain(`<td>${labels[i]}</td>`);
    }
  });
});

describe('F06 bloqueios do evento cancelado', () => {
  it('recusa edição e publicação, mesmo de formulário aberto antes do cancelamento (R11)', async () => {
    const fields = eventFields();
    const id = await createPublishedEvent(a, fields);
    const url = `/organizer/events/${id}`;
    expect((await a.get(url)).body).toContain('name="capacity"');
    await a.post(`${url}/cancel`);

    const snapshot = () => query('SELECT * FROM events WHERE id = $1', [id]);
    const before = await snapshot();
    const attempts = [
      await a.post(url, { ...fields, name: 'Nome novo', capacity: '50' }),
      await a.post(url, {}),
      await a.post(`${url}/publish`),
      await a.post(`${url}/cancel`),
    ];
    for (const { body } of [...attempts, await a.get(url)]) {
      expect(body).toContain('<strong>cancelado</strong>');
      expect(body).not.toContain('name="capacity"');
      // O formulário do check-in continua: a resposta dele em evento cancelado é de R10.
      for (const action of ['', '/publish', '/cancel']) expect(body).not.toContain(`action="${url}${action}"`);
    }
    expect(attempts.map((r) => r.statusCode)).toEqual([409, 409, 409, 409]);
    expect(await snapshot()).toEqual(before);
  });
});

describe('F06 concorrência', () => {
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  /** Trava um ingresso em outra transação, como faria o worker, com o status dado. Devolve a conexão aberta. */
  async function holdTicket(ticketId: string, status: string) {
    const tx = await pool.connect();
    await tx.query('BEGIN');
    const { rows } = await tx.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    await tx.query('UPDATE tickets SET status = $1 WHERE id = $2', [status, ticketId]);
    return {
      /** Espera até que outra transação esteja parada nesta. */
      blocking: () =>
        expect
          .poll(() => query('SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [rows[0]!.pid]), {
            timeout: 5_000,
          })
          .toHaveLength(1),
      commit: async () => {
        await tx.query('COMMIT');
        tx.release();
      },
    };
  }

  it('gateway que responde no mesmo instante: o confirmado é estornado, e o recusado fica (R11)', async () => {
    for (const [answer, final] of [['confirmed', 'refunded'], ['declined', 'declined']] as const) {
      const id = await createPublishedEvent(a);
      await buy(participant, id);
      const gateway = await holdTicket((await ticketsOf(id))[0]!.id, answer);
      const cancelling = cancelEvent(id);
      await gateway.blocking(); // o UPDATE do cancelamento já viu a linha pendente e espera por ela
      await gateway.commit();
      expect(await cancelling).toBeNull();
      expect(await statuses(id)).toEqual([final]);
    }
  });

  it('o worker não espera pelo cancelamento em andamento, e a compra espera e é recusada', async () => {
    const id = await createPublishedEvent(a);
    await buy(participant, id);
    await buy(participant, id);
    const [first, second] = await ticketsOf(id);
    await query('UPDATE tickets SET gateway_due_at = now() WHERE event_id = $1', [id]);
    // O cancelamento trava o primeiro ingresso e para no segundo.
    const other = await holdTicket(second!.id, 'pending');
    const cancelling = cancelEvent(id);
    await other.blocking();
    const buying = buy(participant, id);
    await settleDueTickets();
    expect(await statuses(id)).toEqual(['pending', 'pending']);
    await other.commit();
    expect(await cancelling).toBeNull();
    expect((await buying).statusCode).toBe(404);
    await settleDueTickets();
    expect((await ticketsOf(id)).map((t) => [t.id, t.status])).toEqual([[first!.id, 'cancelled'], [second!.id, 'cancelled']]);
  });

  it('cancelamentos simultâneos: só um vale', async () => {
    const id = await eventWithTickets();
    const responses = await Promise.all(Array.from({ length: 8 }, () => a.post(`/organizer/events/${id}/cancel`)));
    expect(responses.map((r) => r.statusCode).sort()).toEqual([303, ...Array<number>(7).fill(409)]);
    expect(await statuses(id)).toEqual(['refunded', 'declined', 'cancelled']);
  });

  it('compras, gateway e cancelamento ao mesmo tempo, em 30 eventos, não deixam pendente nem confirmado (X13)', async () => {
    const seen = new Set<string>();
    const cards = [CARD.approved, CARD.declined];

    async function race(cancelAfterMs: number) {
      const id = await createPublishedEvent(a, { capacity: '100' });
      const buyMany = (n: number) => Array.from({ length: n }, (_, i) => buy(participant, id, cards[i % 2]));
      await Promise.all(buyMany(20));
      // As respostas do gateway vencem espalhadas em 60 ms, em volta do cancelamento.
      await query(
        `UPDATE tickets SET gateway_due_at = clock_timestamp() + random() * interval '60 milliseconds' WHERE event_id = $1`,
        [id],
      );
      const before = buyMany(15);
      const cancelling = sleep(cancelAfterMs).then(() => a.post(`/organizer/events/${id}/cancel`));
      const after = sleep(cancelAfterMs).then(() => Promise.all(buyMany(15)));
      const codes = [...(await Promise.all(before)), ...(await after)].map((r) => r.statusCode);
      expect((await cancelling).statusCode).toBe(303);

      for (const code of codes) expect([303, 404]).toContain(code);
      const final = await statuses(id);
      expect(final).toHaveLength(20 + codes.filter((c) => c === 303).length);
      for (const status of final) expect(['refunded', 'cancelled', 'declined']).toContain(status);
      const wrong = `SELECT id FROM tickets WHERE event_id = $1 AND status = 'refunded' AND gateway_outcome = 'declined'`;
      expect(await query(wrong, [id])).toEqual([]);

      await settle(id); // respostas tardias
      expect(await statuses(id)).toEqual(final);
      for (const value of [...codes, ...final]) seen.add(String(value));
    }

    for (let round = 0; round < 10; round++) {
      let running = true;
      const worker = (async () => {
        while (running) {
          await settleDueTickets();
          await sleep(2);
        }
      })();
      try {
        await Promise.all([0, 15, 30].map((ms) => race(ms + round * 3)));
      } finally {
        running = false;
        await worker;
      }
    }
    // Garante que a corrida aconteceu: compras aceitas e recusadas, e os três destinos de ingresso.
    expect([...seen].sort()).toEqual(['303', '404', 'cancelled', 'declined', 'refunded']);
  });
});
