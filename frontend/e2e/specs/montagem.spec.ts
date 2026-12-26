import { test, expect } from '../apoio/base';
import { abrirComProjeto, pecaDe, peca, projeto } from '../apoio/cena';

test.describe('passo a passo da montagem', () => {
  test('a aba Montar abre a peça, conclui um passo e guarda o andamento', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('b1', 'bancada', { name: 'Bancada', x: 60, z: 40 })));
    await page.locator('[data-st=montar]').click();
    await page.locator('[data-testid=lista-montagem] [data-id=b1]').click();
    await expect(page.getByTestId('guia-montagem')).toContainText('1. Corte, lixe');
    await page.getByTestId('concluir-passo').click();
    await expect(page.getByTestId('guia-montagem')).toContainText('2. Monte a estrutura');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('guia-montagem')).toHaveCount(0);
    await expect.poll(async () => (await pecaDe(page, 'b1'))['mont']).toBe(1);
  });
});
