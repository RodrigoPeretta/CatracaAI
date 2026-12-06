# F07 · Painel: contrato

Como avaliar: [docs/avaliacao.md](../../avaliacao.md).

## Pré-requisitos

- Docker e Git; produto no ar com `./catraca up`, em clone limpo do commit avaliado.
- F01 a F06 na `main`.

## Itens

| Item | Ação | Resultado esperado |
|---|---|---|
| F07-C01 | Abrir a gestão de evento com vendas | Os seis rótulos exatos e a receita no formato `R$ 350,00` |
| F07-C02 | Abrir a gestão de evento novo de lotação 7 | Vagas disponíveis 7, receita `R$ 0,00` e os demais 0 |
| F07-C03 | Vender em dois eventos de A e abrir os dois; abrir um deles como B | Cada painel mostra só o seu; B recebe 404 |
| F07-C04 | Com 1 vaga ocupada, editar a lotação de 2 para 5 | Vagas disponíveis passa de 1 para 4 |
| F07-C05 | Confirmar 2 a R$ 100,00, mudar o preço para R$ 150,00, confirmar 1, recusar 1 e deixar 1 pendente (0003) | Confirmados 3, Pendentes 1 e Receita `R$ 350,00` |
| F07-C06 | Confirmar 1 na vitrine e 1 na API | Confirmados 2 e a receita soma os dois |
| F07-C07 | Check-in liberado, repetido e de código inválido | Check-ins 1; Confirmados e Receita iguais |
| F07-C08 | Evento com confirmado que já entrou, outro confirmado e um pendente: cancelar | Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita `R$ 0,00` e Estornados 2 |

## Mapeamento

| Critério do PRD | Itens |
|---|---|
| F07-A1 | F07-C01 |
| F07-A2 | F07-C02 |
| F07-A3 | F07-C03 |
| X14 | F07-C04 |
| X19 | F07-C05 |
| X20 | F07-C06 |
| X21 | F07-C07 |
| X22 | F07-C08 |
