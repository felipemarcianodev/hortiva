import { test, expect } from '../apoio/base';
import { abrirComProjeto, peca, projeto } from '../apoio/cena';

test.describe('aparência da seleção', () => {
  test('a cor e o contorno escolhidos no ⚙ ficam guardados no navegador e não entram no projeto', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('b1', 'bancada', { name: 'Bancada', x: 60, z: 40 })));

    await page.getByTestId('abrir-ajustes').click();
    await page.locator('button.cor[data-cor="#00c2ff"]').click();
    await page.locator('[data-contorno=forte]').click();
    await expect(page.locator('button.cor[data-cor="#00c2ff"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('ajustes-selecao')).toHaveCount(0);

    await page.reload();
    await page.getByTestId('abrir-ajustes').click();
    await expect(page.locator('button.cor[data-cor="#00c2ff"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-contorno=forte]')).toHaveAttribute('aria-checked', 'true');
    expect(await page.locator('#json').inputValue().catch(() => '')).not.toContain('00c2ff');
  });
});
