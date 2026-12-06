import { withTransaction } from '../../shared/db.ts';
import { lockEvent } from '../events/events.ts';
import { findTicketByCode } from '../tickets/tickets.ts';
import { CHECK_IN, decideCheckIn } from './decision.ts';
import type { CheckInMessage } from './decision.ts';

/** Decide e marca sob a trava do evento: check-ins e cancelamento simultâneos entram em fila. */
export async function checkIn(eventId: string, code: string): Promise<CheckInMessage> {
  return withTransaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    const ticket = await findTicketByCode(code.trim().toUpperCase(), tx);
    const message = decideCheckIn(event, ticket);
    if (ticket && message === CHECK_IN.admitted) {
      await tx.query('UPDATE tickets SET checked_in_at = clock_timestamp() WHERE id = $1', [ticket.id]);
    }
    return message;
  });
}
