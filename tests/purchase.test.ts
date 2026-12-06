import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { simulateGateway } from '../src/modules/gateway/simulated.ts';
import { settleDueTickets, startGatewayWorker } from '../src/modules/gateway/worker.ts';
import { pool, query } from '../src/shared/db.ts';
import { Browser, buy, CARD, createEvent, createPublishedEvent, eventFields, ORGANIZER_A, settle, ticketsOf } from './helpers.ts';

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

const statuses = async (eventId: string) => (await ticketsOf(eventId)).map((t) => t.status);
const count = (list: number[], value: number) => list.filter((v) => v === value).length;

describe('F03 gateway simulado', () => {
  it('responde conforme o final do cartão, dentro da faixa do brief (R08)', () => {
    const cases = [
      ['4000000000000001', 'confirmed', 2_000, 5_000],
      ['4000000000000002', 'declined', 2_000, 5_000],
      ['4000000000000003', 'confirmed', 30_000, 40_000],
      ['4000000000000004', 'declined', 30_000, 40_000],
      ['4000000000009999', 'declined', 2_000, 5_000],
    ] as const;
    for (const [card, outcome, min, max] of cases) {
      for (let i = 0; i < 200; i++) {
        const response = simulateGateway(card);
        expect(response.outcome).toBe(outcome);
        expect(response.delayMs).toBeGreaterThanOrEqual(min);
        expect(response.delayMs).toBeLessThan(max);
      }
    }
  });

  it('o worker aplica a resposta vencida, mesmo de compra anterior a ele, e deixa as demais', async () => {
    const id = await createPublishedEvent(organizer);
    await buy(participant, id, CARD.approved);
    await buy(participant, id, CARD.slowApproved);
    await query(`UPDATE tickets SET gateway_due_at = now() WHERE id = $1`, [(await ticketsOf(id))[0]!.id]);
    const stop = startGatewayWorker();
    await expect.poll(() => statuses(id), { timeout: 3_000 }).toEqual(['confirmed', 'pending']);
    await stop();
  });

  it('resposta atrasada não muda ingresso que saiu de pendente (R11)', async () => {
    const id = await createPublishedEvent(organizer);
    await buy(participant, id, CARD.slowApproved);
    await query(`UPDATE tickets SET status = 'cancelled', gateway_due_at = now() WHERE event_id = $1`, [id]);
    await settleDueTickets();
    expect(await statuses(id)).toEqual(['cancelled']);
  });
});

describe('F03 compra', () => {
  it('nasce pendente, fica confirmada e aparece em Meus ingressos (R06, R08, R09)', async () => {
    const fields = eventFields();
    const id = await createPublishedEvent(organizer, fields);
    const response = await buy(participant, id);
    expect([response.statusCode, response.headers.location]).toEqual([303, '/my-tickets']);

    const [ticket] = await ticketsOf(id);
    expect(ticket!.code).toMatch(/^[A-Z2-9]{8}$/);
    const row = async () =>
      (await participant.get('/my-tickets')).body.split('<tr>').find((r) => r.includes(ticket!.code)) ?? '';
    expect(await row()).toContain(fields.name);
    expect(await row()).toContain('pendente');
    await settle(id);
    expect(await row()).toContain('confirmado');

    const other = await new Browser(app).signup();
    expect((await other.get('/my-tickets')).body).not.toContain(ticket!.code);
  });

  it('pendente ocupa vaga, e a recusa a libera (R05, R07)', async () => {
    const fields = eventFields({ capacity: '1' });
    const id = await createPublishedEvent(organizer, fields);
    const card = async () =>
      (await participant.get('/')).body.split('<article>').find((a) => a.includes(fields.name!)) ?? '';

    await buy(participant, id, CARD.slowDeclined);
    expect(await card()).toContain('Ingressos esgotados');
    expect((await participant.get(`/events/${id}`)).body).toContain('Ingressos esgotados');
    const refused = await buy(participant, id);
    expect(refused.statusCode).toBe(409);
    expect(refused.body).toContain('Ingressos esgotados');
    expect(await ticketsOf(id)).toHaveLength(1);

    await settle(id);
    expect(await card()).not.toContain('Ingressos esgotados');
    expect((await buy(participant, id)).statusCode).toBe(303);
  });

  it('rejeita cartão sem 16 dígitos, sem criar ingresso', async () => {
    const id = await createPublishedEvent(organizer);
    for (const card of ['', '400000000000001', '40000000000000001', '400000000000000a', '4000 0000 0000 0001']) {
      expect((await buy(participant, id, card)).statusCode, card).toBe(422);
    }
    expect(await ticketsOf(id)).toEqual([]);
  });

  it('só participante compra, e só evento publicado (R02)', async () => {
    const draft = await createEvent(organizer);
    const published = await createPublishedEvent(organizer);
    const visitor = await buy(new Browser(app), published);
    expect([visitor.statusCode, visitor.headers.location]).toEqual([303, '/login']);
    expect((await buy(organizer, published)).statusCode).toBe(403);
    expect((await buy(participant, draft)).statusCode).toBe(404);
    expect([...(await ticketsOf(draft)), ...(await ticketsOf(published))]).toEqual([]);
  });

  it('o preço é o do momento da compra, e a lotação não fica abaixo das vagas ocupadas (R03)', async () => {
    const fields = eventFields({ capacity: '2', price: '100,00' });
    const id = await createPublishedEvent(organizer, fields);
    const edit = (changes: Record<string, string>) => organizer.post(`/organizer/events/${id}`, { ...fields, ...changes });
    await buy(participant, id);
    await buy(participant, id);
    expect((await edit({ capacity: '1' })).statusCode).toBe(409);
    expect((await edit({ capacity: '2' })).statusCode).toBe(303);
    expect((await edit({ capacity: '3', price: '150,00' })).statusCode).toBe(303);
    await buy(participant, id);
    expect((await ticketsOf(id)).map((t) => t.paid_cents)).toEqual([10000, 10000, 15000]);
  });
});

describe('F03 concorrência', () => {
  it('30 compras simultâneas para 5 vagas vendem exatamente 5, em 10 eventos (R07)', async () => {
    for (let round = 0; round < 10; round++) {
      const id = await createPublishedEvent(organizer, { capacity: '5' });
      const responses = await Promise.all(Array.from({ length: 30 }, () => buy(participant, id)));
      const codes = responses.map((r) => r.statusCode);
      expect([count(codes, 303), count(codes, 409)]).toEqual([5, 25]);
      expect(await ticketsOf(id)).toHaveLength(5);
    }
  });

  it('compras e redução de lotação ao mesmo tempo nunca passam da lotação (R03, R07)', async () => {
    for (let round = 0; round < 10; round++) {
      const fields = eventFields({ capacity: '10' });
      const id = await createPublishedEvent(organizer, fields);
      const buys = Array.from({ length: 15 }, () => buy(participant, id));
      const edits = Array.from({ length: 5 }, () => organizer.post(`/organizer/events/${id}`, { ...fields, capacity: '5' }));
      await Promise.all(buys.flatMap((b, i) => (i % 3 === 0 ? [b, edits[i / 3]] : [b])));
      const [event] = await query<{ capacity: number }>('SELECT capacity FROM events WHERE id = $1', [id]);
      expect((await ticketsOf(id)).length).toBeLessThanOrEqual(event!.capacity);
    }
  });
});
