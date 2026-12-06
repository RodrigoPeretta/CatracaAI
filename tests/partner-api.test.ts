import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { pool, query } from '../src/shared/db.ts';
import { Browser, buy, CARD, createEvent, createPublishedEvent, eventFields, ORGANIZER_A, settle } from './helpers.ts';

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
