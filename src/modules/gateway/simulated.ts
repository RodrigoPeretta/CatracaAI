export type GatewayResponse = { outcome: 'confirmed' | 'declined'; delayMs: number };

// Os limites de cima ficam abaixo dos do brief (5 s e 40 s): sobra tempo para o worker aplicar a resposta no prazo.
const FAST = [2_000, 4_000] as const;
const SLOW = [30_000, 38_000] as const;

/** O que o gateway vai responder para este cartão, e em quanto tempo. */
export function simulateGateway(cardNumber: string): GatewayResponse {
  const ending = cardNumber.slice(-4);
  const [min, max] = ending === '0003' || ending === '0004' ? SLOW : FAST;
  return {
    outcome: ending === '0001' || ending === '0003' ? 'confirmed' : 'declined',
    delayMs: Math.round(min + Math.random() * (max - min)),
  };
}

export function isValidCard(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9]{16}$/.test(value);
}
