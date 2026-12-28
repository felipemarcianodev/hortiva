import { test, expect } from '../apoio/base';
import { abrirComProjeto, avisos, estado, projeto } from '../apoio/cena';

test('põe a churrasqueira pelo painel, sobe a grelha e marca que fica ao ar livre', async ({ page }) => {
  await abrirComProjeto(page, projeto());
  await page.locator('details[data-grupo="Mesas e bases"] > summary').click();
  await page.getByRole('button', { name: 'Churrasqueira de tijolos', exact: true }).click();
  await expect.poll(async () => (await estado(page))?.objs.map(o => o.type)).toEqual(['churrasqueira']);
  expect((await avisos(page)).join()).toContain('monóxido de carbono');
  await page.locator('input[data-k=ceu]').check();
  await expect.poll(() => avisos(page)).toEqual([]);
  await page.locator('input[data-k=fgre]').fill('4');
  await page.locator('input[data-k=fgre]').press('Tab');
  await expect.poll(async () => +((await estado(page))?.objs[0]['fgre'] as number)).toBe(4);
});
