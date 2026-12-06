# F02 · Eventos e vitrine: spec

O que a feature faz está no [PRD](../../PRD.md); o que é comum a todas, na [arquitetura](../../arquitetura.md).

Entrega o evento, a página de gestão e a vitrine. Consome de F01 a sessão e `requireRole`.

## Decisões

| Decisão | Por quê | Descartado |
|---|---|---|
| Uma função, `loadOwnedEvent`, para toda rota de gestão | A verificação de dono (R13) fica em um lugar só | Verificar em cada rota |
| Seções da gestão em um registro | F05, F06 e F07 acrescentam uma seção sem reescrever a página | Página única editada por todos |
| Edição sob a trava do evento | F03 encaixa o piso da lotação na mesma transação | Checar antes, fora da transação |
| `cancelled` já no modelo | Consultas e bloqueios nascem certos; F06 só aciona | Migration na wave paralela |

## Interfaces providas

- `loadOwnedEvent(request)`: o evento do organizador logado, ou 404.
- `lockEvent(tx, eventId)`: lê com `FOR UPDATE`.
- `listEventsOnSale()` e `findEventOnSale(id)`: só publicados e não cancelados.
- `sendManagementPage(reply, event, { message })`: responde com a página de gestão e uma mensagem.
- `managementSections`: lista de `(event) => Promise<Html>`, renderizada em ordem na página de gestão.

## Comportamento

- Campos do formulário: `name`, `venue`, `startsAt` (`AAAA-MM-DDTHH:mm`), `capacity`, `price`.
- A validação é a mesma ao criar e editar. Lotação e preço têm teto de 1.000.000 para caber no tipo do banco.
- Publicar só a partir de rascunho; nos demais estados, 409. Editar evento cancelado: 409.
- `/events/:id` de rascunho ou cancelado: 404.
- Evento cancelado continua na lista do dono, com o estado indicado.
