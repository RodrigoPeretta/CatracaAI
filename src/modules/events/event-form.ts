import { parseInputValue, toInputValue } from '../../shared/dates.ts';
import { field } from '../../shared/form.ts';
import { html } from '../../shared/html.ts';
import type { Html } from '../../shared/html.ts';
import { formatAmount, parsePrice } from '../../shared/money.ts';
import type { EventInput } from './events.ts';

const FIELDS = ['name', 'venue', 'startsAt', 'capacity', 'price'] as const;
const MAX = 1_000_000; // cabe em integer, inclusive em centavos

export type EventFormValues = Record<(typeof FIELDS)[number], string>;

export function formValues(event: EventInput): EventFormValues {
  return {
    name: event.name,
    venue: event.venue,
    startsAt: toInputValue(event.startsAt),
    capacity: String(event.capacity),
    price: formatAmount(event.priceCents),
  };
}

export function submittedValues(body: unknown): EventFormValues {
  return Object.fromEntries(FIELDS.map((name) => [name, field(body, name)])) as EventFormValues;
}

/** R01, igual ao criar e ao editar. Devolve os dados ou a mensagem do primeiro problema. */
export function parseEventForm(form: EventFormValues): EventInput | string {
  if (!form.name) return 'Informe o nome';
  if (!form.venue) return 'Informe o local';
  const startsAt = parseInputValue(form.startsAt);
  if (!startsAt) return 'Informe a data e a hora de início';
  if (startsAt.getTime() <= Date.now()) return 'A data de início precisa estar no futuro';
  const capacity = /^\d{1,9}$/.test(form.capacity) ? Number(form.capacity) : 0;
  if (capacity < 1 || capacity > MAX) return 'A lotação precisa ser um número inteiro de 1 a 1.000.000';
  const priceCents = parsePrice(form.price) ?? 0;
  if (priceCents <= 0 || priceCents > MAX * 100) return 'O preço precisa ser maior que zero, até R$ 1.000.000,00';
  return { name: form.name, venue: form.venue, startsAt, capacity, priceCents };
}

export function eventForm(action: string, button: string, form?: EventFormValues): Html {
  return html`<form method="post" action="${action}">
    <label>Nome <input name="name" value="${form?.name}" required></label>
    <label>Local <input name="venue" value="${form?.venue}" required></label>
    <label>Início <input name="startsAt" type="datetime-local" value="${form?.startsAt}" required></label>
    <label>Lotação <input name="capacity" type="number" min="1" step="1" value="${form?.capacity}" required></label>
    <label>Preço (R$) <input name="price" inputmode="decimal" placeholder="100,00" value="${form?.price}" required></label>
    <button>${button}</button>
  </form>`;
}
