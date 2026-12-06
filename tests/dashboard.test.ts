import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { config } from '../src/shared/config.ts';
import { pool } from '../src/shared/db.ts';
import { Browser, buy, CARD, createPublishedEvent, eventFields, ORGANIZER_A, ORGANIZER_B, settle, ticketsOf } from './helpers.ts';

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

const url = (id: string) => `/organizer/events/${id}`;

async function panel(id: string): Promise<Record<string, string>> {
  const { body } = await a.get(url(id));
  return Object.fromEntries([...body.matchAll(/<th>([^<]+)<\/th><td>([^<]+)<\/td>/g)].map((m) => [m[1], m[2]]));
}

const ZERO = { Confirmados: '0', Pendentes: '0', 'Check-ins': '0', Receita: 'R$ 0,00', Estornados: '0' };

const partnerBuy = (id: string) =>
  app.inject({
    method: 'POST',
    url: `/api/partner/events/${id}/purchases`,
    headers: { 'x-api-key': config.partnerApiKey },
    payload: { buyerEmail: 'parceiro@example.com', cardNumber: CARD.approved },
  });

describe('F07 painel', () => {
  it('evento sem vendas mostra zeros e a lotação inteira', async () => {
    const id = await createPublishedEvent(a, { capacity: '7' });
    expect(await panel(id)).toEqual({ ...ZERO, 'Vagas disponíveis': '7' });
  });

  it('a receita usa o preço de cada compra, e só a de confirmados (R03, R12)', async () => {
    const fields = eventFields({ capacity: '10', price: '100,00' });
    const id = await createPublishedEvent(a, fields);
    await buy(participant, id);
    await buy(participant, id);
    await a.post(url(id), { ...fields, price: '150,00' });
    await buy(participant, id);
    await buy(participant, id, CARD.declined);
    await settle(id);
    await buy(participant, id, CARD.slowApproved);
    expect(await panel(id)).toEqual({ ...ZERO, Confirmados: '3', Pendentes: '1', Receita: 'R$ 350,00', 'Vagas disponíveis': '6' });
    await a.post(url(id), { ...fields, capacity: '12' });
    expect((await panel(id))['Vagas disponíveis']).toBe('8');
  });

  it('soma a vitrine e a API, e só do próprio evento (R12)', async () => {
    const id = await createPublishedEvent(a, { price: '10,00' });
    const other = await createPublishedEvent(a, { price: '99,00' });
    await buy(participant, id);
    expect((await partnerBuy(id)).statusCode).toBe(202);
    await partnerBuy(other);
    await settle(id);
    expect(await panel(id)).toMatchObject({ Confirmados: '2', Receita: 'R$ 20,00' });
    expect(await panel(other)).toMatchObject({ Confirmados: '0', Pendentes: '1' });
  });

  it('check-in soma só quando libera, e o cancelamento zera tudo, menos os estornados (R10, R11, R12)', async () => {
    const id = await createPublishedEvent(a, { capacity: '5', price: '50,00' });
    await buy(participant, id);
    await partnerBuy(id);
    await settle(id);
    await buy(participant, id, CARD.slowApproved);

    const [first] = await ticketsOf(id);
    const response = await a.post(`${url(id)}/check-in`, { code: first!.code });
    expect(response.body).toContain('<th>Check-ins</th><td>1</td>');
    await a.post(`${url(id)}/check-in`, { code: first!.code });
    await a.post(`${url(id)}/check-in`, { code: 'ZZZZZZZZ' });
    expect(await panel(id)).toEqual({
      Confirmados: '2', Pendentes: '1', 'Check-ins': '1', 'Vagas disponíveis': '2', Receita: 'R$ 100,00', Estornados: '0',
    });

    await a.post(`${url(id)}/cancel`);
    await settle(id);
    expect(await panel(id)).toEqual({ ...ZERO, 'Vagas disponíveis': '0', Estornados: '2' });
  });

  it('só o dono vê (R13)', async () => {
    const id = await createPublishedEvent(a);
    const b = await new Browser(app).login(ORGANIZER_B);
    for (const response of [await b.get(url(id)), await participant.get(url(id)), await new Browser(app).get(url(id))]) {
      expect(response.body).not.toContain('Confirmados');
    }
  });
});
