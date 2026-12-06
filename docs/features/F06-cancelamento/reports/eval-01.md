# F06 · Cancelamento: avaliação 01

- **Feature:** F06
- **Data e hora:** 2026-12-06 15:45:49 -0300
- **Commit avaliado:** 90331244c2bfc82c59d332cb19502a8369248ab7
- **Ferramenta:** Claude Code (subagente de contexto vazio)
- **Modelo:** claude-opus-5-5
- **Resultado geral:** APROVADO (10 de 10 itens)

Ambiente: clone limpo, banco novo, `COMPOSE_PROJECT_NAME=catraca-eval-f06 CATRACA_PORT=3186 ./catraca up`, Docker 29.10.1.
Gateway no modo padrão, sem nenhuma variável alterada.

As chamadas foram feitas por um script Node (`fetch`, sem seguir redirecionamento), para haver simultaneidade real.
Eventos são criados e publicados pelos formulários de `organizador.a` (A). `/o/ID` abrevia `/organizer/events/{id}`;
`comprar NNNN` é `POST /events/{id}/purchases` do participante com `cardNumber=411111111111NNNN`; `api NNNN` é
`POST /api/partner/events/{id}/purchases` com o mesmo cartão. Cada linha traz a ação e a resposta observada.
"Banco" é leitura com `docker compose exec -T db psql -U catraca -At -c "select ..."`.

## F06-C01: APROVADO

```
POST /o/ID/cancel (rascunho)   -> 409 "Só um evento publicado pode ser cancelado"; gestão: Estado rascunho
POST /o/ID/cancel (publicado)  -> 303 /organizer/events/evt_6d95e8d8fde13b5a; gestão: Estado cancelado
POST /o/ID/cancel (de novo)    -> 409 "Só um evento publicado pode ser cancelado"; gestão: Estado cancelado
10 POST /cancel simultâneos    -> 303 409 409 409 409 409 409 409 409 409
```

## F06-C02: APROVADO

```
GET  /o/ID antes: formulários /logout, /check-in, /cancel e edição
POST /o/ID/cancel -> 303
GET  /o/ID -> 200, Estado cancelado; formulários: só /logout e /check-in
banco: C02 mxc6ukfz|Bar|2027-10-10 23:00:00+00|50|10000|cancelled
POST /o/ID (dados válidos, nome, lotação e preço novos)     -> 409 "Evento cancelado não pode ser editado"; banco igual
POST /o/ID (início no passado, lotação 0)                   -> 409, mesma mensagem; banco igual
POST /o/ID (vazio)                                          -> 409, mesma mensagem; banco igual
POST /o/ID/publish                                          -> 409 "Só um rascunho pode ser publicado"; banco igual
GET  /o/ID -> Estado cancelado
```

Nenhuma das respostas 409 traz o formulário de edição. Em cinco rodadas com duas edições, cancelamento e publicação
disparados juntos, o evento sempre terminou cancelado, e só teve os dados alterados quando uma edição respondeu 303.

## F06-C03: APROVADO

Compras 0001 (duas), 0002 e 9999; 5,5 s depois, 0003 e 0004; um dos confirmados fez check-in. Linhas de `/my-tickets`:

```
antes             D7NM32D4=pendente  MJ2KV4JK=pendente  LNMYN8UM=recusado SM96VUVG=recusado SHHVYYBS=confirmado 5X2VJWVB=confirmado
POST /o/ID/cancel -> 303
depois            D7NM32D4=cancelado MJ2KV4JK=cancelado LNMYN8UM=recusado SM96VUVG=recusado SHHVYYBS=estornado  5X2VJWVB=estornado
9 s depois        igual
```

A consulta "depois" terminou poucos milissegundos após o cancelamento, bem dentro dos 10 s.

## F06-C04: APROVADO

```
antes: GET / contém o evento; GET /events/{id} -> 200
A: POST /o/ID/cancel -> 303
depois, como visitante, participante, A e B: GET / -> 200 sem o id nem o nome; GET /events/{id} -> 404
participante: comprar 0001 -> 404
```

## F06-C05: APROVADO

```
B:            POST /o/ID/cancel -> 404; gestão de A: Estado publicado
participante: POST /o/ID/cancel -> 403; gestão de A: Estado publicado
visitante:    POST /o/ID/cancel -> 303 /login; gestão de A: Estado publicado
GET / ao final: o evento continua na vitrine
```

Nenhuma das três respostas contém o nome do evento.

## F06-C06: APROVADO

```
t=0        comprar 0003 -> 303; comprar 0004 -> 303; api 0003 -> 202; api 0004 -> 202
t=20,04 s  /my-tickets: 8B4HUGVC=pendente 5BWH7D4D=pendente
           POST /o/ID/cancel -> 303; /my-tickets: os dois cancelado
t=46,01 s  /my-tickets: 8B4HUGVC=cancelado 5BWH7D4D=cancelado; GET /api/partner/tickets/{id}: os dois "cancelled"
banco (status|resposta do gateway|prazo em s|prazo vencido):
  cancelled|confirmed|38.0|t ; cancelled|declined|30.2|t ; cancelled|confirmed|34.4|t ; cancelled|declined|33.4|t
```

O banco mostra que os quatro prazos do gateway já tinham vencido na consulta final.

## F06-C07: APROVADO

Trinta compras por evento, lotação 50. Compra aceita é 303 (vitrine) ou 202 (API); as demais foram todas 404.
O intervalo do cancelamento conta, em ms, desde o início dos disparos.

| Evento | Disparo e cartões | Cancelamento | Aceitas / 404 | Após 10 s, banco |
|---|---|---|---|---|
| C07-1 | vitrine, uma a cada 4 ms ou mais, 0001 | 303, 62 a 68 | 16 / 14 | cancelled 16 |
| C07-2 | vitrine e API, todas juntas, 0001, 0002 e 0003 | 303, 30 a 146 | 26 / 4 | cancelled 26 |
| C07-3 | vitrine, todas juntas, 0001 | 303, 3009 a 3015 | 30 / 0 | cancelled 14, refunded 16 |
| C07-4 | vitrine e API, todas juntas, 0001 e 0002 | 303, 3002 a 3008 | 30 / 0 | cancelled 15, declined 8, refunded 7 |
| C07-5 | vitrine e API, uma a cada 8 ms ou mais, 0001 | 303, 128 a 135 | 16 / 14 | cancelled 16 |
| C07-6 | vitrine, todas juntas, 0001 | 303, 41 a 88 | 30 / 0 | cancelled 30 |

Nenhum ingresso pendente ou confirmado no banco nem em `/my-tickets`; o total no banco é igual ao de compras aceitas.

Evidência de que o cancelamento caiu no meio:

- **Das compras:** em C07-1, C07-2 e C07-5, parte foi aceita e parte recusada com 404 pelo cancelamento. Em C07-2, 28
  das 30 estavam em voo enquanto ele rodava. C07-6 não conta como prova: as 30 entraram antes.
- **Das respostas do gateway:** 250 ms antes de cancelar, `/my-tickets` mostrava em C07-3 19 pendentes e 11 confirmados,
  e em C07-4 (só a vitrine) 11 pendentes e 4 confirmados.

Reforço, com oito eventos de 150 compras pela API, cancelados durante as respostas do gateway. "Vencidos" são ingressos
que o cancelamento pegou com o prazo já vencido, mas antes de o worker aplicar a resposta, que é a janela exata da corrida:

```
J0 cancelled=128 refunded=23 vencidos=0    J4 cancelled=138 refunded=12 vencidos=10
J1 cancelled=148 refunded=2  vencidos=0    J5 cancelled=109 refunded=41 vencidos=5
J2 cancelled=150             vencidos=5    J6 cancelled=116 refunded=34 vencidos=12
J3 cancelled=148 refunded=2  vencidos=13   J7 cancelled=91  refunded=59 vencidos=11
cancelados e estornados gravados por transação diferente da do evento (xmin): 0 nos oito
```

Mais trinta eventos de 30 compras, cancelados em instantes escalonados, metade com 10 compras novas disparadas logo antes
do cancelamento: 1050 ingressos, todos declined (70), refunded (162) ou cancelled (818). Ao final de cada execução:

```
select count(*) from tickets t join events e on e.id=t.event_id
where e.status='cancelled' and t.status in ('pending','confirmed')   -> 0
```

Nessas rodadas não houve erro nem deadlock nos logs de `app` e `db`.

## F06-C08: APROVADO

Linhas de `GET /my-tickets` do participante para o evento do C03, após o cancelamento:

```
<tr><td>C03 mxc6ukfz</td><td>10/10/2027 20:00</td> <td>cancelado</td><td><code>D7NM32D4</code></td></tr>
<tr><td>C03 mxc6ukfz</td><td>10/10/2027 20:00</td> <td>recusado</td><td><code>LNMYN8UM</code></td></tr>
<tr><td>C03 mxc6ukfz</td><td>10/10/2027 20:00</td> <td>estornado</td><td><code>SHHVYYBS</code></td></tr>
```

Uma linha de cada status; as outras três repetem os mesmos rótulos.

## F06-C09: APROVADO

```
GET /api/partner/events -> 200, evento presente
POST /o/ID/cancel       -> 303
GET /api/partner/events -> 200, evento ausente
api 0001                -> 404 {"error":"event_not_available"}; nenhum ingresso no banco
evento lotado: api 0001 -> 409; cancelado: api 0001 -> 404 {"error":"event_not_available"}
```

## F06-C10: APROVADO

```
api 0001 -> 202 tkt_0a710a9d152da168 pending; api 0003 -> 202 tkt_f8f6517c2c281f4a pending
5 s depois        GET /api/partner/tickets/{id} -> confirmed e pending
POST /o/ID/cancel -> 303
GET /api/partner/tickets/{id}:
{"ticketId":"tkt_0a710a9d152da168","code":"7YTSXUWL","eventId":"evt_7c3f3387a1262a47","status":"refunded","checkedIn":false}
{"ticketId":"tkt_f8f6517c2c281f4a","code":"ZURJRHVX","eventId":"evt_7c3f3387a1262a47","status":"cancelled","checkedIn":false}
38 s depois       igual
```

## Observações fora do contrato

- Check-in, em evento cancelado, de um ingresso que já tinha entrado responde `Evento cancelado`, como pede o X15.
- O cancelamento espera na mesma fila das compras do evento. Sob 1200 compras simultâneas, o mais lento levou 0,9 s,
  longe do limite de 10 s.
