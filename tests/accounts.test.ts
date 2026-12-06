import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { pool, query } from '../src/shared/db.ts';
import { html } from '../src/shared/html.ts';
import { seed, SEED_USERS } from '../src/shared/seed.ts';
import { Browser, ORGANIZER_A, PARTICIPANT, uniqueEmail } from './helpers.ts';

let app: FastifyInstance;
beforeAll(async () => {
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('F01 contas', () => {
  it('responde health e a página inicial em HTML', async () => {
    const browser = new Browser(app);
    expect((await browser.get('/health')).json()).toEqual({ status: 'ok' });
    const home = await browser.get('/');
    expect(home.statusCode).toBe(200);
    expect(home.headers['content-type']).toContain('text/html');
    expect((await browser.get('/nao-existe')).statusCode).toBe(404);
  });

  it('a seed pode rodar de novo sem duplicar', async () => {
    await seed();
    const emails = SEED_USERS.map((u) => u.email);
    expect(await query('SELECT id FROM users WHERE email = ANY($1)', [emails])).toHaveLength(3);
  });

  it('cria conta, sai e entra, ignorando maiúsculas no e-mail', async () => {
    const browser = new Browser(app);
    const email = uniqueEmail();
    expect((await browser.post('/signup', { name: 'Zé', email, password: 'a' })).statusCode).toBe(303);
    expect((await browser.get('/')).body).toContain('Zé');
    expect((await browser.post('/logout')).statusCode).toBe(303);
    expect((await browser.get('/')).body).not.toContain('Zé');
    await browser.login({ email: email.toUpperCase(), password: 'a' });
    expect((await browser.get('/')).body).toContain('Zé');
  });

  it('o logout invalida a sessão no servidor', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/login',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: new URLSearchParams({ email: ORGANIZER_A.email, password: ORGANIZER_A.password }).toString(),
    });
    const cookies = { catraca_session: login.cookies[0]!.value };
    expect((await app.inject({ url: '/organizer/events', cookies })).statusCode).toBe(200);
    await app.inject({ method: 'POST', url: '/logout', cookies });
    expect((await app.inject({ url: '/organizer/events', cookies })).statusCode).toBe(303);
  });

  it('rejeita e-mail repetido, dado inválido e senha errada', async () => {
    const browser = new Browser(app);
    const repeated = await browser.post('/signup', { name: 'X', email: PARTICIPANT.email, password: 'x' });
    expect(repeated.statusCode).toBe(409);
    expect(repeated.body).toContain('E-mail já cadastrado');
    for (const bad of [{ name: '' }, { email: 'ruim' }, { email: `${'a'.repeat(6000)}@example.com` }, { password: '' }]) {
      const form = { name: 'X', email: uniqueEmail(), password: 'x', ...bad };
      expect((await browser.post('/signup', form)).statusCode).toBe(422);
    }
    const wrong = await browser.post('/login', { email: PARTICIPANT.email, password: 'errada' });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.body).toContain('E-mail ou senha inválidos');
  });

  it('só organizador entra na área de organizador, e o cadastro nunca cria um (R13)', async () => {
    const visitor = await new Browser(app).get('/organizer/events');
    expect([visitor.statusCode, visitor.headers.location]).toEqual([303, '/login']);
    expect((await (await new Browser(app).login(PARTICIPANT)).get('/organizer/events')).statusCode).toBe(403);
    expect((await (await new Browser(app).login(ORGANIZER_A)).get('/organizer/events')).statusCode).toBe(200);

    const intruder = new Browser(app);
    await intruder.post('/signup', { name: 'X', email: uniqueEmail(), password: 'x', role: 'organizer' });
    expect((await intruder.get('/organizer/events')).statusCode).toBe(403);
  });

  it('escapa valores interpolados no HTML', () => {
    expect(String(html`<p>${'<script>"&\''}${html`<b>ok</b>`}</p>`)).toBe('<p>&lt;script&gt;&quot;&amp;&#39;<b>ok</b></p>');
  });
});
