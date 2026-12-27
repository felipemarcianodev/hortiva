---
name: executar-plano-faseado
description: Executa um plano faseado em markdown do Hortiva (docs/PLANO-HORTIVA.md, docs/ux/plano-*.md, docs/architecture/plano-*.md etc.) fase a fase, com os portões combinados — build do backend e do frontend, testes do backend (Testcontainers) e do domínio TypeScript (Vitest via `ng test`), correção até verde, plano atualizado, commit + push na main — e só então a próxima fase. Usa até 3 agentes Sonnet por fase com posse exclusiva de arquivos e o Opus coordenando. Use quando o usuário disser "execute o plano", "pode seguir com as fases", "faça fase a fase", ou apontar um arquivo de plano faseado para implementar.
---

# Executar plano faseado

## Regras do dono (não negociáveis)
- **Uma fase por vez.** Antes da próxima, rodar os portões que já existem no repositório (nas primeiras fases, parte deles ainda não existe; pular o que não existe e dizer isso no resumo):
  - backend: `dotnet build backend/hortiva.slnx` com 0 erros e `TestContainers=true dotnet test backend/tests/Hortiva.Tests/Hortiva.Tests.csproj` com 0 falhas;
  - frontend: `cd frontend && npm run build`, sem erros nem warnings novos;
  - domínio TypeScript: `cd frontend && npx ng test --watch=false` (o Angular 21 roda o Vitest), com 0 falhas e a cobertura combinada no plano;
  - E2E: `npx tsc -p frontend/e2e/tsconfig.json --noEmit` limpo, quando a pasta `e2e/` existir.
  - Erro → corrigir até verde. Só então commit + push.
- **Critério de pronto da fase:** cada fase do plano tem um "Pronto quando". Mostrar ao Felipe o critério cumprido antes de seguir.
- **Commit:** `tipo(escopo): descrição` em pt-BR com acentuação, corpo com o que mudou e a linha `Testes: ...` com números reais; **sem** `Co-Authored-By` nem assinatura de IA. Push direto na `main` (`git push origin main`), nunca `--force`. Nunca incluir arquivos do usuário que não são da fase (conferir `git status` e adicionar só o que a fase tocou; o hook recusa o que está na lista local).
- **Plano no mesmo commit:** marcar a fase como feita no próprio plano e registrar o que foi descoberto como item pendente `[ ]`.
- **Protótipo vale:** quando o plano e o `docs/referencia/simulador.html` discordarem, o protótipo vence e a diferença vira nota no plano.
- **Fases marcadas como "requer aprovação" ou "alto risco":** parar e perguntar ao usuário (AskUserQuestion, item a item) antes de executar. Nunca assumir aprovação.
- **Releases** só quando o usuário pedir (skill `gerar-release`).
- **E2E:** criar ou ajustar os specs das telas tocadas em cada fase. Executar a suíte E2E **só quando o dono pedir**, pela skill `rodar-e2e`; no resumo, dizer que não rodou.

## Antes de começar
1. Ler o plano inteiro e o `CLAUDE.md` (camadas do backend, domínio TS sem framework, nomenclatura, testes).
2. Confirmar o estado: `git status` (separar as mudanças do usuário), `git fetch` e `main` igual a `origin/main`.
3. Se o plano tiver decisões em aberto que mudam o desenho, perguntar antes da fase (uma vez, agrupado).

## Por fase
1. **Contrato:** se a fase mexe no backend e no frontend, escrever o contrato (rotas, DTOs, campos, enums, códigos de erro) num arquivo no scratchpad antes de disparar os agentes. Os dois lados implementam contra ele.
2. **Agentes (até 3, `model: sonnet`, em paralelo, `run_in_background`):** posse exclusiva de arquivos. Em geral:
   - Backend: `backend/src`, testes de integração e a migration única da fase;
   - Frontend: `frontend/src`, specs E2E e testes Vitest;
   - Docs: ADRs e notas do plano.
   - Cada prompt inclui: o plano e a fase, o contrato, as regras do CLAUDE.md que se aplicam, "NÃO faça commit/push", "não crie sub-agentes nem tarefas em segundo plano", o escopo de pastas e o que reportar.
   - Fase só de frontend → 1 ou 2 agentes. Não inventar trabalho.
3. **Integração (Opus):**
   - Ler os relatórios e conferir divergências entre os agentes: nomes de campo, rotas, formato de data, enums como `int` e regras inventadas pela doc.
   - Quando o backend e o frontend mudaram juntos, rodar uma **auditoria de conformidade front × back** (agente Sonnet) antes do commit.
   - Alinhar a documentação ao código: o código com teste é a verdade.
4. **Portões** (ver Regras). Se a máquina estiver lenta, não rodar build pesado em paralelo com outro.
   - Mudança em cálculo ou em toque: agente `revisor-do-simulador` no diff. Número de obra, aquário ou cultivo: `conferente-pratico`.
   - Mudança de tela: skill `conferir-na-tela`, com foto do celular e do computador.
5. **Commit + push.** Depois do push, acompanhar a CI até o fim (skill `acompanhar-ci`); a próxima fase não começa em cima de CI vermelha. Atualizar o plano e avisar o usuário em 2 a 4 linhas: o que entrou, os números dos testes e as pendências. Seguir para a próxima fase.

## Se algo travar
- Agente parado sem progresso (o mesmo número de ações por muito tempo) → `TaskStop` e redistribuir ou retomar.
- Teste instável → investigar a causa (corrida, dado de banco persistente, fuso) antes de "consertar" o teste.
- Queda da máquina ou do Docker → conferir `git status` e os containers, preservar o trabalho parcial válido e retomar a fase.

## Fim do plano
- Marcar o plano como EXECUTADO no topo e consolidar as pendências.
- Rodar a E2E completa (skill `rodar-e2e`) só se o dono pediu.
- Resumir ao usuário: fases, commits, números, pendências e o que precisa de aprovação ou decisão.
