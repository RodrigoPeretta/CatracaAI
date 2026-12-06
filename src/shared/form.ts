/** Lê um campo de formulário como texto. Ausente ou repetido vira vazio; o byte nulo não cabe no PostgreSQL. */
export function rawField(body: unknown, name: string): string {
  const value = (body as Record<string, unknown> | null | undefined)?.[name];
  return typeof value === 'string' ? value.replaceAll('\0', '') : '';
}

export function field(body: unknown, name: string): string {
  return rawField(body, name).trim();
}

export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
