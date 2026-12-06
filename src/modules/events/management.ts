import type { FastifyReply, FastifyRequest } from 'fastify';
import { notFound } from '../../shared/errors.ts';
import { html, sendPage } from '../../shared/html.ts';
import { currentUser } from '../accounts/auth.ts';
import { eventForm, formValues } from './event-form.ts';
import type { EventFormValues } from './event-form.ts';
import { findEvent } from './events.ts';
import type { Event, EventStatus } from './events.ts';
import { managementSections } from './management-sections.ts';

export const STATUS_LABELS: Record<EventStatus, string> = { draft: 'rascunho', published: 'publicado', cancelled: 'cancelado' };

export const managementUrl = (eventId: string) => `/organizer/events/${eventId}`;

/** O evento da URL, se for do organizador logado. Evento alheio e inexistente dão o mesmo 404 (R13). */
export async function loadOwnedEvent(request: FastifyRequest): Promise<Event> {
  const { id } = request.params as { id: string };
  const event = await findEvent(id);
  if (!event || event.organizerId !== currentUser(request).id) throw notFound();
  return event;
}

export async function sendManagementPage(
  reply: FastifyReply,
  event: Event,
  options: { message?: string; form?: EventFormValues } = {},
): Promise<FastifyReply> {
  const url = managementUrl(event.id);
  const sections = await Promise.all(managementSections.map((section) => section(event)));
  return sendPage(reply, {
    title: event.name,
    message: options.message,
    body: html`<p>Estado: <strong>${STATUS_LABELS[event.status]}</strong></p>
      ${event.status === 'draft' && html`<form method="post" action="${url}/publish"><button>Publicar</button></form>`}
      ${sections}
      <h2>Dados do evento</h2>
      ${event.status === 'cancelled'
        ? html`<p>Evento cancelado não pode ser editado.</p>`
        : eventForm(url, 'Salvar', options.form ?? formValues(event))}`,
  });
}
