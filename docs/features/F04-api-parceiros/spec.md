# F04 · API de parceiros: spec

O que a feature faz está no [PRD](../../PRD.md); o que é comum a todas, na [arquitetura](../../arquitetura.md).

Entrega as três rotas de contrato fixo. Consome de F02 `listEventsOnSale`; de F03, `purchaseTicket`, `availableSeats` e `findTicket`.

## Decisões

| Decisão | Por quê | Descartado |
|---|---|---|
| Plugin Fastify com verificação da chave no primeiro hook | O 401 vem antes de tudo, inclusive da leitura do corpo | Verificar em cada rota |
| Validação do corpo na própria rota | O padrão do Fastify responde 400 em JSON malformado; o contrato pede 422 | Schema do Fastify |
| Mesma `purchaseTicket` da vitrine | Uma regra de vagas para os dois canais | Compra própria da API |
| Chave em `PARTNER_API_KEY`, com padrão de desenvolvimento | Sobe sem configuração | Tabela de chaves |

## Comportamento

- Chave padrão: `catraca-parceiro-dev`.
- Corpo ausente, JSON malformado, outro `Content-Type`, campo faltando, e-mail malformado ou `cardNumber` que não seja texto de 16 dígitos: 422.
- URL malformada (`%ZZ`) ou id longo demais o Fastify recusa antes dos hooks; as opções do servidor os levam à API como id inexistente.
- Caminho ou método desconhecido, com chave válida: 404 `not_found`. Falha inesperada: 500 `internal_error`.
- A compra grava `buyer_user_id` nulo.
- `startsAt` em ISO 8601 com `-03:00`. `checkedIn` é verdadeiro quando `checked_in_at` está preenchido.

## Arquivos

`src/modules/partner-api/` e `tests/partner-api.test.ts`. Fora deles, só o registro em `src/app.ts`, com as opções do servidor, e a chave em `src/shared/config.ts`.
