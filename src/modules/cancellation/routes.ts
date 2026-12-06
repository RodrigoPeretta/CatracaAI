import type { FastifyInstance } from 'fastify';
import { requireRole } from '../accounts/auth.ts';
import { loadOwnedEvent, managementUrl, sendManagementPage } from '../events/management.ts';
import { cancelEvent } from './operations.ts';

export async function cancellationRoutes(app: FastifyInstance): Promise<void> {
  app.post('/organizer/events/:id/cancel', { onRequest: requireRole('organizer') }, async (request, reply) => {
    const event = await loadOwnedEvent(request);
    const conflict = await cancelEvent(event.id);
    if (conflict) return sendManagementPage(reply.code(409), await loadOwnedEvent(request), { message: conflict });
    return reply.redirect(managementUrl(event.id), 303);
  });
}
