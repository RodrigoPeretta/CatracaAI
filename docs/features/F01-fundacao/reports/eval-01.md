# F01 · Fundação e contas: avaliação 01

| Campo | Valor |
|---|---|
| Feature | F01 · Fundação e contas |
| Data e hora | 2026-12-06 15:00 -0300 |
| Commit avaliado | `c8d69c69354648c988b090ab4dfa17d462f8e295` |
| Ferramenta | Claude Code (subagente de contexto vazio) |
| Modelo | claude-opus-5-5 |
| Resultado geral | **APROVADO** (10 de 10 itens) |

Ambiente: clone limpo, `COMPOSE_PROJECT_NAME=catraca-eval-f01` e `CATRACA_PORT=3181`, usados só como isolamento.
Nos comandos, `$B` é `http://localhost:3181`. As sessões usam cookie jar do curl.

## F01-C01: APROVADO

```
$ ./catraca up
 Volume "catraca-eval-f01_db-data"  Created
 Container catraca-eval-f01-app-1  Healthy
Catraca no ar: http://localhost:3181
exit 0
$ curl -i $B/health   -> HTTP/1.1 200 OK   {"status":"ok"}
$ curl -i $B/         -> HTTP/1.1 200 OK   <h1>Eventos</h1>
```

Nenhuma chave nem arquivo `.env`. A primeira subida aproveitou camadas em cache do Docker; depois dela, `docker compose build --no-cache app` também terminou com código 0.

## F01-C02: APROVADO

```
$ ./catraca down
 Container catraca-eval-f01-app-1  Removed
 Container catraca-eval-f01-db-1  Removed
 Network catraca-eval-f01_default  Removed
exit 0
$ docker ps -a --filter label=com.docker.compose.project=catraca-eval-f01
(vazio)
$ curl $B/health
curl: (7) Failed to connect to localhost port 3181
```

## F01-C03: APROVADO

```
$ ./catraca up   -> exit 0
$ curl $B/login --data-urlencode email=... --data-urlencode password=...
organizador.a 303 -> /organizer/events
organizador.b 303 -> /organizer/events
participante  303 -> /
```

## F01-C04: APROVADO

```
$ ./catraca gates
> eslint .
> tsc
> vitest run
 ✓ tests/accounts.test.ts (7 tests)
      Tests  7 passed (7)
exit 0
$ docker ps -a | grep catraca
catraca-eval-f01-app-1
catraca-eval-f01-db-1
```

- `/health` consultado em laço durante os gates: 20 respostas, todas 200.
- Hash da tabela `users` do produto igual antes e depois.
- Os gates reprovam de verdade: em cópias descartáveis do clone, uma variável não usada saiu com código 1 (`no-unused-vars`), um erro de tipo com 2 (`TS2322`) e a troca de 409 por 400 no cadastro com 1 (`expected 400 to be 409`).

## F01-C05: APROVADO

```
$ docker compose restart app   (três vezes)
$ psql: select role, count(*) from users where email in (<os três da seed>) group by role
organizer|2
participant|1
```

O resultado é o mesmo antes, depois dos reinícios e depois de recriar o container. O total de usuários (12) e o de organizadores (2) também não mudaram.

## F01-C06: APROVADO

```
POST /signup (e-mail novo)                     -> 303 para /  (a navegação mostra o nome e "Sair")
GET  /organizer/events com a sessão            -> 403
POST /logout                                   -> 303 para /
GET  /organizer/events após o logout           -> 303 para /login
GET  /organizer/events com o cookie antigo     -> 303 para /login
POST /login                                    -> 303 para /
GET  /organizer/events com a nova sessão       -> 403
```

O reenvio do cookie antigo mostra que a sessão é invalidada no servidor. O mesmo ocorreu com a sessão de um organizador.

## F01-C07: APROVADO

```
POST /signup, e-mail repetido                       -> 409  E-mail já cadastrado
POST /signup, o mesmo em maiúsculas e com espaços   -> 409  E-mail já cadastrado
POST /login, senha errada                           -> 401  E-mail ou senha inválidos
POST /login, e-mail inexistente                     -> 401  E-mail ou senha inválidos
```

A senha original continuou valendo após o cadastro repetido. Oito cadastros simultâneos com o mesmo e-mail: um 303 e sete 409.

## F01-C08: APROVADO

```
GET /organizer/events sem sessão              -> 303 para /login
GET /organizer/events com cookie forjado      -> 303 para /login
GET /organizer/events como participante       -> 403  Acesso negado
GET /organizer/events como organizador A e B  -> 200  Meus eventos
```

Como participante, `HEAD` e `/organizer/%65vents` também deram 403; as variações com barra extra deram 404.

## F01-C09: APROVADO

Com `?role=organizer` na URL, um cadastro para cada corpo abaixo:

```
role=organizer                  -> 303; /organizer/events -> 403
role=organizer&role=organizer   -> 303; /organizer/events -> 403
role[]=organizer                -> 303; /organizer/events -> 403
__proto__[role]=organizer       -> 303; /organizer/events -> 403
user[role]=organizer            -> 303; /organizer/events -> 403
JSON com "role":"organizer"     -> 303; /organizer/events -> 403   (sem o parâmetro na URL)
```

No banco, todas as contas criadas têm `role = participant`.

## F01-C10: APROVADO

Leitura dos arquivos. `AGENTS.md` traz os três comandos (`up`, `down`, `gates`), o mapa dos artefatos e oito regras; os arquivos que ele liga existem. `CLAUDE.md` contém `Leia e siga o @AGENTS.md.`

## Observações fora do contrato

1. `POST /signup` com e-mail muito longo (cerca de 6 mil caracteres) responde 500 em vez de 422. Log: `index row size 6024 exceeds btree version 4 maximum 2704`. O produto segue no ar. Um limite de tamanho no campo resolve.
2. Erros gerados pelo framework aparecem em inglês: `Unsupported Media Type` (415) e o JSON `FST_ERR_BAD_URL` (400).
