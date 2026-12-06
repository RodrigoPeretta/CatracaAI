# F07 · Painel: spec

O que a feature faz está no [PRD](../../PRD.md); o que é comum a todas, na [arquitetura](../../arquitetura.md).

Entrega os números do evento na gestão. Consome de F02 `managementSections` e a lotação; de F03, ingressos e vagas; e vê o efeito de F04, F05 e F06 nos mesmos ingressos.

## Decisões

| Decisão | Por quê | Descartado |
|---|---|---|
| Uma consulta que agrega os ingressos a cada abertura | O painel não tem estado para divergir dos ingressos | Contadores gravados |
| Vagas pela mesma `availableSeats` de F03 | Uma definição de R05 no sistema | Recalcular no painel |
| Receita sobre `paid_cents`, filtrando `confirmed` | Estorno sai da soma sozinho | Lotação vendida vezes preço atual |
| Primeira seção da gestão | É o que o organizador procura ao abrir | No fim da página |

## Comportamento

Rótulos exatos: `Confirmados`, `Pendentes`, `Check-ins`, `Vagas disponíveis`, `Receita`, `Estornados`.
Check-ins conta ingressos `confirmed` com `checked_in_at` preenchido.

## Arquivos

`src/modules/dashboard/` e `tests/dashboard.test.ts`. Fora deles, só o registro da seção em `managementSections`.
