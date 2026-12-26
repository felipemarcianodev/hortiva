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
  await page.context().storageState({ path: ARQUIVO_DA_SESSAO });
});
