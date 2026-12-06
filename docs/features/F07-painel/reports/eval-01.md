# F07 · Painel: avaliação 01

- **Feature:** F07
- **Data e hora:** 2026-12-06 15:46 -0300
- **Commit avaliado:** 3740c4075c5b64f72298763352b0c2c1796d82ee
- **Ferramenta:** Claude Code (subagente de contexto vazio)
- **Modelo:** claude-opus-5-5
- **Resultado geral:** APROVADO (8 de 8 itens)

Ambiente: clone limpo, banco novo, `COMPOSE_PROJECT_NAME=catraca-eval-f07 CATRACA_PORT=3187 ./catraca up`, gateway no modo padrão.

Os itens foram executados por um script Node com `fetch` contra `http://localhost:3187`, com as sessões das contas da
seed: `organizador.a` (A), `organizador.b` (B) e `participante` (P). As linhas abaixo resumem a saída dele.

- `vitrine FINAL`: P envia `POST /events/<id>/purchases` com `cardNumber=411111111111FINAL`.
- `API FINAL`: `POST /api/partner/events/<id>/purchases` com a chave de parceiro e o mesmo cartão.
- `check-in`: A envia `POST /organizer/events/<id>/check-in` com `code`.
- `painel`: A abre `GET /organizer/events/<id>`; a linha traz todos os pares rótulo e valor lidos do HTML, na ordem da página.
- `banco`: `docker compose exec -T db psql` lendo `status` e `paid_cents` de `tickets`; `entrou` indica `checked_in_at`
  preenchido e `API`, `buyer_user_id` nulo.

Os seis números de cada painel abaixo obtido por `GET` foram recalculados a partir do banco e bateram. Entre a compra e a
leitura do resultado houve espera de 6,5 s (cartões rápidos).

## F07-C01: APROVADO

Evento de C05, depois das vendas. Trecho do HTML:

```
GET /organizer/events/<id> (A) -> 200
<h2>Painel</h2><table><tr><th>Confirmados</th><td>3</td></tr><tr><th>Pendentes</th><td>1</td></tr>
<tr><th>Check-ins</th><td>0</td></tr><tr><th>Vagas disponíveis</th><td>6</td></tr>
<tr><th>Receita</th><td>R$ 350,00</td></tr><tr><th>Estornados</th><td>0</td></tr></table>
```

Os seis rótulos são exatos, e a receita usa espaço comum. Com milhar (5 vendas a R$ 1.234,56): `Receita R$ 6.172,80`.

## F07-C02: APROVADO

```
criar evento, lotação 7 -> 303
painel (rascunho)  -> Confirmados 0 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 7 | Receita R$ 0,00 | Estornados 0
painel (publicado) -> Confirmados 0 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 7 | Receita R$ 0,00 | Estornados 0
banco              -> nenhum ingresso
```

## F07-C03: APROVADO

Dois eventos de A: "um" (lotação 5, R$ 10,00) com 1 venda; "dois" (lotação 8, R$ 33,33) com 2.

```
painel "um"   -> Confirmados 1 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 4 | Receita R$ 10,00 | Estornados 0
banco         -> confirmed 1000
painel "dois" -> Confirmados 2 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 6 | Receita R$ 66,66 | Estornados 0
banco         -> confirmed 3333; confirmed 3333
GET gestão de "um" como B            -> 404
GET como participante / visitante    -> 403 / 303 para /login
POST check-in, edição e cancelamento de "um" como B -> 404, 404, 404
```

Nenhuma dessas respostas negadas traz o painel.

## F07-C04: APROVADO

```
vitrine 0001, lotação 2; após confirmar
painel              -> Confirmados 1 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 1 | Receita R$ 20,00 | Estornados 0
editar lotação 5    -> 303
painel              -> Confirmados 1 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 4 | Receita R$ 20,00 | Estornados 0
editar lotação 0    -> 422, e o painel da resposta continua com 4 vagas
vitrine 0003; editar lotação 1 -> 409, e o painel da resposta mostra 3 vagas
editar lotação 2    -> 303
painel              -> Confirmados 1 | Pendentes 1 | Check-ins 0 | Vagas disponíveis 0 | Receita R$ 20,00 | Estornados 0
```

## F07-C05: APROVADO

```
vitrine 0001, 0001 a R$ 100,00
painel (na hora)       -> Confirmados 0 | Pendentes 2 | Check-ins 0 | Vagas disponíveis 8 | Receita R$ 0,00 | Estornados 0
painel (confirmados)   -> Confirmados 2 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 8 | Receita R$ 200,00 | Estornados 0
editar preço 150,00    -> 303; a receita continua R$ 200,00
vitrine 0001, 0002, 0003; 6,5 s depois
painel                 -> Confirmados 3 | Pendentes 1 | Check-ins 0 | Vagas disponíveis 6 | Receita R$ 350,00 | Estornados 0
banco                  -> confirmed 10000; confirmed 10000; confirmed 15000; declined 15000; pending 15000
```

Depois que o 0003 foi aprovado: `Confirmados 4 | Pendentes 0 | Receita R$ 500,00`.

## F07-C06: APROVADO

```
preço R$ 75,50; vitrine 0001 -> 303; API 0001 -> 202 pending; 6,5 s depois
painel -> Confirmados 2 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 8 | Receita R$ 151,00 | Estornados 0
banco  -> confirmed 7550; confirmed 7550 (API)
```

## F07-C07: APROVADO

Evento de C06. Em todas as leituras, Confirmados 2 e Receita R$ 151,00.

```
check-in do código da vitrine    -> 200 Entrada liberada                     -> painel: Check-ins 1
o mesmo código                   -> 200 Ingresso já utilizado                -> painel: Check-ins 1
ZZZZZZZZ                         -> 200 Ingresso inválido para este evento   -> painel: Check-ins 1
código confirmado de outro evento -> 200 Ingresso inválido para este evento  -> painel: Check-ins 1 (no outro, 0)
código pendente (0003)           -> 200 Ingresso não confirmado              -> painel: Check-ins 1
código da API, 8 envios simultâneos -> 1 Entrada liberada, 7 Ingresso já utilizado -> painel: Check-ins 2
```

## F07-C08: APROVADO

```
vitrine 0001, 0001, 0002; check-in de um confirmado -> Entrada liberada; vitrine 0003 e API 0004
painel -> Confirmados 2 | Pendentes 2 | Check-ins 1 | Vagas disponíveis 6 | Receita R$ 200,00 | Estornados 0
banco  -> confirmed 10000 entrou; confirmed 10000; declined 10000; pending 10000; pending 10000 (API)
POST /organizer/events/<id>/cancel -> 303; leitura imediata:
painel -> Confirmados 0 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 0 | Receita R$ 0,00 | Estornados 2
banco  -> refunded 10000 entrou; refunded 10000; declined 10000; cancelled 10000; cancelled 10000 (API)
46 s depois do cancelamento, com o prazo dos cartões lentos vencido:
painel -> Confirmados 0 | Pendentes 0 | Check-ins 0 | Vagas disponíveis 0 | Receita R$ 0,00 | Estornados 2
```

## Observações fora do contrato

- Com 30 compras simultâneas (15 na vitrine, 15 na API) para 5 vagas, o painel foi lido 2.864 vezes até as confirmações.
  Em todas, confirmados + pendentes + vagas somou 5. No fim: Confirmados 5, Vagas disponíveis 0.
- Por leitura do código, o evento, os totais e as vagas vêm de consultas separadas, sem transação comum. Em tese, uma abertura
  no instante exato de uma mudança pode misturar dois momentos; recarregar corrige. Não foi observado na prática.
- Os logs da aplicação não registraram erro nem resposta 5xx durante a avaliação.
- O painel é a primeira seção da gestão, como pede a spec.
- `./catraca gates` não foi executado: não faz parte do contrato.
