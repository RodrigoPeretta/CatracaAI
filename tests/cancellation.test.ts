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
      expect(body).not.toContain(`action="${url}`);
    }
    expect(attempts.map((r) => r.statusCode)).toEqual([409, 409, 409, 409]);
    expect(await snapshot()).toEqual(before);
  });
});
