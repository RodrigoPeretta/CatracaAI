# F05 · Check-in: contrato

Como avaliar: [docs/avaliacao.md](../../avaliacao.md).

## Pré-requisitos

- Docker e Git; produto no ar com `./catraca up`, em clone limpo do commit avaliado.
- Wave 4 integrada na `main`.

## Itens

| Item | Ação | Resultado esperado |
|---|---|---|
| F05-C01 | Check-in de `ZZZZZZZZ`; de recusado; de confirmado; do mesmo confirmado outra vez | `Ingresso inválido para este evento`; `Ingresso não confirmado`; `Entrada liberada`; `Ingresso já utilizado` |
| F05-C02 | Evento cancelado: check-in de código que era confirmado | `Evento cancelado` |
| F05-C03 | Evento cancelado: check-in de código de **outro** evento | `Ingresso inválido para este evento` |
| F05-C04 | Evento cancelado: check-in de código já usado e de código recusado | `Evento cancelado` nos dois |
| F05-C05 | 10 check-ins simultâneos do mesmo código confirmado | Uma `Entrada liberada` e nove `Ingresso já utilizado` |
| F05-C06 | Como B, participante e visitante, `POST` do check-in no evento de A com código válido | 404, 403 e 303 para `/login`; o código continua sem uso |
| F05-C07 | Como A, usar no evento 1 um código confirmado do evento 2 | `Ingresso inválido para este evento` |
| F05-C08 | Copiar o código de `/my-tickets` pendente, confirmado e recusado e fazer o check-in de cada um | `Ingresso não confirmado`, `Entrada liberada`, `Ingresso não confirmado` |

## Mapeamento

| Critério do PRD | Itens |
|---|---|
| F05-A1 | F05-C01, F05-C02 |
| F05-A2 | F05-C03, F05-C04 |
| F05-A3 | F05-C05 |
| X09 | F05-C06, F05-C07 |
| X10 | F05-C08 |
| X15 | F05-C02, F05-C04 |
