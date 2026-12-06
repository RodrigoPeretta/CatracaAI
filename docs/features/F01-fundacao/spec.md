# F01 · Fundação e contas: spec

O que a feature faz está no [PRD](../../PRD.md); o que é comum a todas, na [arquitetura](../../arquitetura.md).

Entrega o ambiente do projeto e as contas. É a base de todas as outras, então define as peças que elas reutilizam.

## Decisões

| Decisão | Por quê | Descartado |
|---|---|---|
| Migrations e seed no boot da `app` | Subir é um comando só; não há passo esquecível | Container de seed à parte |
| Seed com `INSERT ... ON CONFLICT DO NOTHING` | Pode rodar a cada boot | Apagar e recriar, que perderia dados |
| Sessão no banco, cookie opaco | Logout invalida de verdade e sobrevive a reinício | JWT |
| Senha com `scrypt` do Node | Sem dependência nativa para compilar em ARM | bcrypt |
| Gates em outro projeto Compose, banco em `tmpfs` | Rodar com o produto no ar não toca nos dados dele | Reusar o banco do produto |
| Volume preservado no `down` | Subir de novo mantém os eventos criados | `down -v` |

## Interfaces providas

- `query` e `withTransaction(fn)` em `src/shared/db.ts`.
- `request.user`: `{ id, name, email, role } | null`.
- `requireRole('participant' | 'organizer')`: pre-handler com as respostas descritas na arquitetura.
- `html` e `page()` em `src/shared/html.ts`: escape e layout com navegação por papel.
- `buildApp()` e utilitários de teste para subir a aplicação contra o banco dos gates.

## Comportamento

- `/signup` cria sempre `participant`, qualquer que seja o campo extra enviado, e já deixa logado. E-mail repetido: 409 com `E-mail já cadastrado`. Campo vazio ou e-mail malformado: 422.
- `/login` errado: 401 com `E-mail ou senha inválidos`. Certo: participante vai para `/`; organizador, para `/organizer/events`.
- `/` e `/organizer/events` existem como páginas vazias até F02.

## Seed

| Papel | Nome | E-mail | Senha |
|---|---|---|---|
| Organizador A | Ana Organizadora | `organizador.a@catraca.test` | `catraca-a` |
| Organizador B | Beto Organizador | `organizador.b@catraca.test` | `catraca-b` |
| Participante | Paula Participante | `participante@catraca.test` | `catraca-p` |
