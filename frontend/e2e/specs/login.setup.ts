import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { test as preparar, expect } from '@playwright/test';
import { ARQUIVO_DA_SESSAO, USUARIO_E2E } from '../apoio/login';

preparar('entra pela tela do Keycloak e guarda a sessão', async ({ page }) => {
  await page.goto('/caderno');
  await expect(page).toHaveURL(/\/sso\/realms\/hortiva\//);
  await page.locator('#username').fill(USUARIO_E2E.nome);
  await page.locator('#password').fill(USUARIO_E2E.senha);
  await page.locator('#kc-login').click();
  await expect(page).toHaveURL(/\/caderno/);
  await expect(page.getByTestId('aba-caderno')).toBeVisible();
  // As preferências da tela ficam de fora: gravadas aqui com a animação ligada, elas venceriam o `comAnimacao: false` do apoio.
  const sessao = await page.context().storageState();
  for (const o of sessao.origins) o.localStorage = o.localStorage.filter(x => x.name !== 'hortiva-preferencias');
  mkdirSync(dirname(ARQUIVO_DA_SESSAO), { recursive: true });
  writeFileSync(ARQUIVO_DA_SESSAO, JSON.stringify(sessao));
});
