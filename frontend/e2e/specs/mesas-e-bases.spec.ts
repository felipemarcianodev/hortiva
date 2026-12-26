import { test, expect } from '../apoio/base';
import { abrirComProjeto, pecaDe, peca, projeto } from '../apoio/cena';

test.describe('mesas e bases', () => {
  test('repete o caixote em 3 × 2 pelo editor', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixote', { name: 'Caixote', x: 20, z: 40, L: 50, W: 30, H: 30, boca: 'frente' })));
    await page.locator('#objs button[data-id=c1]').click();
    await page.getByTestId('repetir').getByRole('button').click();
    await expect(page.locator('#objs button[data-id]')).toHaveCount(6);
  });

  test('põe o aquário sobre caixotes com um toque', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('q1', 'aquario', { name: 'Aquário', x: 60, z: 60, L: 100, W: 40, H: 40 })));
    await page.locator('#objs button[data-id=q1]').click();
    await page.getByRole('button', { name: 'Pôr sobre caixotes' }).click();
    await expect.poll(async () => (await pecaDe(page, 'q1'))['apoio']).not.toBe('');
  });
});
