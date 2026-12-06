import type { Html } from '../../shared/html.ts';
import { cancellationSection } from '../cancellation/section.ts';
import { checkInSection } from '../checkin/section.ts';
import { dashboardSection } from '../dashboard/section.ts';
import type { Event } from './events.ts';

export type ManagementSection = (event: Event) => Promise<Html>;

/** Seções que outras features acrescentam à página de gestão, na ordem de exibição. */
export const managementSections: ManagementSection[] = [dashboardSection, checkInSection, cancellationSection];
