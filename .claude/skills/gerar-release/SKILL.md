---
name: gerar-release
description: >-
  Gera uma release do Hortiva a partir da main, nesta ordem: gates de segurança (agentes OWASP .NET e Angular), gates de qualidade (builds, testes do backend e do domínio TypeScript; E2E só se o dono pedir) e, só com tudo verde, a release em si — calcula a próxima versão semver (vX.Y.Z) pela última release e pelos commits, grava a versão, cria a tag anotada com as notas e sobe a branch release/release-vX.Y.Z, que dispara o pipeline de publicação quando ele existir (Fase 8 do plano).
when_to_use: Quando o usuário pedir uma release ("gera um release", "faça uma release", "sobe a versão", "fecha a versão"). Não usar para commit/push comum — esses vão direto na main.
argument-hint: "[major | minor | patch]"
---

# Gerar release

Fluxo do projeto: **o dia a dia vai na `main`** (commit + push). A release é um retrato da `main` num
ponto: commit `chore(release): vX.Y.Z` + tag `vX.Y.Z` + branch `release/release-vX.Y.Z` criadas a partir dela.

## Versão (semver)

- `MAJOR.MINOR.PATCH`, começando em **v1.0.0**.
- **Automático** (padrão): algum commit `feat` desde a última release → **minor** (1.1.0 → 1.2.0);
  só `fix`/`chore`/`docs`/`refactor`… → **patch** (1.2.0 → 1.2.1).
- **Major** (1.x → 2.0.0) só quando o usuário pedir — mudança grande ou que quebra compatibilidade
  (API pública, URLs ou o formato do JSON do projeto).
- Se o usuário disser o tipo ("release minor", "patch"), passe `--bump`.

## Arquivos de versão (só a release altera)

| Arquivo | Quem lê |
|---|---|
| `VERSION` (raiz) | API: `backend/Directory.Build.props` no build local e no CI; no Docker vai como build arg `APP_VERSION` |
| `frontend/src/app/nucleo/version.ts` | App: onde a versão aparece na tela |
| `frontend/package.json` (`version`) | Informativo |

## Passos (nesta ordem; cada etapa só começa se a anterior terminou verde)

A release tem três tempos: **(A) gates de segurança**, **(B) gates de qualidade**, **(C) a release
em si** (versão, tag e branch `release/release-vX.Y.Z`). A branch é o último passo porque o push dela
dispara o deploy em produção (a partir da Fase 8): ela é a prova de que todo o resto passou. Nunca "criar a branch e
terminar o resto depois".

### A. Gates de segurança (primeiro, antes de qualquer outra coisa)

Rodar em paralelo os agentes de `.claude/agents/` sobre o que muda desde a última tag
(`git diff <última tag>..origin/main`, mais o código atual das áreas tocadas), só leitura:
- `seguranca-owasp-dotnet` (OWASP Top 10:2025 no backend .NET/ASP.NET Core);
- `seguranca-angular` (angular.dev/best-practices/security em `frontend/`).

Consolidar os achados por severidade:
- **Crítica ou Alta:** PARAR. Mostrar os achados ao usuário e perguntar se corrige antes (caminho
  padrão: correção em commit próprio na `main`, com testes, e a release recomeça do passo A) ou se
  segue mesmo assim (decisão explícita do usuário, registrada no relatório).
- **Média/Baixa:** não bloqueia; vai para o relatório final e, se for dívida real, para o roadmap.
- Teste ativo (DAST, fuzzing) contra ambiente só com autorização escrita do dono.

### B. Gates de qualidade (depois da segurança)

1. **Pré-requisitos** — a release congela o que está na `main` do origin:
   - `main` local igual a `origin/main` (o script bloqueia se houver commit não enviado);
   - **CI verde no commit que vai virar release**: `gh run list --commit "$(git rev-parse origin/main)"`. Vermelha ou em
     andamento bloqueia (skill `acompanhar-ci`);
   - os arquivos de versão sem mudança pendente (bloqueia);
   - mudanças **não relacionadas** do usuário na árvore são permitidas: o commit da release leva
     **só** os arquivos de versão (nunca `git add -A`).
2. **Builds:** `dotnet build backend/hortiva.slnx`; `npm run build` em `frontend/`;
   `npx tsc -p e2e/tsconfig.json --noEmit` em `frontend/`.
3. **Testes:** backend (unidade e integração) com `TestContainers=true dotnet test backend/tests/Hortiva.Tests/Hortiva.Tests.csproj`
   e domínio TypeScript com `npx ng test --watch=false` em `frontend/`.
4. **E2E: só quando o dono pedir**. Por padrão a release NÃO roda a suíte E2E;
   registrar no relatório que ficou de fora. Quando o dono pedir: suíte inteira pela skill `rodar-e2e`
   (local `--workers=3`, stack derrubada no fim), sem build pesado
   em paralelo com o Playwright.

Qualquer falha **bloqueia a release**: corrigir na `main` (commit + push), e recomeçar do gate que
falhou (se a correção tocar superfície sensível, refazer também o passo A). Nunca seguir com gate
vermelho, nem por "é intermitente": intermitência comprovada (não reproduz em re-run isolado) vai
descrita no relatório.

### C. Release (só com A e B verdes)

1. **Simular** (raiz do repositório):

   ```bash
   python .claude/skills/gerar-release/scripts/release.py
   ```

   Mostra última versão, nova versão e o motivo do tipo, as notas (agrupadas por tipo de commit) e os
   avisos/bloqueios.

2. **Aplicar** — o pedido do usuário já autoriza; aplique em seguida, salvo se a simulação apontar
   algo estranho (major sem pedido, zero commits, bloqueio):

   ```bash
   python .claude/skills/gerar-release/scripts/release.py --apply [--bump minor]
   ```

   Grava a versão nos 3 arquivos, commita `chore(release): vX.Y.Z` na `main` e faz push; cria a tag
   anotada `vX.Y.Z` (notas como descrição) nesse commit e, por último, envia a tag e a branch
   `release/release-vX.Y.Z`.

3. **Reportar** ao usuário: resumo da revisão de segurança (agente, achados por severidade, decisão),
   resultado de cada gate de qualidade (builds, testes backend e, se rodou, E2E com passed/failed/skipped),
   versão, motivo do tipo e resumo das notas. Se o pipeline de publicação já existir, ele dispara
   sozinho na branch; não declarar "está em produção" sem o run concluído. Depois do deploy, a tela
   mostra a versão nova (Ctrl+Shift+R por causa do service worker do PWA).

## Regras

- Release sempre a partir da `main`; nunca commitar direto numa branch de release. Correção urgente
  depois da release: corrige na `main` e gera outra release (patch).
- Nunca apagar/reescrever tag ou branch de release já enviada (o script recusa versão existente).
- Notas e mensagens seguem a regra dos commits: pt-BR, sem markdown, listas com hífen, sem assinatura de IA.
