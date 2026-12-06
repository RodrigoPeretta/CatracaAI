# Avaliação independente

Quem implementou não avalia. O avaliador é um subagente novo, de contexto vazio, que recebe só o ID da feature e o commit.

## Roteiro

1. Ler `AGENTS.md`, o `contract.md` da feature e, se precisar de rota ou formato, `docs/arquitetura.md` e `docs/PRD.md`.
2. Fazer um clone limpo no commit a avaliar e subir com projeto Compose e porta próprios.
3. Executar **todos** os itens do contrato contra o produto no ar, com o gateway no modo padrão, e guardar a saída real.
4. Escrever um relatório novo em `reports/eval-NN.md`, na pasta da feature, e derrubar o ambiente.

O avaliador não altera código, spec, contrato nem relatório anterior. Teste automatizado verde não é evidência de
comportamento; o item é exercitado de fora. Na dúvida, o veredito é REPROVADO.

## Relatório

Cabeçalho com feature, data e hora, commit avaliado (hash completo), ferramenta, modelo e resultado geral.
Depois, para cada item do contrato: ID, veredito (APROVADO ou REPROVADO), comando executado e saída observada.
Observações fora do contrato vão no fim e não mudam o veredito.

Relatório commitado não muda. Reprovou, corrige e avalia de novo, com o número seguinte. A nova avaliação executa o contrato inteiro.
