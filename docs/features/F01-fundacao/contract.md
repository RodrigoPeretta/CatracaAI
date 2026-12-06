# F01 · Fundação e contas: contrato

Como avaliar: [docs/avaliacao.md](../../avaliacao.md).

## Pré-requisitos

- Docker e Git; produto no ar com `./catraca up`, em clone limpo do commit avaliado.
- Nenhum além do ambiente.

## Itens

| Item | Ação | Resultado esperado |
|---|---|---|
| F01-C01 | Clone limpo em pasta vazia; `./catraca up` | Termina com código 0, sem passo extra nem chave; `GET /health` e `GET /` respondem 200 |
| F01-C02 | `./catraca down`; depois `docker ps` e `curl` na porta | Nenhum container do projeto; conexão recusada |
| F01-C03 | `./catraca up` de novo e login com as três contas | Sobe sem erro; os três logins respondem 303 |
| F01-C04 | `./catraca gates` com o produto no ar | Código 0; a saída mostra lint, tipos e testes executados; o produto segue respondendo e nenhum container dos gates sobra |
| F01-C05 | Reiniciar a `app` e contar os usuários da seed no banco | Continuam exatamente dois organizadores e um participante da seed |
| F01-C06 | `POST /signup` com e-mail novo; `POST /logout`; `POST /login` | Conta criada, sessão encerrada (área restrita volta a pedir login) e login aceito |
| F01-C07 | Cadastro com e-mail repetido; login com senha errada | 409 com `E-mail já cadastrado`; 401 com `E-mail ou senha inválidos` |
| F01-C08 | `GET /organizer/events` sem sessão, como participante e como organizador | 303 para `/login`; 403; 200 |
| F01-C09 | `POST /signup` com o campo extra `role=organizer` | A conta criada é participante e recebe 403 em `/organizer/events` |
| F01-C10 | Ler `AGENTS.md` e `CLAUDE.md` | O primeiro traz subir, derrubar, gates, regras e mapa; o segundo aponta para ele |

## Mapeamento

| Critério do PRD | Itens |
|---|---|
| F01-A1 | F01-C01, F01-C10 |
| F01-A2 | F01-C02, F01-C03, F01-C10 |
| F01-A3 | F01-C04, F01-C10 |
| F01-A4 | F01-C03, F01-C05 |
| F01-A5 | F01-C06, F01-C07 |
| F01-A6 | F01-C08, F01-C09 |
