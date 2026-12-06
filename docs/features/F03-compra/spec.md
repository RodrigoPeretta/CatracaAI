# F03 · Compra e pagamento: spec

O que a feature faz está no [PRD](../../PRD.md); o que é comum a todas, na [arquitetura](../../arquitetura.md).

Entrega a compra, o gateway simulado e "Meus ingressos". Consome de F01 a sessão; de F02, o evento, `lockEvent` e a edição.

## Decisões

| Decisão | Por quê | Descartado |
|---|---|---|
| Trava da linha do evento na compra (R07) | Compras do mesmo evento entram em fila; contar e inserir viram um passo indivisível | Contar sem trava, que vende a mais; contador à parte, que pode divergir |
| Resposta do gateway agendada no ingresso | Sobrevive a reinício, e a vaga não fica presa | `setTimeout`, que se perde |
| Worker na `app`, a cada 250 ms | Não exige outro serviço | Fila com Redis |
| Prazos sorteados de 2 a 4 s e de 30 a 38 s | Dentro da faixa do brief, com folga para o worker cumprir os 5 s | Sortear até o limite |
| Guardar só o resultado do cartão | O número não precisa ser persistido | Salvar o cartão |

## Interfaces providas

- `purchaseTicket({ eventId, buyerEmail, buyerUserId, cardNumber })`: devolve o ingresso, ou `event_not_available`, ou `sold_out`. Não conhece HTTP; a vitrine e F04 usam a mesma função.
- `availableSeats(events)` e `availableSeatsOf(event)`: R05, sendo zero em evento cancelado.
- `countOccupiedSeats(tx, eventId)`: para uso sob a trava do evento.
- `findTicket(id)` e `findTicketByCode(code, tx)`.
- `isValidCard(value)`: texto com exatamente 16 dígitos.

## Fluxo da compra

1. Validar o cartão.
2. Abrir transação e travar o evento. Não está à venda: `event_not_available`.
3. Contar pendentes e confirmados. Chegou à lotação: `sold_out`.
4. Inserir o ingresso com `paid_cents` igual ao preço lido sob a trava, o resultado do cartão e o horário da resposta (`clock_timestamp()` mais o prazo, para não descontar o tempo na fila).
5. Responder. O worker aplica o resultado quando o horário chega.

## Comportamento

- `POST /events/:id/purchases` com `cardNumber`: 303 para `/my-tickets`; cartão inválido 422; esgotado 409 com `Ingressos esgotados`; fora de venda 404.
- Sem vaga, `/` e `/events/:id` mostram `Ingressos esgotados` no lugar da compra.
- A edição de F02 passa a rejeitar, com 409, lotação menor que as vagas ocupadas.
- Não há opção de encurtar os prazos: os testes antecipam o vencimento direto no banco.
