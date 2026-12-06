import { withTransaction } from '../../shared/db.ts';
import { lockEvent, setEventStatus } from '../events/events.ts';

/**
 * Cancela o evento e os ingressos de uma vez (R11). Devolve a mensagem do conflito, ou null se deu certo.
 * A trava do evento barra compras novas. Um só UPDATE: se o gateway confirmar um pendente no mesmo instante, o
 * PostgreSQL espera, relê a linha e o CASE a estorna.
 */
export async function cancelEvent(eventId: string): Promise<string | null> {
  return withTransaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (event.status !== 'published') return 'Só um evento publicado pode ser cancelado';
    await setEventStatus(tx, eventId, 'cancelled');
    await tx.query(
      `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END
       WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
      [eventId],
    );
    return null;
  });
}
