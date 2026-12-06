import type { FastifyInstance } from 'fastify';
import { field } from '../../shared/form.ts';
import { requireRole } from '../accounts/auth.ts';
import { loadOwnedEvent, sendManagementPage } from '../events/management.ts';
import { checkIn } from './operation.ts';
import { checkInUrl } from './section.ts';

const organizer = { onRequest: requireRole('organizer') };

export async function checkInRoutes(app: FastifyInstance): Promise<void> {
  app.post(checkInUrl(':id'), organizer, async (request, reply) => {
    const event = await loadOwnedEvent(request);
    const message = await checkIn(event.id, field(request.body, 'code'));
    // Relê o evento: ele pode ter mudado enquanto o check-in esperava a trava.
    return sendManagementPage(reply, await loadOwnedEvent(request), { message });
  });
}
