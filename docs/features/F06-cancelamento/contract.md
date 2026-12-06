# F06 · Cancelamento: contrato

Como avaliar: [docs/avaliacao.md](../../avaliacao.md).

## Pré-requisitos

- Docker e Git; produto no ar com `./catraca up`, em clone limpo do commit avaliado.
- Wave 4 integrada na `main`. Prazos do gateway no modo padrão.

## Itens

| Item | Ação | Resultado esperado |
|---|---|---|
| F06-C01 | Cancelar rascunho; cancelar publicado; cancelar de novo | 409; 303 e estado cancelado; 409 |
| F06-C02 | Em cancelado, ver a gestão e enviar `POST` de edição e de publicação | Sem formulário de edição; 409 nos dois; dados e estado iguais |
| F06-C03 | Evento com confirmado, pendente (0003) e recusado: cancelar e consultar em até 10 s | Estornado, cancelado e recusado |
| F06-C04 | Cancelar como A e ver a vitrine e `/events/{id}` | O evento some; 404 |
| F06-C05 | Como B, participante e visitante, `POST` de cancelamento no evento de A | 404, 403 e 303 para `/login`; o evento segue publicado |
| F06-C06 | Comprar com 0003 e 0004, cancelar antes dos 30 s e consultar 45 s após a compra | Os dois seguem cancelados |
| F06-C07 | Disparar 30 compras e, no meio, cancelar; repetir em três eventos, um deles cerca de 3 s após as compras | Depois de 10 s, nenhum ingresso pendente ou confirmado nesses eventos |
| F06-C08 | Ver `/my-tickets` do participante com ingressos estornado e cancelado | Os rótulos aparecem certos |
| F06-C09 | Cancelar e listar pela API; comprar pela API | Ausente; 404 `event_not_available` |
| F06-C10 | Comprar pela API com 0001 e 0003, esperar a confirmação do primeiro, cancelar e consultar | `refunded` e `cancelled` |

## Mapeamento

| Critério do PRD | Itens |
|---|---|
| F06-A1 | F06-C01 |
| F06-A2 | F06-C02 |
| F06-A3 | F06-C03 |
| X11 | F06-C04, F06-C05 |
| X12 | F06-C06 |
| X13 | F06-C07, F06-C08 |
| X16 | F06-C09 |
| X17 | F06-C10 |
