import type { Page } from '@playwright/test';
import { test, expect } from '../apoio/base';
import { abrirComProjeto, peca, pontoDaPeca, projeto } from '../apoio/cena';

/** Duas peças na mesma altura: puxar a vista leva as duas juntas; girar muda a distância entre elas. */
const doisVasos = () => projeto(peca('v1', 'vaso', { x: 40, z: 90 }), peca('v2', 'vaso', { x: 220, z: 90 }));

async function puxarVista(page: Page, button: 'left' | 'right'): Promise<{ andou: number; longe: number; abriu: number }> {
  const a1 = await pontoDaPeca(page, 'v1'), a2 = await pontoDaPeca(page, 'v2'), tela = (await page.locator('canvas').first().boundingBox())!;
  const x = tela.x + tela.width / 2, y = tela.y + 30;
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x + 120, y, { steps: 10 });
  await page.mouse.up({ button });
  await page.waitForTimeout(800);
  const b1 = await pontoDaPeca(page, 'v1'), b2 = await pontoDaPeca(page, 'v2');
  return { longe: b2.x - a2.x, andou: Math.min(b1.x - a1.x, b2.x - a2.x), abriu: Math.abs((b2.x - b1.x) - (a2.x - a1.x)) };
}

test('puxar a área vazia com o mouse arrasta a tela, sem girar', async ({ page }) => {
  await abrirComProjeto(page, doisVasos());
  const { andou, abriu } = await puxarVista(page, 'left');
  expect(andou).toBeGreaterThan(40);
  expect(abriu).toBeLessThan(25);
});

test('puxar com o botão direito gira a vista e não abre o menu', async ({ page }) => {
  await abrirComProjeto(page, doisVasos());
  const { abriu } = await puxarVista(page, 'right');
  expect(abriu).toBeGreaterThan(25);
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('depois de aproximar uma peça, o que está longe ainda acompanha o mouse', async ({ page }) => {
  await abrirComProjeto(page, projeto(peca('v1', 'vaso', { x: 40, z: 150 }), peca('v2', 'vaso', { x: 220, z: 10 })));
  await page.locator('#objs button[data-id="v1"]').click();
  await page.locator('[data-v="sel"]').click();
  await page.waitForTimeout(800);
  expect((await puxarVista(page, 'left')).longe).toBeGreaterThan(90);
});

test('o zoom para antes da parede, e a peça perto dali continua à vista', async ({ page }) => {
  await abrirComProjeto(page, projeto(peca('v1', 'vaso', { x: 100, z: 10 })));
  const p = await pontoDaPeca(page, 'v1'), tela = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.move(p.x, p.y - 40);
  for (let i = 0; i < 60; i++) await page.mouse.wheel(0, -120);
  await page.waitForTimeout(800);
  const q = await pontoDaPeca(page, 'v1');
  expect(q.x).toBeGreaterThan(tela.x);
  expect(q.x).toBeLessThan(tela.x + tela.width);
  expect(q.y).toBeLessThan(tela.y + tela.height);
});
