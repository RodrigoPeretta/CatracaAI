# F02 · Eventos e vitrine: avaliação 01

- **Feature:** F02
- **Data e hora:** 2026-12-06 15:05:53 -0300
- **Commit avaliado:** 63649ab44c1363988116a61cf0afde217171dd6a
- **Ferramenta:** Claude Code (subagente de contexto vazio)
- **Modelo:** claude-opus-5-5
- **Resultado geral:** APROVADO (8 de 8 itens)

Ambiente: clone limpo, `COMPOSE_PROJECT_NAME=catraca-eval-f02 CATRACA_PORT=3182 ./catraca up`.
Nos comandos, `$B` é `http://localhost:3182`, `$F` é `2027-01-05T20:30` (30 dias à frente) e `A`, `B` e `P` são os
cookie jars de `organizador.a`, `organizador.b` e `participante`, obtidos por `POST /login` (303 nos três).
E1 (`evt_7b60d2ba9bfa3b0f`) e E2 são eventos de A.

## F02-C01: APROVADO

```
curl -b A --data-urlencode "name=SecretoXYZ <b>&\"'" --data-urlencode "venue=VenueXYZ" --data-urlencode "startsAt=$F" \
  --data-urlencode "capacity=3217" --data-urlencode "price=417,33" $B/organizer/events
303 http://localhost:3182/organizer/events/evt_7b60d2ba9bfa3b0f

curl -b A $B/organizer/events/$E1        (trechos)
[200] <h1>SecretoXYZ &lt;b&gt;&amp;&quot;&#39;</h1>   Estado: <strong>rascunho</strong>
venue "VenueXYZ"; startsAt "2027-01-05T20:30"; capacity "3217"; price "417,33"
```

## F02-C02: APROVADO

`POST $B/organizer/events` como A, trocando um campo por vez. Itens `<li>` em `/organizer/events`: 1 antes, 1 depois.

```
início ontem       -> 422  A data de início precisa estar no futuro
lotação 0          -> 422  A lotação precisa ser um número inteiro de 1 a 1.000.000
lotação 1,5        -> 422  (mesma mensagem)
preço 0            -> 422  O preço precisa ser maior que zero, até R$ 1.000.000,00
preço -1           -> 422  (mesma mensagem)
nome vazio         -> 422  Informe o nome
```

Também deram 422: início um minuto atrás, vazio e 30/02; local vazio; nome só com espaços; lotação `1.5`, `1.0`, `1e2`,
`-5`, `abc`, vazia e `99999999999`; preço `0,00`, `-0,01`, `0,001`, `NaN`, `abc` e vazio; envio sem corpo.

## F02-C03: APROVADO

Os mesmos envios do C02, todos, em `POST $B/organizer/events/$E1`, com o evento em rascunho e de novo depois de publicado.

```
início ontem -> 422   lotação 0 -> 422   lotação 1,5 -> 422   preço 0 -> 422   preço -1 -> 422   nome vazio -> 422
(com as mesmas mensagens do C02; os envios extras também deram 422)
Comparação (cmp) de título, estado e campos da gestão antes e depois: iguais em rascunho e em publicado
Vitrine depois, no publicado: NovoNomePub ... 05/01/2027 20:30, VenueXYZ. R$ 417,33  (inalterada)
```

## F02-C04: APROVADO

```
curl $B/             -> 200, 0 linhas com nome, local ou preço do evento
curl $B/events/$E1   -> 404, 0 linhas com nome, local ou preço do evento
```

Para o próprio dono logado, `/events/$E1` também dá 404.

## F02-C05: APROVADO

Executado depois da edição em rascunho do C06, por isso o nome e o preço são os editados.

```
curl -b A -X POST $B/organizer/events/$E1/publish  -> 303 para /organizer/events/evt_7b60d2ba9bfa3b0f
curl $B/             -> 200
  <article><h2><a href="/events/evt_7b60d2ba9bfa3b0f">NovoNomeRasc</a></h2><p>05/01/2027 20:30, VenueXYZ. R$ 555,55</p></article>
curl $B/events/$E1   -> 200  <h1>NovoNomeRasc</h1> <p>05/01/2027 20:30, VenueXYZ. R$ 555,55</p>
```

"Repetir" foi lido como repetir as consultas do C04. Republicar também foi testado: 409, `Só um rascunho pode ser publicado`.
Seis publicações simultâneas de E2, ao fim da avaliação, deram um 303 e cinco 409.

## F02-C06: APROVADO

```
Rascunho:  POST $B/organizer/events/$E1 (name=NovoNomeRasc, price=555,55) -> 303
  gestão: <h1>NovoNomeRasc</h1>, rascunho, price "555,55"; a vitrine segue sem o evento até publicar (C05 mostra os dados novos)
Publicado: POST $B/organizer/events/$E1 (name=NovoNomePub, price=417.33) -> 303
  gestão: <h1>NovoNomePub</h1>, publicado, price "417,33"
  GET / e GET /events/$E1: NovoNomePub, 05/01/2027 20:30, VenueXYZ. R$ 417,33
```

## F02-C07: APROVADO

Como B, contra E1 (publicado) e E2 (rascunho), com resultado igual nos dois. "Dados" é a contagem de linhas da resposta
com nome, local, lotação ou preço.

```
GET  /organizer/events                             -> 200, 0 itens na lista, dados=0
GET  /organizer/events/$E                          -> 404, dados=0
POST /organizer/events/$E (edição válida)          -> 404, dados=0
POST /organizer/events/$E (edição inválida)        -> 404, dados=0
POST /organizer/events/$E/publish                  -> 404, dados=0
Como A, gestão antes e depois (cmp): iguais; E1 publicado, E2 rascunho; /events/$E2 público: 404
```

Entre o antes e o depois, participante (403) e visitante (303 para `/login`) também enviaram edição e publicação, sem efeito.

## F02-C08: APROVADO

Novo login de A (303), criação de `SecretoXYZ8` (303, `evt_b0a7925f7e553b82`) e publicação (303).
Controle: para A, a página de gestão dá 200 e a busca pelos dados acha 6 linhas.

```
curl -sL -b <sessão> $B/organizer/events/evt_b0a7925f7e553b82
B            -> 404, 0 redirecionamentos, "Página não encontrada", dados=0
participante -> 403, 0 redirecionamentos, "Acesso negado", dados=0
sem sessão   -> 200 em /login, 1 redirecionamento, "Entrar", dados=0
```

## Observações fora do contrato

- Preço `1.000` (milhar sem centavos) dá 422 com "O preço precisa ser maior que zero", mensagem que não explica o formato.
  `R$ 1.000,00` é aceito.
- Nome não tem limite de tamanho: um de 5.000 caracteres foi aceito.
- HTML em nome e local sai escapado na vitrine.
- O estado cancelado não foi exercitado: nesta feature não há ação que leve a ele.
