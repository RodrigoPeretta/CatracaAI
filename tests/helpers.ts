import type { FastifyInstance } from 'fastify';
import { settleDueTickets } from '../src/modules/gateway/worker.ts';
import { toInputValue } from '../src/shared/dates.ts';
import { query } from '../src/shared/db.ts';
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

/** Valor de um campo datetime-local, no horário de Brasília. */
export function inDays(days: number): string {
  return toInputValue(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

export function eventFields(overrides: Record<string, string> = {}): Record<string, string> {
  const name = `Evento ${Date.now()}-${++counter}`;
  return { name, venue: 'Bar da Praça', startsAt: inDays(30), capacity: '10', price: '100,00', ...overrides };
}

/** Cria um evento pela interface e devolve o id. */
export async function createEvent(organizer: Browser, overrides: Record<string, string> = {}): Promise<string> {
  const response = await organizer.post('/organizer/events', eventFields(overrides));
  if (response.statusCode !== 303) throw new Error(`criação falhou: ${response.statusCode}`);
  return String(response.headers.location).split('/').at(-1)!;
}

export async function createPublishedEvent(organizer: Browser, overrides: Record<string, string> = {}): Promise<string> {
  const id = await createEvent(organizer, overrides);
  const response = await organizer.post(`/organizer/events/${id}/publish`);
  if (response.statusCode !== 303) throw new Error(`publicação falhou: ${response.statusCode}`);
  return id;
}

export const CARD = {
  approved: '4000000000000001',
  declined: '4000000000000002',
  slowApproved: '4000000000000003',
  slowDeclined: '4000000000000004',
};

export function buy(participant: Browser, eventId: string, cardNumber = CARD.approved) {
  return participant.post(`/events/${eventId}/purchases`, { cardNumber });
}

/** Faz o gateway responder agora a todas as compras pendentes do evento. */
export async function settle(eventId: string): Promise<void> {
  await query('UPDATE tickets SET gateway_due_at = now() WHERE event_id = $1', [eventId]);
  await settleDueTickets();
}

export function ticketsOf(eventId: string) {
  return query<{ id: string; code: string; status: string; paid_cents: number; checked_in_at: Date | null }>(
    'SELECT id, code, status, paid_cents, checked_in_at FROM tickets WHERE event_id = $1 ORDER BY created_at',
    [eventId],
  );
}
