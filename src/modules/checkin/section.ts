import { html } from '../../shared/html.ts';
import type { Html } from '../../shared/html.ts';
import type { Event } from '../events/events.ts';

export const checkInUrl = (eventId: string) => `/organizer/events/${eventId}/check-in`;

/** Aparece também em evento cancelado. Nenhum texto daqui repete uma mensagem de R10. */
export async function checkInSection(event: Event): Promise<Html> {
  return html`<h2>Check-in</h2>
    <form method="post" action="${checkInUrl(event.id)}">
      <label>Código <input name="code" autocomplete="off" required></label>
      <button>Fazer check-in</button>
    </form>`;
}
