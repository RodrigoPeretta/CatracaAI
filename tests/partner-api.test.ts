import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { pool, query } from '../src/shared/db.ts';
import { Browser, buy, CARD, createEvent, createPublishedEvent, eventFields, ORGANIZER_A, settle, ticketsOf } from './helpers.ts';

const KEY = 'catraca-parceiro-dev';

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

type Call = { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; key?: string | null; payload?: string; contentType?: string };

/** Chama a API e devolve o status e o corpo. Toda resposta, inclusive de erro, precisa ser JSON. */
async function call(path: string, { method = 'GET', key = KEY, payload, contentType }: Call = {}) {
  const headers: Record<string, string> = {};
  if (key !== null) headers['x-api-key'] = key;
  if (contentType !== undefined) headers['content-type'] = contentType;
  const response = await app.inject({ method, url: `/api/partner${path}`, headers, payload });
  expect(response.headers['content-type'], path).toBe('application/json; charset=utf-8');
  return [response.statusCode, response.json()] as const;
}

const error = (status: number, code: string) => [status, { error: code }];

describe('F04 chave e erros', () => {
  it('sem chave ou com chave errada, 401 antes de qualquer outra verificação', async () => {
    const calls: [string, Call][] = [
      ['/events', {}],
      ['/tickets/tkt_00', {}],
      ['/tickets/%ZZ', {}],
      [`/tickets/${'a'.repeat(500)}`, {}],
      ['/tickets/tkt_00', { method: 'DELETE' }],
      ['/nada', {}],
      ['', {}],
      ['/events/evt_00/purchases', { method: 'POST' }],
      ['/events/evt_00/purchases', { method: 'POST', payload: '{', contentType: 'application/json' }],
      ['/events/evt_00/purchases', { method: 'POST', payload: '<a/>', contentType: 'text/xml' }],
      ['/events/evt_00/purchases', { method: 'POST', payload: 'x', contentType: 'invalido' }],
      ['/events/%ZZ/purchases', { method: 'POST', payload: '{', contentType: 'application/json' }],
    ];
    for (const [path, options] of calls) {
      for (const key of [null, '', 'errada', `${KEY}x`, KEY.toUpperCase()]) {
        expect(await call(path, { ...options, key }), `${path} ${key}`).toEqual(error(401, 'unauthorized'));
      }
    }
  });

  it('com a chave, caminho ou método desconhecido responde 404 em JSON', async () => {
    expect(await call('/nada')).toEqual(error(404, 'not_found'));
    expect(await call('/tickets/tkt_00', { method: 'DELETE' })).toEqual(error(404, 'not_found'));
  });

  it('a área web continua respondendo em HTML', async () => {
    for (const url of ['/nada', `/events/${'a'.repeat(500)}`]) {
      const response = await app.inject({ url });
      expect([response.statusCode, response.headers['content-type']]).toEqual([404, 'text/html; charset=utf-8']);
    }
  });
});

type ListedEvent = { id: string; availableSeats: number };

/** O evento na listagem, ou undefined se não está nela. */
async function listed(eventId: string): Promise<ListedEvent | undefined> {
  const [status, events] = await call('/events');
  expect(status).toBe(200);
  return (events as ListedEvent[]).find((e) => e.id === eventId);
}

const seatsOf = async (eventId: string) => (await listed(eventId))?.availableSeats;

const cancel = (eventId: string) => query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [eventId]);

describe('F04 listagem', () => {
  it('traz só os cinco campos do contrato, e só de evento à venda (R02)', async () => {
    const fields = eventFields({ capacity: '2', price: '100,00' });
    const id = await createEvent(organizer, fields);
    expect(await listed(id)).toBeUndefined();

    await organizer.post(`/organizer/events/${id}/publish`);
    expect(await listed(id)).toEqual({
      id,
      name: fields.name,
      startsAt: `${fields.startsAt}:00-03:00`,
      priceCents: 10000,
      availableSeats: 2,
    });

    await cancel(id);
    expect(await listed(id)).toBeUndefined();
  });

  it('a venda da vitrine reduz as vagas, e a recusa as devolve (R05)', async () => {
    const id = await createPublishedEvent(organizer, { capacity: '2' });
    await buy(participant, id, CARD.slowDeclined);
    expect(await seatsOf(id)).toBe(1);
    await settle(id);
    expect(await seatsOf(id)).toBe(2);
  });
});

const purchaseBody = (cardNumber = CARD.approved) => JSON.stringify({ buyerEmail: 'ana@example.com', cardNumber });

function purchase(eventId: string, payload?: string, contentType = 'application/json') {
  return call(`/events/${eventId}/purchases`, { method: 'POST', payload: payload ?? purchaseBody(), contentType });
}

describe('F04 compra', () => {
  it('responde 202 com o ingresso pendente, sem vínculo com conta (R06)', async () => {
    const id = await createPublishedEvent(organizer);
    const [status, body] = await purchase(id);
    const [ticket] = await ticketsOf(id);
    expect([status, body]).toEqual([202, { ticketId: ticket!.id, code: ticket!.code, status: 'pending' }]);
    expect(await query('SELECT buyer_user_id, buyer_email FROM tickets WHERE event_id = $1', [id])).toEqual([
      { buyer_user_id: null, buyer_email: 'ana@example.com' },
    ]);
  });

  it('corpo inválido responde 422, antes do 404 e do 409, e não cria ingresso', async () => {
    const onSale = await createPublishedEvent(organizer);
    const soldOut = await createPublishedEvent(organizer, { capacity: '1' });
    await purchase(soldOut);

    const email = 'ana@example.com';
    const cardNumber = CARD.approved;
    const json = [
      {},
      [],
      null,
      'texto',
      42,
      true,
      { cardNumber },
      { buyerEmail: email },
      { buyerEmail: null, cardNumber },
      { buyerEmail: '', cardNumber },
      { buyerEmail: 'ana', cardNumber },
      { buyerEmail: 'ana@', cardNumber },
      { buyerEmail: ' ana@example.com', cardNumber },
      { buyerEmail: 'a\0na@example.com', cardNumber },
      { buyerEmail: [email], cardNumber },
      { buyerEmail: email, cardNumber: '123' },
      { buyerEmail: email, cardNumber: Number(cardNumber) },
      { buyerEmail: email, cardNumber: [cardNumber] },
      { buyerEmail: email, cardNumber: `${cardNumber}\n` },
    ].map((body) => [JSON.stringify(body), 'application/json']);
    const raw = [
      ['{', 'application/json'],
      ['', 'application/json'],
      ['{"__proto__":{}}', 'application/json'],
      [`{"buyerEmail":"${'a'.repeat(2 * 1024 * 1024)}"}`, 'application/json'],
      [purchaseBody(), 'text/plain'],
      [purchaseBody(), 'text/xml'],
      [purchaseBody(), 'invalido'],
      [purchaseBody(), ''],
      [new URLSearchParams({ buyerEmail: email, cardNumber }).toString(), 'application/x-www-form-urlencoded'],
    ];
    for (const eventId of ['evt_00', '%ZZ', 'a'.repeat(500), onSale, soldOut]) {
      for (const [payload, contentType] of [...json, ...raw]) {
        const label = `${eventId} ${contentType} ${payload!.slice(0, 80)}`;
        expect(await purchase(eventId, payload, contentType), label).toEqual(error(422, 'invalid_request'));
      }
      const noBody = await call(`/events/${eventId}/purchases`, { method: 'POST' });
      expect(noBody, eventId).toEqual(error(422, 'invalid_request'));
    }
    expect(await ticketsOf(onSale)).toEqual([]);
  });

  it('evento inexistente, em rascunho ou cancelado responde 404 (R02)', async () => {
    const draft = await createEvent(organizer);
    // Esgotado e cancelado: o 404 vem antes do 409.
    const cancelled = await createPublishedEvent(organizer, { capacity: '1' });
    await purchase(cancelled);
    await cancel(cancelled);
    for (const id of ['evt_00', '%00', '%ZZ', 'a'.repeat(500), draft, cancelled]) {
      expect(await purchase(id), id).toEqual(error(404, 'event_not_available'));
    }
  });

  it('a vitrine e a API disputam as mesmas vagas (R05, R07)', async () => {
    const id = await createPublishedEvent(organizer, { capacity: '2' });
    await buy(participant, id);
    expect(await seatsOf(id)).toBe(1);
    expect((await purchase(id, purchaseBody(CARD.declined)))[0]).toBe(202);
    expect(await seatsOf(id)).toBe(0);
    expect(await purchase(id)).toEqual(error(409, 'sold_out'));
    expect((await participant.get(`/events/${id}`)).body).toContain('Ingressos esgotados');
    expect((await buy(participant, id)).statusCode).toBe(409);

    await settle(id); // a recusa devolve a vaga
    expect(await seatsOf(id)).toBe(1);
  });
});

describe('F04 consulta', () => {
  it('mostra a resposta do gateway, de ingresso de qualquer canal (R08)', async () => {
    const id = await createPublishedEvent(organizer);
    await purchase(id, purchaseBody(CARD.approved));
    await purchase(id, purchaseBody(CARD.declined));
    await buy(participant, id, CARD.approved);
    const tickets = await ticketsOf(id);
    const expectStatuses = async (statuses: string[]) => {
      for (const [i, t] of tickets.entries()) {
        const body = { ticketId: t.id, code: t.code, eventId: id, status: statuses[i], checkedIn: false };
        expect(await call(`/tickets/${t.id}`)).toEqual([200, body]);
      }
    };
    await expectStatuses(['pending', 'pending', 'pending']);
    await settle(id);
    await expectStatuses(['confirmed', 'declined', 'confirmed']);
  });

  it('mostra o check-in e o efeito do cancelamento (R10, R11)', async () => {
    const id = await createPublishedEvent(organizer);
    const [, { ticketId }] = await purchase(id);
    await query(`UPDATE tickets SET status = 'confirmed', checked_in_at = now() WHERE id = $1`, [ticketId]);
    expect((await call(`/tickets/${ticketId}`))[1]).toMatchObject({ status: 'confirmed', checkedIn: true });
    for (const status of ['refunded', 'cancelled']) {
      await query('UPDATE tickets SET status = $1 WHERE id = $2', [status, ticketId]);
      expect((await call(`/tickets/${ticketId}`))[1]).toMatchObject({ status });
    }
  });

  it('ingresso inexistente responde 404', async () => {
    for (const id of ['tkt_00', 'evt_00', '%00', '%ZZ', 'a'.repeat(500)]) {
      expect(await call(`/tickets/${id}`), id).toEqual(error(404, 'ticket_not_found'));
    }
  });
});

describe('F04 concorrência', () => {
  it('30 compras simultâneas para 5 vagas dão 5 respostas 202 e 25 respostas 409, em 10 eventos (R07)', async () => {
    for (let round = 0; round < 10; round++) {
      const id = await createPublishedEvent(organizer, { capacity: '5' });
      const responses = await Promise.all(Array.from({ length: 30 }, () => purchase(id)));
      const count = (status: number) => responses.filter(([s]) => s === status).length;
      expect([count(202), count(409)]).toEqual([5, 25]);
      expect(await ticketsOf(id)).toHaveLength(5);
    }
  });

  it('vitrine e API ao mesmo tempo também não passam da lotação (R07)', async () => {
    for (let round = 0; round < 10; round++) {
      const id = await createPublishedEvent(organizer, { capacity: '5' });
      await Promise.all(Array.from({ length: 15 }, () => [purchase(id), buy(participant, id)]).flat());
      expect(await ticketsOf(id)).toHaveLength(5);
      expect(await seatsOf(id)).toBe(0);
    }
  });
});
