---
name: rodar-e2e
description: Roda a suíte E2E (Playwright) do Hortiva do jeito combinado — LOCAL sempre com --workers=3 (4 derruba esta máquina; o CI é que roda 4), suíte INTEIRA na stack isolada docker-compose.e2e.yml e stack derrubada no fim. Use quando o usuário pedir "roda os E2E", "testa no Playwright", "roda a suíte", e antes de declarar verde uma entrega que mexeu em frontend quando o dono pediu E2E (inclusive ao disparar um agente para isso — repasse estas regras no prompt dele).
---

# Rodar E2E do Hortiva

> A suíte E2E nasce na Fase 8 do `docs/PLANO-HORTIVA.md`. Antes disso esta skill não tem o que rodar: diga isso ao usuário. Ao criar a stack E2E, ajustar os comandos abaixo ao que foi criado de fato.

## Regras fixas
- **Local = `--workers=3`. Sempre.** Com `CI=true` o `playwright.config.ts` usa 4 workers, por isso o `--workers=3` vai **explícito** na linha de comando (a flag vence a config). 4 workers local gera falso vermelho por contenção e já derrubou a máquina.
- **CI = 4 workers**: é o juiz final do paralelismo; não mexer no config para "consertar" isso.
- **Suíte inteira**, nunca só os specs tocados nem a 1 worker (falso verde).
- **Nunca tocar** em containers de outros projetos (`planuz-*`, `moveplus-*`, `meus-cursos-*`…). Só `hortiva-e2e-*`.
- Não rodar build pesado (`dotnet build`, `npm run build`) **em paralelo** com o Playwright.

## Cenários que a suíte precisa cobrir (portados do protótipo)
- arrastar e empilhar em cada andar de bancada e estante;
- deslizar peças de parede;
- ligar canos e ajustar o caminho;
- menus de contexto por mouse e por toque;
- isopor em parede inteira, com recorte em volta da janela;
- rodízios e avisos.

## Passo a passo (a partir da raiz do repo)

1. **Subir a stack isolada:**
   ```bash
   cd docker
   docker compose -f docker-compose.e2e.yml down -v      # estado limpo
   export APP_VERSION=$(tr -d '[:space:]' < ../VERSION)
   docker compose -f docker-compose.e2e.yml build --parallel
   docker compose -f docker-compose.e2e.yml up -d
   docker stats --no-stream                               # conferir folga de memória
   ```
2. **Executar:**
   ```bash
   cd frontend
   CI=true npx playwright test --config=e2e/playwright.config.ts --workers=3
   ```
3. **Triagem de falhas** (os traces ficam em `frontend/e2e/results/html`):
   - timeout de `toBeVisible` ou `toContainText` que **não reproduz** num novo run do spec → contenção da máquina, não regressão; não "consertar" o teste à toa;
   - seletor ou premissa errados, ou bug de front → corrigir;
   - bug de backend → `test.fixme` com comentário apontando a evidência (request e resposta) e reportar;
   - repetir até ficar verde.
4. **Fechar:**
   ```bash
   cd frontend && npm run build && npx tsc -p e2e/tsconfig.json --noEmit
   cd ../docker && docker compose -f docker-compose.e2e.yml down -v
   docker ps -a --format '{{.Names}}' | grep hortiva-e2e || echo "stack E2E removida"
   ```
5. **Reportar** passed, failed, skipped e fixme, as correções feitas (bugs reais em destaque) e os bugs de backend com evidência.
