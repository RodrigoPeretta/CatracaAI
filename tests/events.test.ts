import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { parseInputValue, toIso } from '../src/shared/dates.ts';
import { pool, query } from '../src/shared/db.ts';
import { formatPrice, parsePrice } from '../src/shared/money.ts';
import { Browser, createEvent, createPublishedEvent, eventFields, inDays, ORGANIZER_A, ORGANIZER_B, PARTICIPANT } from './helpers.ts';

let app: FastifyInstance;
let a: Browser;
let b: Browser;
const visitor = () => new Browser(app);

beforeAll(async () => {
  app = await buildApp();
  a = await new Browser(app).login(ORGANIZER_A);
  b = await new Browser(app).login(ORGANIZER_B);
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

const INVALID: Record<string, string>[] = [
  { startsAt: inDays(-1) },
  { startsAt: '' },
  { startsAt: '2099-02-31T20:00' },
  { capacity: '0' },
  { capacity: '-1' },
  { capacity: '1.5' },
  { capacity: '99999999999' },
  { price: '0' },
  { price: '0,00' },
  { price: '-10' },
  { price: 'abc' },
  { name: '   ' },
  { venue: '' },
];

describe('F02 eventos', () => {
  it('nasce rascunho, com página de gestão própria (R01, R02, R04)', async () => {
    const fields = eventFields();
    const id = await createEvent(a, fields);
    const page = await a.get(`/organizer/events/${id}`);
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain(fields.name);
    expect(page.body).toContain('rascunho');
    expect((await a.get('/organizer/events')).body).toContain(fields.name);
  });

  it('rejeita dado inválido ao criar e ao editar, sem mudar nada (R01)', async () => {
    const id = await createEvent(a);
    const snapshot = () => query('SELECT * FROM events WHERE id = $1', [id]);
    const before = await snapshot();
    for (const bad of INVALID) {
      const fields = eventFields(bad);
      expect((await a.post('/organizer/events', fields)).statusCode, JSON.stringify(bad)).toBe(422);
      expect((await a.post(`/organizer/events/${id}`, fields)).statusCode, JSON.stringify(bad)).toBe(422);
      if (fields.name!.trim()) expect((await a.get('/organizer/events')).body).not.toContain(fields.name);
    }
    expect(await snapshot()).toEqual(before);
  });

  it('só publicado aparece na vitrine (R02)', async () => {
    const fields = eventFields({ price: '1.234,50' });
    const id = await createEvent(a, fields);
    expect((await visitor().get('/')).body).not.toContain(fields.name);
    expect((await visitor().get(`/events/${id}`)).statusCode).toBe(404);

    expect((await a.post(`/organizer/events/${id}/publish`)).statusCode).toBe(303);
    const storefront = (await visitor().get('/')).body;
    for (const text of [fields.name, fields.venue, 'R$ 1.234,50']) expect(storefront).toContain(text);
    expect((await visitor().get(`/events/${id}`)).statusCode).toBe(200);
    expect((await a.post(`/organizer/events/${id}/publish`)).statusCode).toBe(409);
  });

  it('o dono edita rascunho e publicado (R04)', async () => {
    const id = await createEvent(a);
    for (const action of ['rascunho', 'publicado']) {
      const fields = eventFields({ price: '77,70' });
      expect((await a.post(`/organizer/events/${id}`, fields)).statusCode, action).toBe(303);
      expect((await a.get(`/organizer/events/${id}`)).body).toContain(fields.name);
      await a.post(`/organizer/events/${id}/publish`);
      expect((await visitor().get(`/events/${id}`)).body).toContain(fields.name);
    }
  });

  it('cancelado sai da vitrine e não é editado nem republicado (R11)', async () => {
    const fields = eventFields();
    const id = await createPublishedEvent(a, fields);
    await query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [id]);
    expect((await visitor().get('/')).body).not.toContain(fields.name);
    expect((await visitor().get(`/events/${id}`)).statusCode).toBe(404);
    expect((await a.post(`/organizer/events/${id}`, eventFields())).statusCode).toBe(409);
    expect((await a.post(`/organizer/events/${id}`, {})).statusCode).toBe(409);
    expect((await a.post(`/organizer/events/${id}/publish`)).statusCode).toBe(409);
    const page = (await a.get(`/organizer/events/${id}`)).body;
    expect(page).toContain(fields.name);
    expect(page).not.toContain('name="capacity"');
  });

  it('evento alheio não vaza dado nem aceita ação (R13)', async () => {
    const fields = eventFields({ venue: 'Local Secreto do A' });
    const id = await createPublishedEvent(a, fields);
    const url = `/organizer/events/${id}`;
    const attempts = [
      { response: await b.get(url), status: 404 },
      { response: await b.post(url, eventFields({ name: 'Invadido' })), status: 404 },
      { response: await b.post(url, {}), status: 404 },
      { response: await b.post(`${url}/publish`), status: 404 },
      { response: await (await visitor().login(PARTICIPANT)).get(url), status: 403 },
      { response: await visitor().get(url), status: 303 },
    ];
    for (const { response, status } of attempts) {
      expect(response.statusCode).toBe(status);
      expect(response.body).not.toContain(fields.name);
      expect(response.body).not.toContain(fields.venue);
    }
    expect(attempts.at(-1)!.response.headers.location).toBe('/login');
    expect((await b.get('/organizer/events')).body).not.toContain(fields.name);
    expect((await a.get(url)).body).toContain(fields.name);
  });

  it('id fora do formato dá 404', async () => {
    for (const id of ['x', 'evt_%00', "evt_'"]) {
      expect((await a.get(`/organizer/events/${id}`)).statusCode).toBe(404);
      expect((await a.get(`/events/${id}`)).statusCode).toBe(404);
    }
  });
});

describe('dinheiro e datas', () => {
  it('lê e formata preço', () => {
    const cases = { '100': 10000, '100,00': 10000, '100.5': 10050, '1.000,00': 100000, 'R$ 20,00': 2000, '1.000': null, '1,234': null, '': null };
    for (const [text, cents] of Object.entries(cases)) expect(parsePrice(text), text).toBe(cents);
    expect(formatPrice(35000)).toBe('R$ 350,00');
    expect(formatPrice(0)).toBe('R$ 0,00');
    expect(formatPrice(123456789)).toBe('R$ 1.234.567,89');
  });

  it('usa o horário de Brasília', () => {
    expect(toIso(parseInputValue('2026-12-05T21:00')!)).toBe('2026-12-05T21:00:00-03:00');
    expect(parseInputValue('2026-12-05T21:00')!.toISOString()).toBe('2026-12-06T00:00:00.000Z');
  });
});
