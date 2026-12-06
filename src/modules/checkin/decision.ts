import type { Event } from '../events/events.ts';
import type { Ticket } from '../tickets/tickets.ts';

export const CHECK_IN = {
  invalid: 'Ingresso inválido para este evento',
  eventCancelled: 'Evento cancelado',
  notConfirmed: 'Ingresso não confirmado',
  alreadyUsed: 'Ingresso já utilizado',
  admitted: 'Entrada liberada',
} as const;

export type CheckInMessage = (typeof CHECK_IN)[keyof typeof CHECK_IN];

/** R10: vale a primeira situação verdadeira. A ordem das linhas é a regra. */
export function decideCheckIn(event: Pick<Event, 'id' | 'status'>, ticket: Ticket | null): CheckInMessage {
  if (ticket?.eventId !== event.id) return CHECK_IN.invalid;
  if (event.status === 'cancelled') return CHECK_IN.eventCancelled;
  if (ticket.status !== 'confirmed') return CHECK_IN.notConfirmed;
  if (ticket.checkedInAt) return CHECK_IN.alreadyUsed;
  return CHECK_IN.admitted;
}
