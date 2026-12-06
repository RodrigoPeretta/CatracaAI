# F05 · Check-in: spec

O que a feature faz está no [PRD](../../PRD.md); o que é comum a todas, na [arquitetura](../../arquitetura.md).

Entrega o check-in na página de gestão. Consome de F02 `loadOwnedEvent`, `lockEvent` e `managementSections`; de F03, o ingresso.

## Decisões

| Decisão | Por quê | Descartado |
|---|---|---|
| Função pura que recebe evento e ingresso e devolve a mensagem | A ordem de R10 fica legível e testável | Condições espalhadas na rota |
| Decidir e marcar sob a trava do evento | Dois check-ins ou um cancelamento simultâneos não se atropelam | Ler e depois marcar |
| Campo continua visível em evento cancelado | A lista de R10 já responde certo, e código de outro evento segue inválido | Esconder o campo |

## Comportamento

- `POST /organizer/events/:id/check-in` com `code`: 200 com a página de gestão e a mensagem exata.
- O código é aparado e convertido para maiúsculas. Código vazio é tratado como inexistente.
- Só `Entrada liberada` grava `checked_in_at`.

## Arquivos

`src/modules/checkin/` e `tests/checkin.test.ts`. Fora deles, só o registro da rota em `src/app.ts` e da seção em `managementSections`.
