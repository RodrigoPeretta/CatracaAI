import { withTransaction } from '../../shared/db.ts';
import { countOccupiedSeats } from '../tickets/tickets.ts';
import { lockEvent, setEventStatus, updateEvent } from './events.ts';
import type { EventInput } from './events.ts';

/** Devolve a mensagem do conflito, ou null se deu certo. */
export async function editEvent(eventId: string, input: EventInput): Promise<string | null> {
  return withTransaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (event.status === 'cancelled') return 'Evento cancelado não pode ser editado';
    const occupied = await countOccupiedSeats(tx, eventId);
    if (input.capacity < occupied) return `A lotação não pode ser menor que as vagas ocupadas (${occupied})`;
    await updateEvent(tx, eventId, input);
    return null;
  });
}

/** Devolve a mensagem do conflito, ou null se deu certo. */
export async function publishEvent(eventId: string): Promise<string | null> {
  return withTransaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (event.status !== 'draft') return 'Só um rascunho pode ser publicado';
    await setEventStatus(tx, eventId, 'published');
    return null;
  });
}
