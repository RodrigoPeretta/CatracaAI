# F03 · Compra e pagamento: avaliação 01

- **Feature:** F03
- **Data e hora:** 2026-12-06 15:27:45 -0300
- **Commit avaliado:** 7e33ddcfe9c319324491d59eeec6307251f25cad
- **Ferramenta:** Claude Code (subagente de contexto vazio)
- **Modelo:** claude-opus-5-5
- **Resultado geral:** APROVADO (15 de 15 itens)

Ambiente: clone limpo, banco novo, `COMPOSE_PROJECT_NAME=catraca-eval-f03 CATRACA_PORT=3183 ./catraca up`, Docker 29.10.1.
Uma primeira execução foi abandonada porque o Docker da máquina reiniciou no meio dela. Todo o contrato foi refeito do
zero, em ambiente recriado, e só essa segunda execução é evidência aqui.

Nos comandos, `$B` é `http://localhost:3183`; `A`, `P` e `N` são os cookie jars de `organizador.a`, `participante` e de uma
conta nova. Os eventos são criados e publicados pelos formulários do organizador. `comprar FINAL` abrevia:

```
curl -s -o resposta.html -w '%{http_code} %{redirect_url} %{time_total}s' -b P \
  --data-urlencode "cardNumber=411111111111FINAL" $B/events/$E/purchases
```

As linhas de "Meus ingressos" são o texto das linhas da tabela de `curl -b P $B/my-tickets`, filtradas pelo nome do evento.
As leituras do banco são `docker compose exec -T db psql -U catraca -At -c "SELECT ..."`.

## F03-C01: APROVADO

```
comprar 0001      -> 303 http://localhost:3183/my-tickets 0.008319s
GET /my-tickets   -> EvC01 01/03/2027 20:00 pendente ST7EBD2C
```

## F03-C02: APROVADO

```
comprar 0001      -> 303 http://localhost:3183/my-tickets 0.008449s
GET /my-tickets   -> EvC01 ... pendente VJH3RG49
                     EvC01 ... pendente ST7EBD2C
```

No fim da avaliação, o banco tinha 201 ingressos e 201 códigos distintos, todos no formato previsto.

## F03-C03: APROVADO

Compras nesta ordem: 0001, 0002 e 9999 (303 nas três). A tela lista da mais nova para a mais antiga.

```
logo após a compra           após 5 s
pendente R5BLLDJ6 (9999)     recusado   R5BLLDJ6
pendente T7X6GNDE (0002)     recusado   T7X6GNDE
pendente JFRPRBPQ (0001)     confirmado JFRPRBPQ
```

Repetido com mais 30 compras (10 de cada final): 5 s depois da última, 10 confirmadas, 20 recusadas e nenhuma pendente.

## F03-C04: APROVADO

Tempo medido a partir da primeira das duas compras. Duas execuções; a primeira leitura inicial saiu pouco antes dos 28 s,
por isso a segunda.

```
1ª execução   27,8 s   pendente JND824T8 (0004)   pendente MRP5L8CQ (0003)
              41,1 s   recusado JND824T8          confirmado MRP5L8CQ
2ª execução   28,1 s   pendente 5T48UAJH (0004)   pendente W2UMVLKU (0003)
              > 41 s   recusado 5T48UAJH          confirmado W2UMVLKU
```

No banco, os prazos sorteados (`gateway_due_at - created_at`) ficaram entre 30,151 e 37,968 s em 79 compras lentas, e entre
2,056 e 3,945 s em 57 rápidas.

## F03-C05: APROVADO

Evento de lotação 1.

```
comprar 0004                   -> 303; Meus ingressos: pendente AB7KXWGX
GET / e GET /events/$E         -> "Ingressos esgotados" nas duas
42 s depois                    -> recusado AB7KXWGX
GET /                          -> sem "Ingressos esgotados"
GET /events/$E (participante)  -> botão "Comprar" de volta
comprar 0001                   -> 303; 5 s depois, confirmado LETPT5H4
```

## F03-C06: APROVADO

No evento do C05, lotado por um pendente e, depois, por um confirmado.

```
lotado por pendente     GET /                       "Ingressos esgotados"
                        GET /events/$E              "Ingressos esgotados" (visitante, 200, e participante)
                        comprar 0001, comprar 0003  409 e 409, com "Ingressos esgotados"
                        ingressos no banco          1
lotado por confirmado   GET / e GET /events/$E      "Ingressos esgotados"
                        comprar 0001                409, com "Ingressos esgotados"
                        ingressos no banco          confirmed 1, declined 1 (o recusado do C05)
```

## F03-C07: APROVADO

De um container descartável na rede do projeto, evento novo de lotação 5 por rodada:

```
seq 30 | xargs -P 30 -I{} curl -s -o /dev/null -w '%{http_code} %{time_total}\n' -b catraca_session=$KP \
  -d cardNumber=4111111111110001 http://app:3000/events/$E/purchases

rodada 1: 5 x 303, 25 x 409; banco: 5 ingressos, 5 códigos
rodada 2: 5 x 303, 25 x 409; banco: 5 ingressos, 5 códigos
rodada 3: 5 x 303, 25 x 409; banco: 5 ingressos, 5 códigos
```

Mais três rodadas com 30 `fetch` em Node, em que a última requisição começou antes de a primeira terminar (início até 75 ms,
primeiro fim a partir de 93 ms; em cada rodada, o início veio antes): o mesmo resultado nas três.

## F03-C08: APROVADO

Participante (P) e conta nova (N), cada um com um ingresso no mesmo evento EvC11.

```
P: EvC11 recusado GGCJQ8SG, mais os 9 ingressos de EvC01, EvC03, EvC04 e EvC05 que ele comprou
N: EvC11 confirmado G9B5K5VF, e nenhum outro
banco, EvC11: nova1@catraca.test|confirmed|G9B5K5VF   participante@catraca.test|declined|GGCJQ8SG
```

## F03-C09: APROVADO

```
cardNumber=411111111110001    (15)    -> 422  O número do cartão precisa ter 16 dígitos
cardNumber=41111111111110001  (17)    -> 422  (mesma mensagem)
cardNumber=abcdabcdabcdabcd           -> 422  (mesma mensagem)
cardNumber=                           -> 422  (mesma mensagem)
ingressos do evento no banco          -> 0
```

Também deram 422: 15 dígitos e uma letra, com espaços no meio, com sinal, 16 algarismos arábico-índicos, sem corpo, campo
repetido e número em JSON.

## F03-C10: APROVADO

```
comprar 0003 -> 303;  comprar 0004 -> 303
docker compose restart app -> Started
Meus ingressos logo depois: pendente UW4WBYZT (0004), pendente Q7LBLUCR (0003)
45 s depois:                recusado UW4WBYZT,        confirmado Q7LBLUCR
```

Caso mais duro: comprar 0003, `docker compose kill app`, 42 s fora do ar (o prazo vence com a `app` parada) e subir de novo.
O ingresso 52YXRQ44 apareceu confirmado.

## F03-C11: APROVADO

```
POST /signup (conta nova)     -> 303
comprar 0001, como N          -> 303; Meus ingressos: EvC11 ... pendente G9B5K5VF
comprar 0001, sem sessão      -> 303 http://localhost:3183/login
comprar 0001, cookie inválido -> 303 http://localhost:3183/login
comprar 0001, como A          -> 403
ingressos do evento no banco  -> 1 (o da conta nova)
```

## F03-C12: APROVADO

```
comprar 0001, evento em rascunho -> 404   (cartão inválido também dá 404)
banco: evento draft, 0 ingressos
```

## F03-C13: APROVADO

Evento de lotação 5 com duas vagas ocupadas (0001 e 0003), editado com `curl -b A ... -d capacity=N $B/organizer/events/$E`.

```
capacity=1 -> 409  A lotação não pode ser menor que as vagas ocupadas (2);  banco: 5
capacity=2 -> 303  banco: 2;  GET /events/$E: "Ingressos esgotados"
capacity=3 -> 303  banco: 3;  GET /events/$E: botão "Comprar"
comprar 0001 duas vezes -> 303 e 409
```

## F03-C14: APROVADO

Três eventos de lotação 10, com 30 compras (final 0003) e 10 edições para lotação 5 intercaladas, em `xargs -P 40`, de um
container na rede do projeto:

```
evento 1: compras 5 x 303, 25 x 409; edições 10 x 303; lotação=5 ocupadas=5
evento 2: compras 5 x 303, 25 x 409; edições 10 x 303; lotação=5 ocupadas=5
evento 3: compras 5 x 303, 25 x 409; edições 10 x 303; lotação=5 ocupadas=5
```

Como nessas rodadas a edição sempre venceu, outras 15, com `fetch` simultâneos em Node, mudaram a posição das edições na
rajada para forçar as duas ordens:

```
edição chega antes  (9 rodadas): compras 5 x 303, 25 x 409;  edições todas 303; lotação=5  ocupadas=5
edição chega depois (6 rodadas): compras 10 x 303, 20 x 409; edições todas 409; lotação=10 ocupadas=10
eventos com ocupadas > lotação, em todo o banco: 0
```

## F03-C15: APROVADO

```
preço 100,00; comprar 0001 -> 303
editar preço para 150,00   -> 303
comprar 0001               -> 303
SELECT paid_cents, status ... ORDER BY created_at  ->  10000|confirmed   15000|confirmed
```

## Observações fora do contrato

- Nenhuma resposta 5xx nem falha do worker apareceu no log da `app` desde a sua última partida.
- Com cartão inválido em evento lotado, a ordem é a da spec (cartão antes da vaga), mas o caso não foi exercitado.
