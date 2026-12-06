# F05 · Check-in: avaliação 01

- **Feature:** F05
- **Data e hora:** 2026-12-06 15:44:40 -0300
- **Commit avaliado:** 90331244c2bfc82c59d332cb19502a8369248ab7
- **Ferramenta:** Claude Code (subagente de contexto vazio)
- **Modelo:** claude-opus-5-5
- **Resultado geral:** APROVADO (8 de 8 itens)

Ambiente: clone limpo, banco novo, `COMPOSE_PROJECT_NAME=catraca-eval-f05 CATRACA_PORT=3185 ./catraca up`, Docker 29.10.1,
gateway no modo padrão, sem nenhuma variável que encurte prazos.

Execução por um script Node 22 com `fetch`, sem seguir redirecionamentos e com a sessão de cada conta da seed. Eventos criados,
publicados e cancelados pelas rotas dos formulários da página de gestão; compras por `POST /events/:id/purchases`, com cartão
`411111111111` + final; códigos lidos da tabela de `GET /my-tickets`. Nos trechos abaixo:

- `checkin EVENTO CÓDIGO` é `POST /organizer/events/<id do evento>/check-in` com `code=CÓDIGO`, como organizador A, salvo indicação.
- `msg` é o conteúdo exato do único `<p role="status">` da resposta. Em todas as respostas 200, conferi também que nenhuma das
  outras quatro mensagens de R10 aparecia no texto da página.
- `db` é `docker compose exec -T db psql -U catraca -At -c "SELECT code,status,checked_in_at FROM tickets WHERE code='...'"`.

E1, E2 e E3 são eventos de A.

## F05-C01: APROVADO

Compras em E1 (0001, 0002 e 9999), 5,5 s de espera e leitura de "Meus ingressos": KG572HGF confirmado, HXCNGA3Z e MLPV7T8K recusados.

```
checkin E1 ZZZZZZZZ -> 200 msg="Ingresso inválido para este evento"
checkin E1 HXCNGA3Z -> 200 msg="Ingresso não confirmado"      (recusado, final 0002)
checkin E1 MLPV7T8K -> 200 msg="Ingresso não confirmado"      (recusado, final 9999)
db                  -> KG572HGF|confirmed|
checkin E1 KG572HGF -> 200 msg="Entrada liberada"
db                  -> KG572HGF|confirmed|2026-12-06 18:41:43.254277+00
checkin E1 KG572HGF -> 200 msg="Ingresso já utilizado"        (checked_in_at não mudou)
```

## F05-C02: APROVADO

E3 tinha SEHFPNX2 confirmado sem uso, SP768K96 confirmado e usado, UUZJATDQ recusado e G6JRAWYP pendente (0003).

```
POST /organizer/events/<E3>/cancel -> 303 para a página de gestão
GET /my-tickets     -> G6JRAWYP cancelado, UUZJATDQ recusado, SP768K96 estornado, SEHFPNX2 estornado
GET gestão de E3    -> nenhuma mensagem de R10 no texto; o campo de check-in continua lá
checkin E3 SEHFPNX2 -> 200 msg="Evento cancelado"
db                  -> SEHFPNX2|refunded|
```

HTML observado, repetido com `curl`:

```
<h1>Show3x97408</h1>
<p role="status">Evento cancelado</p>
<p>Estado: <strong>cancelado</strong></p>
```

## F05-C03: APROVADO

E3 cancelado; códigos de E1 e E2, que continuavam publicados.

```
checkin E3 TD7PYCJD -> 200 msg="Ingresso inválido para este evento"   (confirmado em E2, sem uso)
db                  -> TD7PYCJD|confirmed|                            (continua sem uso)
checkin E3 HXNCS7DQ -> 200 msg="Ingresso inválido para este evento"   (já usado em E1)
checkin E3 ZZZZZZZZ -> 200 msg="Ingresso inválido para este evento"
```

## F05-C04: APROVADO

```
antes de cancelar:  checkin E3 SP768K96 -> 200 msg="Entrada liberada"
depois de cancelar: checkin E3 SP768K96 -> 200 msg="Evento cancelado"   (já usado)
                    checkin E3 UUZJATDQ -> 200 msg="Evento cancelado"   (recusado)
                    checkin E3 G6JRAWYP -> 200 msg="Evento cancelado"   (era pendente)
db -> SP768K96|refunded|2026-12-06 18:42:25.680573+00   UUZJATDQ|declined|   G6JRAWYP|cancelled|
```

## F05-C05: APROVADO

10 requisições disparadas juntas com `Promise.all`, em 5 rodadas, cada uma com um código confirmado novo.

```
rodada 1 CKFS4BQE -> 1 x 200 "Entrada liberada", 9 x 200 "Ingresso já utilizado"
rodada 2 KD9HAFTP -> 1 x 200 "Entrada liberada", 9 x 200 "Ingresso já utilizado"
rodada 3 YJ9M2734 -> 1 x 200 "Entrada liberada", 9 x 200 "Ingresso já utilizado"
rodada 4 PYBUVRFV -> 1 x 200 "Entrada liberada", 9 x 200 "Ingresso já utilizado"
rodada 5 S4YPBK2E -> 1 x 200 "Entrada liberada", 9 x 200 "Ingresso já utilizado"
```

## F05-C06: APROVADO

7QC59Z35, confirmado e sem uso, em E2, de A.

```
checkin E2 7QC59Z35 como organizador B -> 404 "Página não encontrada"   db -> 7QC59Z35|confirmed|
checkin E2 7QC59Z35 como participante  -> 403 "Acesso negado"           db -> 7QC59Z35|confirmed|
checkin E2 7QC59Z35 sem sessão         -> 303 Location: /login          db -> 7QC59Z35|confirmed|
checkin E2 7QC59Z35 como A, em seguida -> 200 msg="Entrada liberada"
```

Nenhuma das três respostas negadas continha o nome do evento.

## F05-C07: APROVADO

```
checkin E1 7QC59Z35 -> 200 msg="Ingresso inválido para este evento"   (confirmado em E2)
db                  -> 7QC59Z35|confirmed|                            (continua sem uso)
```

## F05-C08: APROVADO

Compras em E1 com 0003, 0001 e 0002; 5,5 s depois, "Meus ingressos" mostrava os três status.

```
GET /my-tickets     -> BYQHFU9Q pendente, HXNCS7DQ confirmado, DD9HNVUB recusado
checkin E1 BYQHFU9Q -> 200 msg="Ingresso não confirmado"   db -> BYQHFU9Q|pending|
checkin E1 HXNCS7DQ -> 200 msg="Entrada liberada"
checkin E1 DD9HNVUB -> 200 msg="Ingresso não confirmado"
```

## Observações fora do contrato

Nenhuma falha encontrada. Tentativas extras, todas com o comportamento esperado:

- O pendente BYQHFU9Q, barrado acima, ficou confirmado após o prazo do gateway e o check-in deu `Entrada liberada`. A compra 0004 ficou recusada e continuou barrada. G6JRAWYP, pendente no cancelamento, continuou cancelado.
- Código em minúsculas com espaços nas pontas: `Entrada liberada`. Código vazio, com aspas e SQL, com HTML, com acento e com 5.000 caracteres: 200 e `Ingresso inválido para este evento`.
- Cancelamento simultâneo a 12 check-ins de códigos distintos, em 8 rodadas, com o cancelamento disparado de 0 a 10 ms depois. Cada `Entrada liberada` correspondeu a um `checked_in_at` gravado e cada `Evento cancelado` a nenhum; todos os ingressos terminaram estornados. A mistura mais equilibrada teve 6 de cada. Em outras 5 rodadas, com 6 check-ins, o cancelamento venceu todos, sem marca gravada.
- O log da aplicação não registrou erro.
