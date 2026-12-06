import { query } from '../../shared/db.ts';

const INTERVAL_MS = 250;

/**
 * Aplica as respostas do gateway que já venceram. Só altera ingresso pendente, então a resposta que chega depois do
 * cancelamento não muda nada (R11). SKIP LOCKED: não espera por linha que outra transação segura.
 */
export async function settleDueTickets(): Promise<void> {
  await query(
    `UPDATE tickets SET status = gateway_outcome
     WHERE status = 'pending' AND id IN (
       SELECT id FROM tickets WHERE status = 'pending' AND gateway_due_at <= clock_timestamp() FOR UPDATE SKIP LOCKED
     )`,
  );
}

/** Devolve a função que para o worker. */
export function startGatewayWorker(): () => Promise<void> {
  let stopped = false;
  let timer: NodeJS.Timeout;
  let running = Promise.resolve();

  const tick = async () => {
    try {
      await settleDueTickets();
    } catch (error) {
      console.error('worker do gateway falhou; tenta de novo no próximo ciclo:', error);
    }
    schedule();
  };
  const schedule = () => {
    if (!stopped) timer = setTimeout(() => (running = tick()), INTERVAL_MS);
  };
  schedule();

  return async () => {
    stopped = true;
    clearTimeout(timer);
    await running;
  };
}
