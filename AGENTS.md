# Catraca: guia dos agentes

Venda de ingressos para eventos pequenos. O produto está descrito no [PRD](docs/PRD.md).

## Comandos

| Comando | O que faz |
|---|---|
| `./catraca up` | Sobe tudo, com a seed, em `http://localhost:3080` |
| `./catraca down` | Derruba tudo; os dados ficam no volume |
| `./catraca gates` | Lint, tipos e testes, em banco descartável |

Em worktree, isole o ambiente: `COMPOSE_PROJECT_NAME=catraca-f04 CATRACA_PORT=3084 ./catraca up`.

## Mapa

| Artefato | Caminho |
|---|---|
| Produto, regras R01 a R13, features e waves | [docs/PRD.md](docs/PRD.md) |
| Decisões comuns, rotas, dados e concorrência | [docs/arquitetura.md](docs/arquitetura.md) |
| Spec, plano, contrato e relatórios | `docs/features/<feature>/` |
| Roteiro do avaliador | [docs/avaliacao.md](docs/avaliacao.md) |
| Estado do projeto | [docs/estado.json](docs/estado.json) |
| Contas da seed | [src/shared/seed.ts](src/shared/seed.ts) |

## Regras

1. Antes de codificar, leia a arquitetura e a spec, o plano e o contrato da feature. Se a spec estiver errada, corrija-a no mesmo PR.
2. Uma branch `feature/fNN-nome` e um PR por feature. Integre com merge commit; squash e rebase apagariam o commit citado nos relatórios.
3. Não faça PR com os gates vermelhos. Toda regra nova tem teste contra o PostgreSQL real.
4. Quem implementa não avalia e não escreve relatório. Relatório commitado não muda.
5. `docs/estado.json` só muda na `main`, pelo orquestrador.
6. Ao mexer em vagas, status ou evento, siga a seção "Concorrência" da arquitetura.
7. O modo padrão respeita os prazos do gateway do brief. Encurtar, só em teste.
8. O código roda direto no Node, sem compilação: importe com extensão `.ts` e use só sintaxe TypeScript apagável.
