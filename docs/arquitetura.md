# Arquitetura

Decisões que valem para todas as features. Cada spec registra só o que é próprio dela.

## Stack

Node 22, TypeScript, Fastify com HTML renderizado no servidor, PostgreSQL 17 e Vitest. Tudo roda em Docker; a máquina
hospedeira só precisa de Docker. Não há framework de frontend: formulários HTML comuns bastam e podem ser testados com `curl`.

| Serviço | Papel | Porta no host |
|---|---|---|
| `app` | Site, API e worker do gateway | 3080 (`CATRACA_PORT` muda) |
| `db` | PostgreSQL | nenhuma |

## Comandos

| Comando | O que faz |
|---|---|
| `./catraca up` | Constrói, sobe e espera ficar saudável. Migrations e seed rodam no boot da `app` |
| `./catraca down` | Derruba tudo. O volume do banco é preservado |
| `./catraca gates` | Lint, tipos e testes em um projeto Compose separado, com banco descartável |

`COMPOSE_PROJECT_NAME` e `CATRACA_PORT` isolam worktrees que rodam ao mesmo tempo.

## Estrutura

```
catraca                    comandos
compose.yaml               produto
compose.gates.yaml         gates
migrations/NNN-nome.sql    aplicadas em ordem, uma vez
src/server.ts              boot: migrations, seed, worker, HTTP
src/app.ts                 buildApp(): registra as rotas dos módulos
src/shared/                config, banco, html, dinheiro, datas, ids
src/modules/<modulo>/      accounts, events, tickets, gateway, partner-api, checkin, cancellation, dashboard
tests/                     testes por feature, contra PostgreSQL real
```

## Modelo de dados

| Tabela | Colunas | Feature |
|---|---|---|
| `users` | id, name, email (único, minúsculo), password_hash, role (`participant`, `organizer`) | F01 |
| `sessions` | token_hash, user_id, expires_at | F01 |
| `events` | id, organizer_id, name, venue, starts_at, capacity, price_cents, status (`draft`, `published`, `cancelled`) | F02 |
| `tickets` | id, event_id, buyer_user_id (nulo na API), buyer_email, code (único), status, paid_cents, checked_in_at, gateway_outcome, gateway_due_at, created_at | F03 |

F02 e F03 já criam `cancelled` e `checked_in_at`, então a wave paralela não precisa de migration.

## Concorrência

1. **A linha do evento é a trava.** Compra, edição, publicação, cancelamento e check-in abrem transação com
   `SELECT ... FROM events WHERE id = $1 FOR UPDATE` e só então leem e escrevem. Vagas são contadas dentro da trava.
2. **Transição de status é condicional.** O worker do gateway só altera `WHERE status = 'pending'`, então a resposta
   atrasada de um ingresso cancelado não encontra linha.
3. **O worker nunca espera por linha.** Ele seleciona com `FOR UPDATE SKIP LOCKED`, o que evita deadlock com o cancelamento.
   Não precisa da trava do evento porque só mantém ou reduz as vagas ocupadas.

## Rotas

| Rota | Acesso | Feature |
|---|---|---|
| `GET /health` | público | F01 |
| `GET, POST /signup` e `/login`; `POST /logout` | público | F01 |
| `GET /` e `GET /events/:id` | público | F02 |
| `GET /organizer/events`, `GET /organizer/events/new`, `POST /organizer/events` | organizador | F01 (bloqueio), F02 |
| `GET, POST /organizer/events/:id` (gestão, edição) e `POST .../publish` | dono | F02 |
| `POST /events/:id/purchases` e `GET /my-tickets` | participante | F03 |
| `/api/partner/*` | chave | F04 |
| `POST /organizer/events/:id/check-in` | dono | F05 |
| `POST /organizer/events/:id/cancel` | dono | F06 |

### Respostas da área web

- Sucesso de formulário: 303 para a página seguinte. Dado inválido: 422 com o formulário e a mensagem. Conflito de regra: 409 com a mensagem.
- Visitante em área restrita: 303 para `/login`. Papel errado: 403. Evento alheio ou inexistente: 404.
- **Acesso negado nunca redireciona para a vitrine**, porque ela exibiria dados públicos do mesmo evento.

## Convenções

- Dinheiro em centavos inteiros. O formulário aceita `100`, `100,00` e `100.00`; a tela mostra `R$ 100,00`.
- Datas em `America/Sao_Paulo`; na API, ISO 8601 com `-03:00`.
- Ids com prefixo (`usr_`, `evt_`, `tkt_`). Código do ingresso: 8 caracteres maiúsculos, sem `0`, `O`, `1` e `I`.
- Cookie de sessão `catraca_session`: `HttpOnly`, `SameSite=Lax`, sem `Secure`, porque o produto só roda em `http` local.
- Todo HTML passa pelo helper que escapa valores.
