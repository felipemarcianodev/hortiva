import { defineConfig, devices } from '@playwright/test';
import { ARQUIVO_DA_SESSAO } from './apoio/login';

/**
 * Testes de ponta a ponta do Hortiva. A stack isolada vem de docker/docker-compose.e2e.yml
 * (web em 4310, API em 5150); veja .claude/skills/rodar-e2e/SKILL.md.
 *
 * Paralelismo: 4 workers no CI e 3 na máquina do dono (4 já derrubou a máquina). Na máquina local a linha de comando
 * leva `--workers=3` explícito, que vence esta configuração mesmo com CI=true.
 */
const ci = !!process.env['CI'];

export default defineConfig({
  testDir: './specs',
  outputDir: './results/artefatos',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers: process.env.CI ? 4 : 3,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'results/html', open: 'never' }]],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:4310',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport: { width: 1280, height: 800 },
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // O service worker só entra nos testes que pedem (modo sem rede); nos demais ele atrapalharia o isolamento.
    serviceWorkers: 'block',
  },
  projects: [
    // Entra uma vez pela tela do Keycloak; os testes reaproveitam a sessão.
    { name: 'login', testMatch: /login\.setup\.ts/, use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chromium',
      dependencies: ['login'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: ARQUIVO_DA_SESSAO,
        viewport: { width: 1280, height: 800 },
        launchOptions: {
          // WebGL por software (SwiftShader): o headless do CI e das máquinas sem GPU não tem placa de vídeo.
          args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
        },
      },
    },
  ],
});
