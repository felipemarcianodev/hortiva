---
name: acompanhar-ci
description: Acompanha a CI do GitHub Actions até o fim depois de um push, diagnostica o que falhou pelo log, pelas fotos e pelo rastro do Playwright, e conta o resultado ao dono. Use depois de todo git push, quando a CI estiver vermelha, ou quando o usuário perguntar "passou no GitHub?", "a CI quebrou?".
---

# Acompanhar a CI

Build e testes locais verdes não encerram a entrega: a suíte de ponta a ponta roda só na CI, porque na máquina do dono ela
depende de pedido. O commit `678fbb0` ficou 11 horas vermelho sem ninguém avisar, e as falhas escondiam dois bugs reais.

## Acompanhar

```bash
id=$(gh run list --commit "$(git rev-parse HEAD)" --limit 1 --json databaseId -q '.[0].databaseId')
gh run watch "$id" --exit-status --interval 30   # em segundo plano: leva de 10 a 15 minutos
```

A tarefa em segundo plano morre com a sessão. **Na abertura de uma sessão nova**, confira a última: `gh run list --limit 3`.

## Diagnosticar

1. **Log.** `gh run view --log-failed` às vezes volta vazio. Pela API, sempre vem:
   ```bash
   gh run view "$id" --json jobs -q '.jobs[] | [.databaseId, .conclusion, .name] | @tsv'
   gh api repos/{owner}/{repo}/actions/jobs/ID_DO_JOB/logs | sed 's/\x1b\[[0-9;]*m//g' > ci.log
   grep -nE '^\S+ +[0-9]+\) |Expected|Received|[0-9]+ (failed|passed|flaky)' ci.log
   ```
2. **Fotos e rastro.** `gh run download "$id" -n relatorio-playwright -D <pasta nova no scratchpad>` e **abra a foto da falha**:
   ela costuma responder sozinha. O `trace.zip` tem os tempos de cada ação em `1-trace.trace` (uma linha JSON por evento).
3. **Já falhava antes?** Procure o mesmo teste no log do commit anterior, inclusive como `flaky`.

## Decidir

- **Nunca concluir "é instabilidade" sem explicar o mecanismo.** Valor errado (posição, texto, número) é suspeita de bug até
  prova em contrário: o teste do zoom "instável" mostrava a peça girando sozinha a cada toque.
- Reproduza sem a stack, com a skill `conferir-na-tela`; para imitar a CI, limite o processador
  (`Emulation.setCPUThrottlingRate`).
- Bug do app: corrigir no app e cobrir com teste do Vitest, além do E2E. Teste frágil: corrigir a espera. Não aumentar
  tempo limite nem número de tentativas para esconder.
- Causas já vistas: o arraste lento vira dedo segurado (550 ms) e abre o menu; recarregar a página logo depois do clique perde
  o que o app ainda ia gravar; a câmera ainda voa quando o teste calcula o ponto (`pontoDaPecaParada`).

## Contar ao dono

Diga o resultado mesmo quando for falha: o que quebrou, se afeta quem usa o app e o que foi feito. Correção que precise de
novo push segue a regra de push do `CLAUDE.md`.
