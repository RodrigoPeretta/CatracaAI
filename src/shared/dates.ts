// Brasília não tem horário de verão, então o deslocamento é fixo.
const OFFSET = '-03:00';
const OFFSET_MS = 3 * 60 * 60 * 1000;

/** 2026-12-05T21:00:00-03:00 */
export function toIso(date: Date): string {
  return new Date(date.getTime() - OFFSET_MS).toISOString().slice(0, 19) + OFFSET;
}

/** 2026-12-05T21:00, o valor de um campo datetime-local. */
export const toInputValue = (date: Date) => toIso(date).slice(0, 16);

/** 05/12/2026 21:00 */
export function formatDate(date: Date): string {
  const [, year, month, day, time] = /^(\d+)-(\d+)-(\d+)T(\d+:\d+)/.exec(toIso(date)) ?? [];
  return `${day}/${month}/${year} ${time}`;
}

/** Lê um campo datetime-local. Datas que não existem, como 31 de fevereiro, dão null. */
export function parseInputValue(text: string): Date | null {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::\d{2})?$/.exec(text);
  if (!match) return null;
  const date = new Date(`${match[1]}:00${OFFSET}`);
  return !Number.isNaN(date.getTime()) && toInputValue(date) === match[1] ? date : null;
}
