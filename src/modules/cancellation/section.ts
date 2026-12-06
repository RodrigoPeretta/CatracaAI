import { html } from '../../shared/html.ts';
import type { Html } from '../../shared/html.ts';
import type { Event } from '../events/events.ts';

/** Formulário simples, sem confirm() nem número de versão: funciona mesmo em página aberta há tempo. */
export async function cancellationSection(event: Event): Promise<Html> {
  if (event.status !== 'published') return html``;
  return html`<h2>Cancelamento</h2>
    <p>O cancelamento não tem volta: os ingressos confirmados são estornados, e os pendentes, cancelados.</p>
    <form method="post" action="/organizer/events/${event.id}/cancel"><button>Cancelar evento</button></form>`;
}
