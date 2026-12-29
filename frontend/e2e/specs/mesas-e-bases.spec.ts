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

  test('troca a mesa de cavalete pela de quatro pés e mostra os campos dela', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('m1', 'mesa', { name: 'Mesa', x: 60, z: 60, L: 150, W: 55, H: 75 })));
    await page.locator('#objs button[data-id=m1]').click();
    await page.locator('#editor [data-k=modelo]').selectOption('pes');
    await expect.poll(async () => (await pecaDe(page, 'm1'))['modelo']).toBe('pes');
    await expect(page.locator('#editor [data-k=et]')).toHaveValue('1.5');
    await expect(page.locator('#editor [data-k=cav]')).toHaveCount(0);
    await page.getByTestId('carga-teste').selectOption('bacia');
    await expect(page.locator('[data-testid=resistencia] .veredito')).toBeVisible();
  });

  test('o quadro Material da mesa separa o que já tenho do que falta e diz como cortar', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteiro pronto', st: 8, x: 10, z: 120, L: 100, W: 40, H: 35 }),
      peca('m1', 'mesa', { name: 'Mesa', modelo: 'pes', x: 60, z: 20, L: 150, W: 55, H: 87, quadro: '5', pisa: 70, pisam: '5', pmeio: true }),
    ));
    await page.locator('#objs button[data-id=m1]').click();
    await page.getByTestId('tenho-pes').fill('4');
    await page.getByTestId('tenho-pes').blur();
    await expect.poll(async () => (await pecaDe(page, 'm1'))['tenpes']).toBe(4);
    await expect(page.getByTestId('madeira-mesa').getByRole('row', { name: /^Pé/ })).toContainText('2');
    await expect(page.getByTestId('barras-mesa')).toContainText('Barra 4 de 5 × 5 cm');
    await page.locator('[data-st=mat]').click();
    await expect(page.getByTestId('cortes')).not.toContainText('Canteiro pronto');
    await page.getByTestId('escopo-material').selectOption('tudo');
    await expect(page.getByTestId('cortes')).toContainText('Canteiro pronto');
  });
});
