import { describe, expect, it } from 'vitest';
import { decideCheckIn } from '../src/modules/checkin/decision.ts';
import type { Ticket } from '../src/modules/tickets/tickets.ts';

describe('F05 decisão (R10)', () => {
  const published = { id: 'evt_1', status: 'published' } as const;
  const cancelled = { id: 'evt_1', status: 'cancelled' } as const;
  const ticket = (changes: Partial<Ticket> = {}): Ticket => ({
    id: 'tkt_1',
    eventId: 'evt_1',
    code: 'ABCDEFGH',
    status: 'confirmed',
    paidCents: 10000,
    checkedInAt: null,
    ...changes,
  });
  const used = { checkedInAt: new Date() };

  it('cada situação tem a mensagem exata', () => {
    expect(decideCheckIn(published, null)).toBe('Ingresso inválido para este evento');
    expect(decideCheckIn(published, ticket({ eventId: 'evt_2' }))).toBe('Ingresso inválido para este evento');
    expect(decideCheckIn(cancelled, ticket())).toBe('Evento cancelado');
    for (const status of ['pending', 'declined', 'cancelled', 'refunded'] as const) {
      expect(decideCheckIn(published, ticket({ status })), status).toBe('Ingresso não confirmado');
    }
    expect(decideCheckIn(published, ticket(used))).toBe('Ingresso já utilizado');
    expect(decideCheckIn(published, ticket())).toBe('Entrada liberada');
  });

  it('com mais de uma situação verdadeira, vale a primeira', () => {
    const foreign = ticket({ eventId: 'evt_2', status: 'declined', ...used });
    expect(decideCheckIn(cancelled, null)).toBe('Ingresso inválido para este evento');
    expect(decideCheckIn(cancelled, foreign)).toBe('Ingresso inválido para este evento');
    expect(decideCheckIn(published, foreign)).toBe('Ingresso inválido para este evento');
    for (const status of ['confirmed', 'pending', 'declined', 'cancelled', 'refunded'] as const) {
      expect(decideCheckIn(cancelled, ticket({ status, ...used })), status).toBe('Evento cancelado');
    }
    expect(decideCheckIn(published, ticket({ status: 'refunded', ...used }))).toBe('Ingresso não confirmado');
  });
});
