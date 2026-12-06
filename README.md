# Catraca

Venda de ingressos para eventos pequenos: vitrine, área do organizador e API de parceiros. O MVP foi construído por
agentes, e cada feature foi aprovada por um avaliador que não a implementou.

| Feature | Wave | PR | Avaliação |
|---|---|---|---|
| F01 Fundação e contas | 1 | [#1](https://github.com/RodrigoPeretta/CatracaAI/pull/1) | [10 de 10 itens](docs/features/F01-fundacao/reports/eval-01.md) |
| F02 Eventos e vitrine | 2 | [#2](https://github.com/RodrigoPeretta/CatracaAI/pull/2) | [8 de 8](docs/features/F02-eventos/reports/eval-01.md) |
| F03 Compra e pagamento | 3 | [#3](https://github.com/RodrigoPeretta/CatracaAI/pull/3) | [15 de 15](docs/features/F03-compra/reports/eval-01.md) |
| F04 API de parceiros | 4, paralela | [#5](https://github.com/RodrigoPeretta/CatracaAI/pull/5) | [13 de 13](docs/features/F04-api-parceiros/reports/eval-01.md) |
| F05 Check-in | 4, paralela | [#4](https://github.com/RodrigoPeretta/CatracaAI/pull/4) | [8 de 8](docs/features/F05-checkin/reports/eval-01.md) |
| F06 Cancelamento | 4, paralela | [#6](https://github.com/RodrigoPeretta/CatracaAI/pull/6) | [10 de 10](docs/features/F06-cancelamento/reports/eval-01.md) |
| F07 Painel | 5 | [#7](https://github.com/RodrigoPeretta/CatracaAI/pull/7) | [8 de 8](docs/features/F07-painel/reports/eval-01.md) |

## Como rodar

Pré-requisitos: Git e Docker com Compose v2. Nada mais roda na máquina, e a porta 3080 precisa estar livre.

```bash
git clone https://github.com/RodrigoPeretta/CatracaAI.git
cd CatracaAI
./catraca up
```

| Comando | O que faz |
|---|---|
| `./catraca up` | Sobe tudo, já com a seed |
| `./catraca down` | Derruba tudo; os dados ficam no volume do Docker |
| `./catraca gates` | Roda lint, tipos e testes em um banco descartável, com o produto no ar ou não |

Para usar outra porta: `CATRACA_PORT=4000 ./catraca up`. Para recomeçar do zero: `docker compose down -v`.

## Endereços

| | Endereço |
|---|---|
| Produto (`$WEB`) | `http://localhost:3080` |
| API de parceiros (`$API`) | `http://localhost:3080` (as rotas começam em `/api/partner`) |
| Área do organizador | `http://localhost:3080/organizer/events` |

## Credenciais

| Conta | E-mail | Senha |
|---|---|---|
| Organizador A | `organizador.a@catraca.test` | `catraca-a` |
| Organizador B | `organizador.b@catraca.test` | `catraca-b` |
| Participante | `participante@catraca.test` | `catraca-p` |

Chave de parceiro (`$KEY`): `catraca-parceiro-dev`

```bash
WEB=http://localhost:3080 API=http://localhost:3080 KEY=catraca-parceiro-dev
curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events"
```

## Mapa dos artefatos

| Artefato | Onde está |
|---|---|
| PRD: features, dependências, waves e critérios | [docs/PRD.md](docs/PRD.md) |
| Decisões técnicas comuns | [docs/arquitetura.md](docs/arquitetura.md) |
| Estado do projeto | [docs/estado.json](docs/estado.json) |
| Guia dos agentes | [AGENTS.md](AGENTS.md) (o [CLAUDE.md](CLAUDE.md) aponta para ele) |
| Roteiro do avaliador independente | [docs/avaliacao.md](docs/avaliacao.md) |

| Feature | Spec | Plano | Contrato | Relatórios |
|---|---|---|---|---|
| F01 Fundação e contas | [spec](docs/features/F01-fundacao/spec.md) | [plano](docs/features/F01-fundacao/plan.md) | [contrato](docs/features/F01-fundacao/contract.md) | [reports](docs/features/F01-fundacao/reports) |
| F02 Eventos e vitrine | [spec](docs/features/F02-eventos/spec.md) | [plano](docs/features/F02-eventos/plan.md) | [contrato](docs/features/F02-eventos/contract.md) | [reports](docs/features/F02-eventos/reports) |
| F03 Compra e pagamento | [spec](docs/features/F03-compra/spec.md) | [plano](docs/features/F03-compra/plan.md) | [contrato](docs/features/F03-compra/contract.md) | [reports](docs/features/F03-compra/reports) |
| F04 API de parceiros | [spec](docs/features/F04-api-parceiros/spec.md) | [plano](docs/features/F04-api-parceiros/plan.md) | [contrato](docs/features/F04-api-parceiros/contract.md) | [reports](docs/features/F04-api-parceiros/reports) |
| F05 Check-in | [spec](docs/features/F05-checkin/spec.md) | [plano](docs/features/F05-checkin/plan.md) | [contrato](docs/features/F05-checkin/contract.md) | [reports](docs/features/F05-checkin/reports) |
| F06 Cancelamento | [spec](docs/features/F06-cancelamento/spec.md) | [plano](docs/features/F06-cancelamento/plan.md) | [contrato](docs/features/F06-cancelamento/contract.md) | [reports](docs/features/F06-cancelamento/reports) |
| F07 Painel | [spec](docs/features/F07-painel/spec.md) | [plano](docs/features/F07-painel/plan.md) | [contrato](docs/features/F07-painel/contract.md) | [reports](docs/features/F07-painel/reports) |

### PRs da wave paralela

Três agentes, cada um em sua worktree, ao mesmo tempo. Horários de 06/12/2026, em Brasília:

| PR | Feature | Primeiro commit | Último commit de implementação | Último commit do PR |
|---|---|---|---|---|
| [#4](https://github.com/RodrigoPeretta/CatracaAI/pull/4/commits) | F05 Check-in | 15:30:06 | 15:31:52 | 15:36:10 |
| [#5](https://github.com/RodrigoPeretta/CatracaAI/pull/5/commits) | F04 API de parceiros | 15:30:32 | 15:32:41 | 15:32:41 |
| [#6](https://github.com/RodrigoPeretta/CatracaAI/pull/6/commits) | F06 Cancelamento | 15:30:15 | 15:32:42 | 15:37:55 |

Nos PRs #4 e #6, os commits depois da implementação são da integração com a `main`. Além de conflitos no registro de
rotas, ela revelou um choque de comportamento: um teste da F06 exigia que o evento cancelado não tivesse formulário, e a
F05 mantém o do check-in. Cada feature passava sozinha.

## Decisões

### Stack

Node 22 com TypeScript, Fastify e HTML renderizado no servidor, PostgreSQL 17, tudo em Docker. O brief não pede tempo
real nem design, então formulários HTML bastam e dispensam um frontend à parte. O PostgreSQL dá as travas e transações
de que R07 e R11 dependem, e faz também o papel de agenda do gateway, o que evita outro serviço.

### Lotação sob concorrência (R07)

O erro clássico: duas compras leem "resta uma vaga" ao mesmo tempo, e as duas gravam. Aqui, cada compra abre uma
transação e **trava a linha do evento** (`SELECT ... FOR UPDATE`) antes de contar as vagas. As compras do mesmo evento
formam fila; as de eventos diferentes não se esperam. Editar a lotação e cancelar usam a mesma trava, então também não
furam a fila. O código está em [purchase.ts](src/modules/tickets/purchase.ts).

Para provar que o teste detecta o problema, a trava foi retirada de propósito:

| 30 compras simultâneas, 5 vagas | Resultado |
|---|---|
| Sem a trava | 10 vendas, e os gates falham |
| Com a trava | 5 vendas e 25 recusas, em 10 eventos a cada execução dos gates |

### Resposta assíncrona do gateway

A compra grava no próprio ingresso o que o gateway vai responder e quando, e devolve a resposta na hora. Um worker na
aplicação aplica, a cada 250 ms, as respostas vencidas. Como a agenda fica no banco, reiniciar a aplicação não perde
compra pendente nem prende vaga.

O worker só altera ingresso que ainda está pendente. Por isso a resposta que chega depois do cancelamento não muda nada
(R11). O cancelamento troca o estado do evento e de todos os ingressos em uma só transação.

Os prazos são sorteados de 2 a 4 s e de 30 a 38 s: dentro das faixas do brief, com folga para o worker.

### Avaliação isolada do implementador

Cada avaliador foi um subagente novo do Claude Code, de contexto vazio: não viu a conversa nem o raciocínio de quem
implementou. Recebeu o commit, o contrato e o [roteiro](docs/avaliacao.md), fez um clone limpo e testou o produto no ar.
Não podia alterar código nem contrato.

As features da wave 4 foram avaliadas na `main`, depois da integração, porque os critérios que as cruzam (X15 a X18 do
PRD) não existem em uma branch isolada.

Todas passaram na primeira avaliação, e os avaliadores acharam mais do que o contrato pedia: na F01, um e-mail de 6 mil
caracteres derrubava o cadastro com erro 500, o que foi corrigido no PR #2.
