# F06 · Cancelamento: spec

O que a feature faz está no [PRD](../../PRD.md); o que é comum a todas, na [arquitetura](../../arquitetura.md).

Entrega o cancelamento do evento. Consome de F02 `loadOwnedEvent`, `lockEvent` e `managementSections`; de F03, os ingressos.

## Decisões

| Decisão | Por quê | Descartado |
|---|---|---|
| Evento e ingressos na mesma transação | Os 10 s de R11 viram imediato, sem estado intermediário visível | Job em segundo plano |
| Um só `UPDATE` com `CASE` para os ingressos | Se o gateway confirmar no mesmo instante, o PostgreSQL relê a linha e ela vira estornada | Dois `UPDATE`, com janela entre eles |
| Nada muda no worker | Ele já só altera `pending` | Cancelar agendamentos |
| `checked_in_at` preservado no estorno | Histórico; o painel conta só confirmados | Apagar a marca |

## Comportamento

- `POST /organizer/events/:id/cancel`: 303 para a gestão. Rascunho ou já cancelado: 409.
- O botão é um formulário simples, sem `confirm()` em JavaScript nem número de versão, para funcionar em página aberta há tempo.
- Cancelado: a gestão mostra o estado, sem formulário de edição nem botões de publicar e cancelar. O servidor recusa com 409 mesmo um formulário antigo.

## Arquivos

`src/modules/cancellation/` e `tests/cancellation.test.ts`. Fora deles, só o registro da rota em `src/app.ts` e da seção em `managementSections`.
