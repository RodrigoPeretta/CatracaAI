# PRD: Catraca

## 1. Produto

A Catraca vende ingressos para eventos pequenos (shows em bar, workshops, meetups). O organizador cria e opera
seus eventos; o participante compra na vitrine; sistemas parceiros vendem pela API. O pagamento passa por um
gateway externo que responde depois da compra.

A primeira tentativa falhou nas emendas: cada feature funcionava sozinha e o conjunto não. Por isso este PRD dá aos
critérios que atravessam features (seção 6) o mesmo peso dos critérios de cada uma (seção 5).

| Quem usa | O que faz |
|---|---|
| Visitante | Vê a vitrine, sem login |
| Participante | Cria conta, entra, sai, compra ingressos e vê os próprios |
| Organizador | Cria e opera os próprios eventos; a conta vem da seed |
| Parceiro | Vende ingressos pela API, autenticado por chave |

## 2. Regras de negócio

Os identificadores R01 a R13 são os do brief.

| ID | Regra |
|---|---|
| R01 | Evento tem nome, início, local, lotação (inteiro ≥ 1) e preço (> 0). O início fica no futuro ao criar e ao editar |
| R02 | Evento nasce rascunho. Só publicado e não cancelado aparece na vitrine e na API e aceita compras |
| R03 | Lotação nunca fica menor que as vagas ocupadas. Mudança de preço vale só para compras posteriores |
| R04 | Cada evento tem página de gestão com URL própria: editar, publicar, cancelar, check-in e painel |
| R05 | Ocupadas = pendentes + confirmados. Disponíveis = lotação − ocupadas; em evento cancelado, zero |
| R06 | Compra de um ingresso; nasce pendente, ocupa vaga e é respondida sem esperar o gateway |
| R07 | Sem vaga, a vitrine exibe `Ingressos esgotados` e a API responde `sold_out`. Ocupadas nunca passam da lotação, nem com compras simultâneas |
| R08 | Gateway aprova: confirmado. Recusa: recusado, e a vaga é liberada |
| R09 | Ingresso tem código único. "Meus ingressos" mostra evento, status e código |
| R10 | Check-in por código: vale a primeira situação verdadeira da lista ordenada (ver F05) |
| R11 | Cancelar evento publicado é irreversível. Em até 10 s, confirmados viram estornados e pendentes viram cancelados; resposta tardia do gateway não muda nada |
| R12 | Painel: Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados |
| R13 | Organizador só vê e opera os próprios eventos, inclusive por URL direta. Participante e visitante não acessam a área de organizador |

### Status do ingresso

| Rótulo | API | Quando |
|---|---|---|
| pendente | `pending` | Aguardando o gateway |
| confirmado | `confirmed` | Gateway aprovou |
| recusado | `declined` | Gateway recusou |
| cancelado | `cancelled` | Estava pendente quando o evento foi cancelado |
| estornado | `refunded` | Estava confirmado quando o evento foi cancelado |

Transições permitidas: `pending → confirmed | declined | cancelled` e `confirmed → refunded`. Nenhuma outra.
O check-in não é status; na API é o campo `checkedIn`.

### Interpretações do brief

Pontos que o brief deixa em aberto e como este PRD os fecha:

- O mesmo participante pode comprar mais de um ingresso do mesmo evento, um por compra.
- Só participante compra na vitrine. Organizador logado vê a vitrine sem a compra.
- A data de início passada não encerra as vendas: R02 só exige publicado e não cancelado.
- No check-in, espaços nas pontas e diferença entre maiúsculas e minúsculas são ignorados.
- A senha só precisa não ser vazia; o brief não pede política de senha.

## 3. Features

| ID | Feature | Wave |
|---|---|---|
| F01 | Fundação e contas | 1 |
| F02 | Eventos e vitrine | 2 |
| F03 | Compra e pagamento | 3 |
| F04 | API de parceiros | 4 |
| F05 | Check-in | 4 |
| F06 | Cancelamento | 4 |
| F07 | Painel | 5 |

### F01 · Fundação e contas

Ambiente do projeto (subir, derrubar, gates, seed), cadastro de participante, login e logout.

- **Consome:** nada.
- **Provê:** banco e ambiente executável; sessão com identidade e papel (participante ou organizador); bloqueio de área por papel; contas da seed.

### F02 · Eventos e vitrine

Criação, edição e publicação de eventos, página de gestão e vitrine pública.

- **Consome:** de F01, a sessão e o bloqueio por papel.
- **Provê:** evento com dados e estado (rascunho, publicado, cancelado); consulta de eventos à venda; página de gestão com verificação de dono, onde F05, F06 e F07 encaixam suas seções.

O estado "cancelado" já existe no modelo de F02; a ação que leva até ele é de F06.

### F03 · Compra e pagamento

Compra de um ingresso, gateway simulado, "Meus ingressos" e controle de vagas.

- **Consome:** de F01, a sessão do participante; de F02, o evento à venda, o preço e a lotação.
- **Provê:** operação de compra independente do canal; ingresso (id, código, status, valor pago, marca de check-in); cálculo de vagas (R05); resposta assíncrona do gateway; piso da lotação na edição (R03).

| Final do cartão | Resposta | Prazo |
|---|---|---|
| 0001 | aprovado | 2 a 5 s |
| 0002 | recusado | 2 a 5 s |
| 0003 | aprovado | 30 a 40 s |
| 0004 | recusado | 30 a 40 s |
| outro | recusado | 2 a 5 s |

Cartão sem exatamente 16 dígitos é rejeitado antes de criar o ingresso.

### F04 · API de parceiros

Três rotas de contrato fixo, com o cabeçalho `X-Api-Key`.

- **Consome:** de F02, os eventos à venda; de F03, a compra, o ingresso e as vagas.
- **Provê:** vendas pelo canal parceiro e consulta de ingresso de qualquer canal.

| Rota | Sucesso | Erros, na ordem de verificação |
|---|---|---|
| `GET /api/partner/events` | 200, lista de `id`, `name`, `startsAt`, `priceCents`, `availableSeats` | 401 `unauthorized` |
| `POST /api/partner/events/{eventId}/purchases` | 202, `ticketId`, `code`, `status` | 401 `unauthorized`, 422 `invalid_request`, 404 `event_not_available`, 409 `sold_out` |
| `GET /api/partner/tickets/{ticketId}` | 200, `ticketId`, `code`, `eventId`, `status`, `checkedIn` | 401 `unauthorized`, 404 `ticket_not_found` |

Todo erro tem o corpo `{"error":"<código>"}`.

### F05 · Check-in

O organizador informa um código na página de gestão. A primeira situação verdadeira define a mensagem:

1. Código inexistente ou de outro evento: `Ingresso inválido para este evento`
2. Evento cancelado: `Evento cancelado`
3. Ingresso não confirmado: `Ingresso não confirmado`
4. Ingresso já usado: `Ingresso já utilizado`
5. Nenhuma das anteriores: `Entrada liberada`

- **Consome:** de F02, a página de gestão, a verificação de dono e o estado do evento; de F03, o ingresso.
- **Provê:** ingresso marcado como utilizado.

### F06 · Cancelamento

O organizador cancela um evento publicado, sem volta.

- **Consome:** de F02, a página de gestão, a verificação de dono e o estado do evento; de F03, os ingressos e o gateway pendente.
- **Provê:** evento cancelado; ingressos estornados e cancelados.

### F07 · Painel

Números do evento na página de gestão.

- **Consome:** de F02, a página de gestão e a lotação; de F03, ingressos, valor pago e vagas; de F04, as vendas do parceiro; de F05, os check-ins; de F06, os estornos.
- **Provê:** visão consolidada para o organizador.

| Número | Definição |
|---|---|
| Confirmados | Ingressos confirmados, inclusive os que já entraram |
| Pendentes | Ingressos pendentes |
| Check-ins | Ingressos confirmados que já entraram |
| Vagas disponíveis | Conforme R05 |
| Receita | Soma do valor pago pelos confirmados, no preço de cada compra |
| Estornados | Ingressos estornados |

## 4. Dependências e waves

A seta vai de quem provê para quem consome.

```mermaid
graph LR
  F01[F01 Fundação e contas] --> F02[F02 Eventos e vitrine]
  F01 --> F03[F03 Compra e pagamento]
  F02 --> F03
  F02 --> F04[F04 API de parceiros]
  F03 --> F04
  F02 --> F05[F05 Check-in]
  F03 --> F05
  F02 --> F06[F06 Cancelamento]
  F03 --> F06
  F02 --> F07[F07 Painel]
  F03 --> F07
  F04 --> F07
  F05 --> F07
  F06 --> F07
```

| Wave | Features | Execução |
|---|---|---|
| 1 | F01 | sequencial |
| 2 | F02 | sequencial |
| 3 | F03 | sequencial |
| 4 | F04, F05, F06 | **paralela**, uma branch e um PR por feature |
| 5 | F07 | sequencial |

F04, F05 e F06 não dependem uma da outra para serem construídas, porque o estado do evento vem de F02 e o ingresso,
de F03. Mas elas se encontram em uso, e os critérios X15 a X18 cobrem esses encontros. Por isso a avaliação da
wave 4 acontece na `main`, depois que os três PRs foram integrados.

## 5. Critérios de aceite por feature

### F01

| ID | Critério | Regras |
|---|---|---|
| F01-A1 | Em clone limpo, um comando sobe o produto com a seed carregada, sem chave de pagamento | |
| F01-A2 | Um comando derruba tudo: nenhuma porta responde e nenhum container do projeto roda. Subir de novo funciona e as contas da seed continuam válidas | |
| F01-A3 | Um comando roda os gates, com testes automatizados, e passa | |
| F01-A4 | A seed cria dois organizadores e um participante e pode rodar de novo sem erro | |
| F01-A5 | O visitante cria conta de participante com nome, e-mail e senha, entra e sai. E-mail repetido e senha errada são rejeitados com mensagem | |
| F01-A6 | Participante e visitante não acessam a área de organizador, e o cadastro nunca cria organizador | R13 |

### F02

| ID | Critério | Regras |
|---|---|---|
| F02-A1 | O organizador cria evento válido, que nasce rascunho e tem página de gestão com URL própria | R01, R02, R04 |
| F02-A2 | Criar ou editar com início no passado, lotação não inteira ou menor que 1, preço zero ou negativo, ou campo vazio é rejeitado, e nada muda | R01 |
| F02-A3 | Rascunho não aparece na vitrine; publicado aparece, com nome, data, local e preço | R02 |
| F02-A4 | O dono edita os dados do evento na página de gestão, em rascunho ou publicado | R04 |
| F02-A5 | A lista do organizador mostra só os próprios eventos. Abrir ou enviar ação à URL de gestão de evento alheio não exibe dado nem altera nada | R13 |

### F03

| ID | Critério | Regras |
|---|---|---|
| F03-A1 | A compra na vitrine responde sem esperar o gateway, e o ingresso nasce pendente com código único | R06, R09 |
| F03-A2 | Com final 0001, o ingresso fica confirmado em até 5 s; com 0002 ou outro final, recusado em até 5 s | R08 |
| F03-A3 | Com final 0003 ou 0004, a resposta chega entre 30 e 40 s: aprovada e recusada, respectivamente | R08 |
| F03-A4 | Pendente ocupa vaga; a recusa a libera | R05, R06, R08 |
| F03-A5 | Sem vaga, a vitrine exibe `Ingressos esgotados` e nenhum ingresso é criado | R07 |
| F03-A6 | Compras simultâneas nunca passam da lotação: 30 compras para 5 vagas criam exatamente 5 ingressos, em rodadas repetidas | R07 |
| F03-A7 | "Meus ingressos" mostra evento, status e código, só dos ingressos do próprio participante | R09 |
| F03-A8 | Cartão sem 16 dígitos é rejeitado e não cria ingresso | R06 |
| F03-A9 | Reiniciar a aplicação com compra pendente não perde a resposta do gateway | R08 |

### F04

| ID | Critério | Regras |
|---|---|---|
| F04-A1 | As três rotas respondem 401 `unauthorized` sem chave ou com chave inválida | |
| F04-A2 | A listagem traz os campos, tipos e status do contrato, com `availableSeats` conforme R05 | R02, R05 |
| F04-A3 | A compra responde 202 com `ticketId`, `code` e `status` igual a `pending` | R06 |
| F04-A4 | Os erros da compra seguem a ordem 422, 404, 409, inclusive com JSON malformado (422) | R02, R07 |
| F04-A5 | A consulta traz os campos do contrato; ingresso inexistente responde 404 `ticket_not_found` | R08 |
| F04-A6 | Em duas rodadas com evento novo de lotação 5, 30 compras simultâneas dão exatamente 5 respostas 202 e 25 respostas 409 | R07 |

### F05

| ID | Critério | Regras |
|---|---|---|
| F05-A1 | Cada situação da lista exibe a mensagem exata | R10 |
| F05-A2 | Com mais de uma situação verdadeira, vale a primeira da ordem | R10 |
| F05-A3 | Dois check-ins simultâneos do mesmo código liberam uma entrada só | R10 |

### F06

| ID | Critério | Regras |
|---|---|---|
| F06-A1 | Só evento publicado pode ser cancelado; rascunho e já cancelado, não | R11 |
| F06-A2 | O cancelado não pode ser editado nem republicado, nem por formulário aberto antes do cancelamento | R11 |
| F06-A3 | Em até 10 s, confirmados ficam estornados e pendentes ficam cancelados; recusados não mudam | R11 |

### F07

| ID | Critério | Regras |
|---|---|---|
| F07-A1 | A página de gestão exibe os seis números com os rótulos do brief e receita em reais (`R$ 350,00`) | R04, R12 |
| F07-A2 | Evento sem vendas mostra zeros e vagas disponíveis igual à lotação | R05, R12 |
| F07-A3 | Os números são do evento aberto e só o dono os vê | R12, R13 |

## 6. Critérios cross-feature

### Um ou mais por dependência do grafo

| ID | Dependência | Critério | Regras |
|---|---|---|---|
| X01 | F01 → F02 | O organizador da seed faz login e cria um evento que pertence a ele; o outro organizador da seed não o vê, e o participante da seed e o visitante não veem dado dele pela URL de gestão | R13 |
| X02 | F01 → F03 | Conta recém-criada compra e vê o ingresso em "Meus ingressos"; o visitante é levado ao login; organizador não compra | R06, R09 |
| X03 | F02 → F03 | Só evento publicado aceita compra: envio direto contra rascunho é recusado | R02 |
| X04 | F02 → F03 | Reduzir a lotação abaixo das vagas ocupadas é rejeitado e aumentar é aceito, inclusive com compras simultâneas à edição | R03, R05 |
| X05 | F02 → F03 | Após mudar o preço, ingresso antigo mantém o valor pago e o novo usa o preço novo | R03 |
| X06 | F02 → F04 | Rascunho fica fora da listagem da API; ao ser publicado, entra com preço e vagas corretos | R02 |
| X07 | F03 → F04 | Venda da vitrine reduz `availableSeats`; com a lotação tomada por ela, a API responde `sold_out`, e a venda da API esgota a vitrine | R05, R07 |
| X08 | F03 → F04 | A compra da API passa pelo gateway: a consulta mostra `confirmed` ou `declined`, e a recusa devolve a vaga à listagem. Ingresso da vitrine também é consultável | R08 |
| X09 | F02 → F05 | Só o dono faz check-in, na página de gestão; código de um evento é inválido em outro | R10, R13 |
| X10 | F03 → F05 | O código exibido em "Meus ingressos" libera a entrada quando confirmado e é barrado quando pendente ou recusado | R08, R09, R10 |
| X11 | F02 → F06 | O dono cancela na página de gestão e o evento sai da vitrine; outro organizador não consegue cancelar | R11, R13 |
| X12 | F03 → F06 | Compra pendente de cartão lento fica cancelada e continua assim depois que o gateway responde | R11 |
| X13 | F03 → F06 | Cancelamento simultâneo a compras e a respostas do gateway não deixa ingresso pendente ou confirmado; "Meus ingressos" mostra o status final | R06, R11 |
| X14 | F02 → F07 | Editar a lotação muda Vagas disponíveis no painel | R03, R12 |
| X19 | F03 → F07 | Com vendas antes e depois de mudar o preço, a Receita soma o valor de cada compra; pendentes e recusados não entram | R03, R12 |
| X20 | F04 → F07 | Vendas da vitrine e da API somam no mesmo painel | R12 |
| X21 | F05 → F07 | Entrada liberada soma 1 em Check-ins e não altera Confirmados nem Receita; tentativa barrada não soma | R10, R12 |
| X22 | F06 → F07 | Após cancelar, mesmo com check-in feito: Confirmados, Pendentes, Check-ins e Vagas 0, Receita R$ 0,00 e Estornados com os antigos confirmados | R11, R12 |

### Encontros entre features da wave 4

| ID | Encontro | Critério | Regras |
|---|---|---|---|
| X15 | F05 e F06 | Em evento cancelado, o check-in de ingresso antes confirmado dá `Evento cancelado` (ou a mensagem substitui o campo) | R10, R11 |
| X16 | F04 e F06 | Evento cancelado sai da listagem, e a compra responde 404 `event_not_available` | R02, R11 |
| X17 | F04 e F06 | Ingressos da API também viram `refunded` e `cancelled`, e a consulta mostra isso | R11 |
| X18 | F04 e F05 | Código vendido pela API passa no check-in, e a consulta mostra `checkedIn` igual a `true` | R10 |

## 7. Fora de escopo

- Deploy e qualquer ambiente além do local.
- Gateway de pagamento real, e-mail e notificações.
- App mobile e qualidade visual.
- Cadastro de organizador pelo produto.
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência pelo participante.
- Atualização em tempo real: recarregar a página basta.
- Tratamento de fuso horário: o produto usa um só, o de Brasília.
