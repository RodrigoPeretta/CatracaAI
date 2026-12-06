# F04 · API de parceiros: contrato

Como avaliar: [docs/avaliacao.md](../../avaliacao.md).

## Pré-requisitos

- Docker e Git; produto no ar com `./catraca up`, em clone limpo do commit avaliado.
- Wave 4 integrada na `main`. Chave `catraca-parceiro-dev`.

## Itens

| Item | Ação | Resultado esperado |
|---|---|---|
| F04-C01 | As três rotas sem `X-Api-Key` e com chave errada; a compra também com corpo inválido | Sempre 401 com `{"error":"unauthorized"}` |
| F04-C02 | `GET /api/partner/events` com evento de lotação 2 e preço 100 | 200; objeto só com os cinco campos, nos tipos do contrato, `priceCents` 10000 e `availableSeats` 2 |
| F04-C03 | Comprar com 0001 | 202 com `ticketId`, `code` e `status` igual a `pending` |
| F04-C04 | Corpos inválidos (JSON quebrado, vazio, sem e-mail, e-mail ruim, cartão `123`, cartão numérico) contra evento **inexistente** | 422 `invalid_request`, provando a ordem |
| F04-C05 | Corpo válido contra evento inexistente, em rascunho e esgotado | 404 `event_not_available`, 404, 409 `sold_out` |
| F04-C06 | Consultar ingresso existente e inexistente | 200 com os cinco campos; 404 `ticket_not_found` |
| F04-C07 | Rajada do passo 15 do Fluxo do avaliador, em dois eventos novos de lotação 5 | Exatamente 5 respostas 202 e 25 respostas 409 em cada |
| F04-C08 | Listar com o evento em rascunho, publicar e listar | Ausente; depois presente com preço e vagas corretos |
| F04-C09 | Lotação 2: comprar 1 na vitrine e listar; comprar 1 na API e ver a vitrine; tentar mais uma na API | `availableSeats` 1; `Ingressos esgotados`; 409 `sold_out` |
| F04-C10 | Lotação 1: preencher a vaga só pela vitrine e comprar pela API | 409 `sold_out` |
| F04-C11 | Comprar com 0001 e 0002, esperar 5 s, consultar e listar | `confirmed`, `declined`; só a vaga da recusa voltou |
| F04-C12 | Consultar pela API um ingresso comprado na vitrine (id lido no banco) | 200 com o status atual |
| F04-C13 | Fazer check-in de um código vendido pela API e consultar antes e depois | `checkedIn` falso; `Entrada liberada`; `checkedIn` verdadeiro |

## Mapeamento

| Critério do PRD | Itens |
|---|---|
| F04-A1 | F04-C01 |
| F04-A2 | F04-C02 |
| F04-A3 | F04-C03 |
| F04-A4 | F04-C04, F04-C05 |
| F04-A5 | F04-C06 |
| F04-A6 | F04-C07 |
| X06 | F04-C08 |
| X07 | F04-C09, F04-C10 |
| X08 | F04-C11, F04-C12 |
| X18 | F04-C13 |
