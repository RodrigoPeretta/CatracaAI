# F03 · Compra e pagamento: contrato

Como avaliar: [docs/avaliacao.md](../../avaliacao.md).

## Pré-requisitos

- Docker e Git; produto no ar com `./catraca up`, em clone limpo do commit avaliado.
- Eventos publicados criados pela interface. Prazos do gateway no modo padrão.

## Itens

| Item | Ação | Resultado esperado |
|---|---|---|
| F03-C01 | Como participante, comprar com final 0001 e medir o tempo da resposta | 303 em menos de 1 s; `/my-tickets` mostra pendente e um código |
| F03-C02 | Repetir a compra e comparar os códigos | Os códigos são diferentes |
| F03-C03 | Comprar com 0001, 0002 e 9999 e consultar após 5 s | Confirmado, recusado, recusado |
| F03-C04 | Comprar com 0003 e 0004; consultar aos 28 s e aos 41 s | Pendentes aos 28 s; confirmado e recusado aos 41 s |
| F03-C05 | Evento de lotação 1: comprar com 0004; ver a vitrine; esperar 41 s | `Ingressos esgotados` enquanto pendente; volta a vender após a recusa |
| F03-C06 | Com o evento lotado, `GET /`, `GET /events/{id}` e `POST` da compra | Todos exibem `Ingressos esgotados`; o POST responde 409 e nenhum ingresso nasce |
| F03-C07 | 30 `POST` simultâneos em evento novo de lotação 5, três rodadas | Em cada rodada, 5 respostas 303 e 25 respostas 409; 5 ingressos no banco |
| F03-C08 | Ver `/my-tickets` com dois participantes diferentes | Cada um vê evento, status e código só dos seus |
| F03-C09 | Comprar com 15 dígitos, 17 dígitos, letras e vazio | 422, e nenhum ingresso nasce |
| F03-C10 | Comprar com 0003, reiniciar a `app` e esperar 45 s | O ingresso fica confirmado |
| F03-C11 | Criar conta nova, comprar e ver `/my-tickets`; tentar comprar sem sessão e como organizador | O ingresso aparece; 303 para `/login`; 403 |
| F03-C12 | `POST` da compra contra evento em rascunho | 404, e nenhum ingresso nasce |
| F03-C13 | Com 2 vagas ocupadas, editar a lotação para 1 e depois para 3 | 409 e lotação mantida; depois aceito |
| F03-C14 | Lotação 10: disparar 30 compras e, ao mesmo tempo, várias edições da lotação para 5; repetir em três eventos | Nunca há mais vagas ocupadas que a lotação final |
| F03-C15 | Comprar a R$ 100,00, mudar para R$ 150,00 e comprar de novo; ler `paid_cents` no banco | 10000 e 15000 |

## Mapeamento

| Critério do PRD | Itens |
|---|---|
| F03-A1 | F03-C01, F03-C02 |
| F03-A2 | F03-C03 |
| F03-A3 | F03-C04 |
| F03-A4 | F03-C05 |
| F03-A5 | F03-C06 |
| F03-A6 | F03-C07 |
| F03-A7 | F03-C08 |
| F03-A8 | F03-C09 |
| F03-A9 | F03-C10 |
| X02 | F03-C11 |
| X03 | F03-C12 |
| X04 | F03-C13, F03-C14 |
| X05 | F03-C15 |
