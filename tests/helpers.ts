import type { FastifyInstance } from 'fastify';
import { SEED_USERS } from '../src/shared/seed.ts';

export const [ORGANIZER_A, ORGANIZER_B, PARTICIPANT] = SEED_USERS;

let counter = 0;
export const uniqueEmail = () => `teste-${Date.now()}-${++counter}@example.com`;

/** Navegador mínimo: guarda o cookie de sessão e envia formulários. */
export class Browser {
  readonly app: FastifyInstance;
  private session = '';

  constructor(app: FastifyInstance) {
    this.app = app;
  }

  async get(url: string) {
    return this.send('GET', url);
  }

  async post(url: string, form: Record<string, string> = {}) {
    return this.send('POST', url, new URLSearchParams(form).toString());
  }

  async login(user: { email: string; password: string }) {
    const response = await this.post('/login', { email: user.email, password: user.password });
    if (response.statusCode !== 303) throw new Error(`login falhou: ${response.statusCode}`);
    return this;
  }

  async signup(name = 'Pessoa de Teste') {
    const response = await this.post('/signup', { name, email: uniqueEmail(), password: 'x' });
    if (response.statusCode !== 303) throw new Error(`cadastro falhou: ${response.statusCode}`);
    return this;
  }

  private async send(method: 'GET' | 'POST', url: string, payload?: string) {
    const headers: Record<string, string> = { cookie: this.session };
    if (method === 'POST') headers['content-type'] = 'application/x-www-form-urlencoded';
    const response = await this.app.inject({ method, url, headers, payload });
    const cookie = response.cookies.find((c) => c.name === 'catraca_session');
    if (cookie) this.session = cookie.value ? `catraca_session=${cookie.value}` : '';
    return response;
  }
}
