import { test, expect } from '../apoio/base';

test.describe('login', () => {
  test('sem sessão, o app leva ao login e a API recusa', async ({ browser, baseURL }) => {
    const contexto = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    const page = await contexto.newPage();
    await page.goto('/');
    await expect(page.locator('#username')).toBeVisible();
    expect((await contexto.request.get('/api/projetos')).status()).toBe(401);
    await contexto.close();
  });

  test('com sessão, mostra quem entrou em Configurações', async ({ page }) => {
    await page.goto('/configuracoes');
    await expect(page.getByTestId('sua-conta')).toContainText('Teste');
    await expect(page.getByTestId('form-email')).toBeVisible();
  });
});
