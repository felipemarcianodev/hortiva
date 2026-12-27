import { test, expect } from '../apoio/base';
import { adicionarPeca, abrirComProjeto, arrastarComToque, clicarNaCena, esperarQuadros, peca, pecaDe, pontoDaPeca, pontoDaPecaParada, pontoNoComodo, projeto, tocarComToque } from '../apoio/cena';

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

test.describe('retorno de cada ação', () => {
  test('adicionar mostra o aviso curto sobre o 3D, que some sozinho', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('b1', 'bancada', { name: 'Bancada', x: 60, z: 40 })));
    await adicionarPeca(page, '[data-t=tambor]');
    await expect(page.getByTestId('aviso-3d')).toHaveText(/^Peça adicionada: /);
    await expect(page.getByTestId('aviso-3d')).toHaveText('', { timeout: 8000 });
    await expect(page.locator('#undo')).toHaveAttribute('aria-keyshortcuts', 'Control+Z');
  });
});

test.describe('selecionar e desselecionar', () => {
  const sel = (page: import('@playwright/test').Page) => page.locator('#objs button[aria-pressed=true]');

  test('clique no piso vazio e Esc tiram a seleção; a seleção volta com outro clique', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('t1', 'tambor', { name: 'Tambor', x: 100, z: 100, vol: 200, D: 58, A: 93 }),
      peca('b1', 'bancada', { name: 'Bancada', x: 20, z: 20 }),
    ));
    await clicarNaCena(page, await pontoDaPeca(page, 'b1'));
    await expect(sel(page)).toHaveAttribute('data-id', 'b1');
    await clicarNaCena(page, await pontoNoComodo(page, [260, 0, 170]));
    await expect(sel(page)).toHaveCount(0);

    await clicarNaCena(page, await pontoDaPeca(page, 'b1'));
    await expect(sel(page)).toHaveAttribute('data-id', 'b1');
    await page.keyboard.press('Escape');
    await expect(sel(page)).toHaveCount(0);
    await esperarQuadros(page);
  });
});

test.describe('mover, girar e excluir pelo teclado', () => {
  test('setas movem, R gira, Delete exclui com aviso e o Desfazer do aviso traz a peça de volta', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('b1', 'bancada', { name: 'Bancada', x: 60, z: 40 }), peca('t1', 'tambor', { name: 'Tambor', x: 200, z: 40 })));
    await page.locator('#objs button[data-id=b1]').click();
    await page.locator('#objs button[data-id=b1]').blur();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(async () => (await pecaDe(page, 'b1')).x).toBe(66);
    await page.keyboard.press('r');
    await expect.poll(async () => (await pecaDe(page, 'b1')).rot).toBe(90);
    await page.keyboard.press('Delete');
    await expect(page.getByTestId('aviso-3d')).toHaveText('Peça excluída: Bancada');
    await expect(page.locator('#objs button[aria-pressed=true]')).toHaveAttribute('data-id', 't1');
    await page.getByTestId('desfazer-aviso').click();
    await expect(page.locator('#objs button[data-id=b1]')).toBeVisible();
  });
});

test.describe('só com o teclado', () => {
  test('seleciona pela lista com Enter, edita o campo com unidade e exclui com Delete', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('b1', 'bancada', { name: 'Bancada', x: 60, z: 40 }), peca('t1', 'tambor', { name: 'Tambor', x: 200, z: 40 })));
    await page.locator('#objs button[data-id=b1]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#objs button[aria-pressed=true]')).toHaveAttribute('data-id', 'b1');
    const l = page.locator('[data-k=L]');
    await expect(l).toHaveAttribute('aria-label', 'Comprimento em cm');
    await l.fill('-3');
    await expect(l).toHaveAttribute('aria-invalid', 'true');
    await l.fill('140');
    await expect.poll(async () => (await pecaDe(page, 'b1')).L).toBe(140);
    await page.locator('#objs button[data-id=b1]').focus();
    await page.keyboard.press('Delete');
    await expect(page.getByTestId('aviso-3d')).toHaveText('Peça excluída: Bancada');
  });
});

test('clicar no meio da peça selecionada não gira a peça', async ({ page }) => {
  await abrirComProjeto(page, projeto(peca('c1', 'caixa', { L: 100, W: 40, H: 35, x: 100, z: 80 })));
  await page.locator('#objs button[data-id=c1]').click();
  await clicarNaCena(page, await pontoDaPecaParada(page, 'c1'));
  await esperarQuadros(page, 6);
  const c = await pecaDe(page, 'c1');
  expect([c.x, c.z, +(c['rot'] ?? 0)]).toEqual([100, 80, 0]);
});

test('o botão Girar vira o tambor pelos quatro lados e some no vaso, que é igual por todos', async ({ page }) => {
  await abrirComProjeto(page, projeto(peca('t1', 'tambor', { name: 'Tambor', x: 100, z: 80 }), peca('v1', 'vaso', { name: 'Vaso', x: 220, z: 80 })));
  await page.locator('#objs button[data-id=t1]').click();
  const girar = page.getByRole('button', { name: 'Girar', exact: true });
  for (const lado of [90, 180, 270, 0]) {
    await girar.click();
    await expect.poll(async () => (await pecaDe(page, 't1'))['rot']).toBe(lado);
  }
  await page.locator('#objs button[data-id=v1]').click();
  await expect(girar).toHaveCount(0);
});

test.describe('toque no celular', () => {
  test.use({ hasTouch: true });

  test('arrastar o dedo numa peça não selecionada arrasta só a vista; tocar seleciona; aí o arraste move a peça', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('b1', 'bancada', { name: 'Bancada', x: 60, z: 40 }), peca('t1', 'tambor', { name: 'Tambor', x: 200, z: 100 })), 'De cima');
    await page.locator('#objs button[data-id=t1]').click();
    const antes = await pecaDe(page, 'b1');
    const p = await pontoDaPecaParada(page, 'b1');
    await arrastarComToque(page, p, { x: p.x + 60, y: p.y + 40 });
    await esperarQuadros(page, 4);
    expect((await pecaDe(page, 'b1')).x).toBe(antes.x);
    await expect(page.locator('#objs button[aria-pressed=true]')).toHaveAttribute('data-id', 't1');

    const p2 = await pontoDaPecaParada(page, 'b1');
    await tocarComToque(page, p2);
    await expect(page.locator('#objs button[aria-pressed=true]')).toHaveAttribute('data-id', 'b1');
    // Ao tocar, a vista traz a peça para o meio: o ponto dela na tela muda.
    const p3 = await pontoDaPecaParada(page, 'b1');
    await arrastarComToque(page, p3, { x: p3.x + 60, y: p3.y });
    await expect.poll(async () => (await pecaDe(page, 'b1')).x).not.toBe(antes.x);
  });
});
