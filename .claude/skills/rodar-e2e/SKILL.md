---
name: rodar-e2e
description: Roda a suíte E2E (Playwright) do Hortiva do jeito combinado — LOCAL sempre com --workers=3 (4 derruba esta máquina; o CI é que roda 4), suíte INTEIRA na stack isolada docker-compose.e2e.yml e stack derrubada no fim. Use quando o usuário pedir "roda os E2E", "testa no Playwright", "roda a suíte", e antes de declarar verde uma entrega que mexeu em frontend quando o dono pediu E2E (inclusive ao disparar um agente para isso — repasse estas regras no prompt dele).
---

# Rodar E2E do Hortiva

> A suíte nasceu na Fase 8 do `docs/PLANO-HORTIVA.md`. O Hortiva **não vai para produção**: os E2E rodam só na máquina do dono (quando ele pedir) e no GitHub Actions (`.github/workflows/ci.yml`, job `e2e`, 4 workers).

## O que existe
- **Stack isolada:** `docker/docker-compose.e2e.yml`, projeto `hortiva-e2e`, containers `hortiva-e2e-postgres` (dados em tmpfs, sem porta publicada), `hortiva-e2e-keycloak` (só pelo `/sso` do front, com um usuário de teste), `hortiva-e2e-api` (porta 5150) e `hortiva-e2e-web` (porta 4310, build de produção do front pelo `frontend/Dockerfile`, com o `/api` levado para a API). Não colide com o ambiente de desenvolvimento (5433, 5140 e 4210).
- **Playwright:** `frontend/e2e/` (`playwright.config.ts`, `tsconfig.json`, `apoio/`, `specs/`). Relatório html em `frontend/e2e/results/html`, rastros em `frontend/e2e/results/artefatos`.
- **Gancho de teste da cena:** com `localStorage['hortiva-e2e'] = '1'` (ligado pelo fixture em `apoio/base.ts`), a cena publica `window.__hortivaE2E` com funções só de leitura (`projeto()`, `avisos()`, `pecaNaTela()`, `nivelNaTela()`, `alcaNaTela()`, `pontoNaTela()`). É por ele que o teste sabe onde clicar no WebGL e lê o estado. Sem a chave, nada é publicado. Código em `frontend/src/app/paginas/simulador/cena/gancho-e2e.ts`.
- **Login:** o projeto `login` do Playwright entra uma vez pela tela do Keycloak e grava a sessão em `e2e/results/sessao.json`; os testes a reaproveitam, e o `request` do fixture já leva o token (`apoio/login.ts`).
- **Specs** (um por tema, em `frontend/e2e/specs/`): a pasta é a lista que vale. Tema novo ganha arquivo novo; antes de criar, veja se um deles já cobre.

## Regras fixas
- **Local = `--workers=3`. Sempre.** Com `CI=true` o `playwright.config.ts` usa 4 workers, por isso o `--workers=3` vai **explícito** na linha de comando (a flag vence a config). 4 workers local gera falso vermelho por contenção e já derrubou a máquina.
- **Falhou na CI:** skill `acompanhar-ci`.
- **CI = 4 workers**: é o juiz final do paralelismo; não mexer no config para "consertar" isso.
- **Suíte inteira**, nunca só os specs tocados nem a 1 worker (falso verde).
- **Nunca tocar** em containers de outros projetos (`planuz-*`, `moveplus-*`, `meus-cursos-*`…) nem nos `hortiva-*` do desenvolvimento (`hortiva-postgres`, `hortiva-api`, `hortiva-web`). Só `hortiva-e2e-*`.
- Não rodar build pesado (`dotnet build`, `npm run build`) **em paralelo** com o Playwright.
- Só roda quando o dono pedir. Para conferir sem rodar: `npx tsc -p e2e/tsconfig.json --noEmit` e `npx playwright test --list --config=e2e/playwright.config.ts`.

## Passo a passo (a partir da raiz do repo)

1. **Subir a stack isolada:**
   ```bash
   export APP_VERSION=$(tr -d '[:space:]' < VERSION)
   docker compose -f docker/docker-compose.e2e.yml down -v      # estado limpo
   docker compose -f docker/docker-compose.e2e.yml up -d --build --wait
   docker stats --no-stream                                      # conferir folga de memória
   ```
   Confira: `curl -fs http://localhost:4310/api/health` (passa pelo proxy do front até a API).
2. **Executar** (o Chromium do Playwright é instalado uma vez com `npx playwright install chromium`):
   ```bash
   cd frontend
   CI=true npx playwright test --config=e2e/playwright.config.ts --workers=3
   ```
   Outro endereço da stack: `E2E_BASE_URL=http://localhost:4310`.
3. **Triagem de falhas** (os rastros ficam em `frontend/e2e/results/`; abrir o relatório com `npx playwright show-report e2e/results/html`):
   - timeout de `toBeVisible` ou `toContainText` que **não reproduz** num novo run do spec → contenção da máquina, não regressão; explique o mecanismo antes de concluir isso. Valor errado (posição, número, texto) é suspeita de bug;
   - seletor ou premissa errados, ou bug de front → corrigir;
   - bug de backend → `test.fixme` com comentário apontando a evidência (request e resposta) e reportar;
   - repetir até ficar verde.
4. **Fechar:**
   ```bash
   cd frontend && npm run build && npx tsc -p e2e/tsconfig.json --noEmit
   cd .. && docker compose -f docker/docker-compose.e2e.yml down -v
   docker ps -a --format '{{.Names}}' | grep hortiva-e2e || echo "stack E2E removida"
   ```
5. **Reportar** passed, failed, skipped e fixme, as correções feitas (bugs reais em destaque) e os bugs de backend com evidência.

## Convenções da suíte
- **O `tsc` não confere seletor:** `'caixa'` no lugar de `'[data-t="caixa"]'` compila e só quebra na CI. Copie o seletor do HTML e valide com a skill `conferir-na-tela`.
- **Animação desligada por padrão** no fixture, porque a cena redesenhada sem parar atrasa os gestos sem placa de vídeo. Quem testa a animação usa `test.use({ comAnimacao: true })`.
- **Gesto de toque numa máquina lenta:** o app abre o menu com 550 ms de dedo parado. Use `arrastarComToque` e `tocarComToque`; em gesto próprio, mande o toque e o primeiro movimento juntos (`Promise.all`).
- **Ponto depois de a câmera se mexer:** `pontoDaPecaParada`, e não uma espera de quadros.
- **Antes de `page.reload()`**, espere o efeito do último clique aparecer na tela: o app grava junto com ele.
- Cada teste abre o simulador, cola um projeto no painel ("Guardar ou carregar o projeto") e confere pelo estado (`window.__hortivaE2E.projeto()`, painel de avisos, listas, API), nunca por pixel.
- Arrastar: `apoio/cena.ts` `arrastar()` faz um primeiro passo curto e espera quadros; sem isso as peças de parede não fixam a referência do arraste.
- Vistas: "De cima" para peças de piso, "De frente" para parede e a vista padrão (3D) para andares de bancada e estante.
- Menus: esperar ~260 ms antes de clicar num item (o app ignora o clique nos primeiros 180 ms).
- O catálogo de preços é global e a stack é compartilhada pelos workers: só o spec `cotacoes` mexe no item das tábuas; o `sem-rede` usa o item do isopor.
- O modo sem rede liga o service worker (`serviceWorkers: 'allow'`); nos demais specs ele fica bloqueado.
