import type { FastifyInstance } from 'fastify';
import { formatDate } from '../../shared/dates.ts';
import { html, sendPage } from '../../shared/html.ts';
import { currentUser, requireRole } from '../accounts/auth.ts';
import { eventForm, parseEventForm, submittedValues } from './event-form.ts';
import { createEvent, listOrganizerEvents } from './events.ts';
import { loadOwnedEvent, managementUrl, sendManagementPage, STATUS_LABELS } from './management.ts';
import { editEvent, publishEvent } from './operations.ts';

const organizer = { onRequest: requireRole('organizer') };

export async function organizerEventRoutes(app: FastifyInstance): Promise<void> {
  app.get('/organizer/events', organizer, async (request, reply) => {
    const events = await listOrganizerEvents(currentUser(request).id);
    return sendPage(reply, {
      title: 'Meus eventos',
      body: html`<p><a href="/organizer/events/new">Criar evento</a></p>
        ${events.length === 0 && html`<p>Nenhum evento.</p>`}
        <ul>${events.map(
          (e) => html`<li><a href="${managementUrl(e.id)}">${e.name}</a>, ${formatDate(e.startsAt)} (${STATUS_LABELS[e.status]})</li>`,
        )}</ul>`,
    });
  });

  app.get('/organizer/events/new', organizer, async (_request, reply) =>
    sendPage(reply, { title: 'Criar evento', body: eventForm('/organizer/events', 'Criar') }),
  );

  app.post('/organizer/events', organizer, async (request, reply) => {
    const form = submittedValues(request.body);
    const input = parseEventForm(form);
    if (typeof input === 'string') {
      const body = eventForm('/organizer/events', 'Criar', form);
      return sendPage(reply.code(422), { title: 'Criar evento', message: input, body });
    }
    return reply.redirect(managementUrl(await createEvent(currentUser(request).id, input)), 303);
  });

  app.get('/organizer/events/:id', organizer, async (request, reply) =>
    sendManagementPage(reply, await loadOwnedEvent(request)),
  );

  app.post('/organizer/events/:id', organizer, async (request, reply) => {
    const event = await loadOwnedEvent(request);
    const form = submittedValues(request.body);
    const input = parseEventForm(form);
    // O cancelamento vem antes da validação: nele, nenhum dado serviria.
    if (typeof input === 'string' && event.status !== 'cancelled') {
      return sendManagementPage(reply.code(422), event, { message: input, form });
    }
    const conflict = await editEvent(event.id, typeof input === 'string' ? event : input);
    if (conflict) return sendManagementPage(reply.code(409), await loadOwnedEvent(request), { message: conflict, form });
    return reply.redirect(managementUrl(event.id), 303);
  });

  app.post('/organizer/events/:id/publish', organizer, async (request, reply) => {
    const event = await loadOwnedEvent(request);
    const conflict = await publishEvent(event.id);
    if (conflict) return sendManagementPage(reply.code(409), await loadOwnedEvent(request), { message: conflict });
    return reply.redirect(managementUrl(event.id), 303);
  });
}
