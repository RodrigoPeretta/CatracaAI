# F04 · API de parceiros: avaliação 01

- **Feature:** F04
- **Data e hora:** 2026-12-06 15:47:50 -0300
- **Commit avaliado:** 90331244c2bfc82c59d332cb19502a8369248ab7
- **Ferramenta:** Claude Code (subagente de contexto vazio)
- **Modelo:** claude-opus-5-5
- **Resultado geral:** APROVADO (13 de 13 itens)

Ambiente: clone limpo, banco novo, `COMPOSE_PROJECT_NAME=catraca-eval-f04 CATRACA_PORT=3184 ./catraca up`, Docker 29.10.1,
gateway no modo padrão.

Nos comandos, `$B` é `http://localhost:3184`, `$P` é `$B/api/partner`, `$K` é `X-Api-Key: catraca-parceiro-dev` e `$J` é
`Content-Type: application/json`. `A` e `U` são os cookie jars de `organizador.a` e `participante`. Os eventos são criados
e publicados pelos formulários do organizador. Abreviações:

```
comprar FINAL    curl -s -H "$K" -H "$J" -d '{"buyerEmail":"t@example.com","cardNumber":"400000000000FINAL"}' $P/events/$E/purchases
consultar T      curl -s -H "$K" $P/tickets/$T
listar           curl -s -H "$K" $P/events, mostrando só o objeto do evento $E
vitrine FINAL    curl -s -b U --data-urlencode "cardNumber=400000000000FINAL" $B/events/$E/purchases
```

Leituras do banco: `docker compose exec -T db psql -U catraca -At -c "SELECT ..."`.

## F04-C01: APROVADO

Seis variações de cabeçalho (ausente, `errada`, vazio, com outra caixa, com um caractere a menos e `Authorization: Bearer`),
cada uma em dez chamadas: `GET /events`, `GET /tickets/tkt_x`, `GET /tickets/%ZZ`, caminho inexistente e
`POST /events/$E/purchases` sem corpo, com `{quebrado`, com `{}`, com corpo válido, com XML e com formulário.

```
curl -s -w ' %{http_code}' -H "X-Api-Key: errada" ... | sort | uniq -c
     60 {"error":"unauthorized"} 401
```

Também 401 com o mesmo corpo: chave na query string, cookie de organizador sem chave e corpo de 2 MB sem chave.
Ingressos criados no evento por essas chamadas: 0.

## F04-C02: APROVADO

```
curl -s -i -H "$K" $P/events
HTTP/1.1 200 OK
content-type: application/json; charset=utf-8
[{"id":"evt_5e49d81b71798ad7",...},{"id":"evt_edfc0282197b0ab4","name":"EvC02","startsAt":"2027-01-15T20:30:00-03:00","priceCents":10000,"availableSeats":2}]
```

Só os cinco campos: três textos e dois números. O início foi informado no formulário como `2027-01-15T20:30`.

## F04-C03: APROVADO

```
comprar 0001 -> 202 em 0.010s {"ticketId":"tkt_34fdaaa0f3eb2983","code":"YLEY8Y3V","status":"pending"}
listar       -> availableSeats 1 (era 2)
banco        -> tkt_34fdaaa0f3eb2983|YLEY8Y3V|pending|buyer_user_id nulo|t@example.com|10000
```

## F04-C04: APROVADO

`POST $P/events/evt_naoexiste/purchases`, com a chave. Cada linha foi uma chamada própria, e todas responderam
`{"error":"invalid_request"} 422`:

```
JSON quebrado   {"buyerEmail":
vazio           sem corpo com tipo JSON; sem corpo e sem tipo; {}; null; []; "x"; 1
campo faltando  só cardNumber; só buyerEmail; BuyerEmail em vez de buyerEmail
e-mail          ruim, a@@b.co, a@b, @b.co, "a b@b.co", "", null, lista, com \u0000
cartão          "123", 4000000000000001 (numérico), 17 dígitos, com espaços, com letra, com \n no fim, "", null, lista
outros          __proto__ no JSON; text/plain; application/xml; JSON com tipo de formulário; formulário
```

O mesmo conjunto, de 34 chamadas, contra evento em rascunho, esgotado, à venda e de id `%ZZ`: 34 respostas 422 em cada.

## F04-C05: APROVADO

```
comprar 0001, evt_naoexiste -> 404 {"error":"event_not_available"}
comprar 0001, em rascunho   -> 404 {"error":"event_not_available"}
comprar 0001, esgotado      -> 409 {"error":"sold_out"}
```

Os ids `%ZZ`, `%00`, `evt_'or'1` e um de 3000 caracteres, e o evento esgotado depois de cancelado, também deram 404
`event_not_available`.

## F04-C06: APROVADO

```
consultar existente    -> 200 {"ticketId":"tkt_34fdaaa0f3eb2983","code":"YLEY8Y3V","eventId":"evt_edfc0282197b0ab4","status":"confirmed","checkedIn":false}
consultar tkt_naoexiste -> 404 {"error":"ticket_not_found"}
```

Também 404 `ticket_not_found`: `tkt_00`, id existente com um caractere a mais, id em maiúsculas, id de evento, `%ZZ`, `%00` e
3000 caracteres.

## F04-C07: APROVADO

O comando do passo 15, com a saída de cada rodada em um evento novo de lotação 5:

```
seq 30 | xargs -P 30 -I{} curl -s -o /dev/null -w "%{http_code}\n" -X POST "$B/api/partner/events/$E/purchases" \
  -H "$K" -H "$J" -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' | sort | uniq -c
evt_7f9218dda6b9e014:  5 202, 25 409
evt_2b56794ea50c78ab:  5 202, 25 409
```

Como o Git Bash pode serializar os processos, a rajada foi repetida em outros eventos novos: 3 rodadas do mesmo comando em um
container Linux na rede do Compose e 5 rodadas de um script Node com 30 `fetch` simultâneos (131 a 177 ms por rodada). Nas 10
rodadas, 5 respostas 202 e 25 respostas 409. Nas 5 do Node, em que o corpo foi lido, os 409 eram `{"error":"sold_out"}`.

Rajada mista, 15 pela API e 15 pela vitrine: 3 + 2 vendas aceitas e 25 recusas 409; no banco, 5 confirmados.

## F04-C08: APROVADO

```
listar, em rascunho -> ausente
publicar            -> 303
listar              -> {"id":"evt_1c9feb6582124e5f","name":"EvC08","startsAt":"2027-01-15T20:30:00-03:00","priceCents":4990,"availableSeats":7}
```

Evento criado com lotação 7 e preço `49,90`.

## F04-C09: APROVADO

```
vitrine 0001          -> 303 /my-tickets
listar                -> availableSeats 1
comprar 0001          -> 202 pending
listar                -> availableSeats 0
GET $B/events/$E      -> Ingressos esgotados (participante e visitante)
vitrine 0001          -> 409 Ingressos esgotados
comprar 0001          -> 409 {"error":"sold_out"}
5 s depois, comprar   -> 409 {"error":"sold_out"}; banco: 2 confirmados
```

## F04-C10: APROVADO

```
vitrine 0001                  -> 303 /my-tickets
comprar 0001, com pendente    -> 409 {"error":"sold_out"}
5 s depois, com confirmado    -> 409 {"error":"sold_out"}
```

## F04-C11: APROVADO

Evento de lotação 3.

```
listar                    -> availableSeats 3
comprar 0001, 0002        -> 202 pending, 202 pending
listar                    -> availableSeats 1
sleep 5
consultar (0001)          -> "status":"confirmed"
consultar (0002)          -> "status":"declined"
listar                    -> availableSeats 2
```

Além do item, no mesmo evento: final 9999 ficou `declined` em 5 s; 0003 estava `pending` aos 27 s e `confirmed` aos 45 s;
0004 ficou `declined`, e as vagas terminaram em 1.

## F04-C12: APROVADO

Três compras na vitrine, com ids lidos no banco. Status devolvido pela consulta, sempre com 200 e os cinco campos:

```
                logo após   5 s depois   evento cancelado
vitrine 0001    pending     confirmed    refunded
vitrine 0002    pending     declined     declined
vitrine 0003    pending     pending      cancelled
```

## F04-C13: APROVADO

```
comprar 0001                                              -> 202 "code":"7GR26BZZ"
sleep 5; consultar                                        -> "status":"confirmed","checkedIn":false
curl -b A --data-urlencode "code=7GR26BZZ" $B/organizer/events/$E/check-in -> Entrada liberada
consultar                                                 -> "status":"confirmed","checkedIn":true
```

## Observações fora do contrato

- **Corpo acima de 1 MB.** A resposta é 422, mas o servidor fecha a conexão sem ler o resto do corpo. Pela porta publicada, no
  Windows, o cliente às vezes ficou sem resposta: 2 de 10 envios de 2 MB com a chave (um expirou no limite de 10 s; o outro foi
  encerrado após minutos). Na rede do Compose, 8 de 8 responderam 422 em milissegundos, o que aponta para o proxy de porta do
  ambiente. Nenhum corpo legítimo chega perto desse tamanho.
- **E-mail.** A validação é permissiva: `a@b..com` é aceito (contra evento inexistente, responde 404 e não 422).
