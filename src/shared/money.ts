/** Aceita 100, 100,00, 100.00 e 1.000,00. Devolve centavos, ou null se não for um valor. */
export function parsePrice(text: string): number | null {
  const value = text.replace(/^R\$\s*/, '');
  if (/^\d{1,3}(\.\d{3})+,\d{2}$/.test(value)) return parsePrice(value.replaceAll('.', ''));
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** 35000 vira 350,00: o formato do campo de formulário. */
export function formatAmount(cents: number): string {
  const reais = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${reais},${String(cents % 100).padStart(2, '0')}`;
}

export const formatPrice = (cents: number) => `R$ ${formatAmount(cents)}`;
