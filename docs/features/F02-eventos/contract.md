# F02 · Eventos e vitrine: contrato

Como avaliar: [docs/avaliacao.md](../../avaliacao.md).

## Pré-requisitos

- Docker e Git; produto no ar com `./catraca up`, em clone limpo do commit avaliado.
- Contas da seed. Datas com pelo menos um dia de folga.

## Itens

| Item | Ação | Resultado esperado |
|---|---|---|
| F02-C01 | Como A, `POST /organizer/events` válido | 303 para `/organizer/events/{id}`; a página mostra os dados e o estado rascunho |
| F02-C02 | Criar com: início ontem; lotação 0; lotação 1,5; preço 0; preço negativo; nome vazio | Cada um responde 422 com mensagem; a lista não ganha evento |
| F02-C03 | Editar evento válido com cada um dos valores acima | 422, e a página de gestão mantém os dados anteriores |
| F02-C04 | Deslogado, `GET /` e `GET /events/{id}` com o evento em rascunho | O nome não aparece; 404 |
| F02-C05 | Publicar e repetir | A vitrine mostra nome, data, local e preço; a página responde 200 |
| F02-C06 | Editar o nome e o preço, em rascunho e depois de publicado | Os dados novos aparecem na gestão e na vitrine |
| F02-C07 | Como B, ver a lista, abrir a URL de gestão do evento de A e enviar edição e publicação | A lista não mostra o evento; tudo responde 404 sem dado dele; como A, nada mudou |
| F02-C08 | Login de A com a conta da seed, criar e publicar evento; abrir a URL de gestão como B, como participante da seed e sem sessão, **seguindo redirecionamentos** | B 404; participante 403; visitante no login. Nenhuma resposta contém nome, local ou números do evento |

## Mapeamento

| Critério do PRD | Itens |
|---|---|
| F02-A1 | F02-C01 |
| F02-A2 | F02-C02, F02-C03 |
| F02-A3 | F02-C04, F02-C05 |
| F02-A4 | F02-C06 |
| F02-A5 | F02-C07 |
| X01 | F02-C08 |
