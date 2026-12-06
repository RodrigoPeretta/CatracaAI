import { randomBytes } from 'node:crypto';
import { withTransaction } from '../../shared/db.ts';
import { newId } from '../../shared/ids.ts';
import { tryLockEvent } from '../events/events.ts';
import { simulateGateway } from '../gateway/simulated.ts';
import { countOccupiedSeats, TICKET_COLUMNS } from './tickets.ts';
import type { Ticket } from './tickets.ts';

export type Purchase = { eventId: string; buyerEmail: string; buyerUserId: string | null; cardNumber: string };

// 32 símbolos, sem os que se confundem (0, O, 1 e I).
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const newCode = () => Array.from(randomBytes(8), (byte) => ALPHABET[byte % ALPHABET.length]).join('');

/**
 * Compra de um ingresso, por qualquer canal. O cartão já vem validado.
 * A trava do evento põe as compras simultâneas em fila: contar e inserir viram um passo só (R07).
 */
export async function purchaseTicket(purchase: Purchase): Promise<Ticket | 'event_not_available' | 'sold_out'> {
  const gateway = simulateGateway(purchase.cardNumber);
  return withTransaction(async (tx) => {
    const event = await tryLockEvent(tx, purchase.eventId);
    if (event?.status !== 'published') return 'event_not_available';
    if ((await countOccupiedSeats(tx, event.id)) >= event.capacity) return 'sold_out';

    // clock_timestamp, e não now: o prazo do gateway conta a partir daqui, sem o tempo de espera na fila.
    const { rows } = await tx.query<Ticket>(
      `INSERT INTO tickets (id, event_id, buyer_user_id, buyer_email, code, paid_cents, gateway_outcome, gateway_due_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, clock_timestamp() + $8 * interval '1 millisecond')
       RETURNING ${TICKET_COLUMNS}`,
      [
        newId('tkt'),
        event.id,
        purchase.buyerUserId,
        purchase.buyerEmail,
        newCode(),
        event.priceCents,
        gateway.outcome,
        gateway.delayMs,
      ],
    );
    return rows[0]!;
  });
}
