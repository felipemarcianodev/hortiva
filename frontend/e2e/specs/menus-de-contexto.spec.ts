import { test, expect } from '../apoio/base';
import {
  abrirComProjeto, abrirMenuComMouse, abrirMenuComToque, escolherNoMenu, estado, itemDoMenu, menu, pecaDe, peca, pontoDaPeca,
  pontoNoComodo, projeto, tocarComToque, esperarQuadros,
} from '../apoio/cena';

const umCanteiro = () => projeto(peca('c1', 'caixa', { name: 'Canteiro', x: 40, z: 60, L: 80, W: 40 }));

test.describe('menus de contexto com o mouse', () => {
  test('o botão direito numa peça abre o menu dela e "Duplicar" cria outra igual', async ({ page }) => {
    await abrirComProjeto(page, umCanteiro(), 'De cima');

    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));

    await expect(menu(page).locator('h4').first()).toHaveText('Canteiro');
    await expect(itemDoMenu(page, 'm:dup')).toBeVisible();
    await escolherNoMenu(page, 'm:dup');
    await expect(menu(page)).toBeHidden();
    await expect.poll(async () => (await estado(page))!.objs.filter(o => o.type === 'caixa').length).toBe(2);
  });

  test('o submenu "Cotação ›" junta as ações de cotação e "Cotar só esta peça" muda a cotação', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { name: 'Canteiro', x: 40, z: 60, L: 80, W: 40 }), peca('t1', 'tambor', { name: 'Tambor', x: 200, z: 60 })), 'De cima');
    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));
    await expect(itemDoMenu(page, 'q1')).toHaveCount(0);
    await escolherNoMenu(page, 'sub:cot');
    await expect(menu(page).locator('h4').first()).toHaveText('Cotação: Canteiro');
    await expect(menu(page).locator('button').first()).toHaveAttribute('data-c', 'back');
    await escolherNoMenu(page, 'q1');
    await expect(menu(page)).toBeHidden();
    await expect.poll(async () => (await estado(page))!.quotes).toMatchObject({ mode: 'custom', ids: ['c1'] });
  });

  test('o submenu de status troca o status da peça e "‹ Voltar" volta ao menu principal', async ({ page }) => {
    await abrirComProjeto(page, umCanteiro(), 'De cima');
    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));

    await escolherNoMenu(page, 'sub:st');
    await expect(menu(page).locator('h4').first()).toContainText('Status de Canteiro');
    await escolherNoMenu(page, 'back');
    await expect(itemDoMenu(page, 'sub:st')).toBeVisible();
    await escolherNoMenu(page, 'sub:st');
    await escolherNoMenu(page, 'st:3');

    await expect.poll(async () => (await pecaDe(page, 'c1')).st).toBe(3);
  });

  test('o botão direito no piso oferece criar peças ali e cria o canteiro', async ({ page }) => {
    await abrirComProjeto(page, umCanteiro(), 'De cima');

    await abrirMenuComMouse(page, await pontoNoComodo(page, [230, 0, 150]));

    await expect(menu(page).locator('h4').first()).toHaveText('Piso: colocar aqui');
    await escolherNoMenu(page, 'new:caixa');
    await expect.poll(async () => (await estado(page))!.objs.length).toBe(2);
  });

  test('o botão direito na parede oferece janela, luz e isopor, e cria a janela naquela parede', async ({ page }) => {
    await abrirComProjeto(page, umCanteiro(), 'De frente');

    await abrirMenuComMouse(page, await pontoNoComodo(page, [100, 150, 0]));

    await expect(menu(page).locator('h4').first()).toContainText('colocar aqui');
    await expect(itemDoMenu(page, 'new:janela')).toBeVisible();
    await expect(itemDoMenu(page, 'new:isofull')).toBeVisible();
    await escolherNoMenu(page, 'new:janela');
    await expect.poll(async () => (await estado(page))!.objs.some(o => o.type === 'janela' && o.parede === 'fundo')).toBe(true);
  });

  test('Esc e o clique fora fecham o menu sem mexer no projeto', async ({ page }) => {
    await abrirComProjeto(page, umCanteiro(), 'De cima');
    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();

    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));
    await page.locator('#guides').click({ force: true });
    await expect(menu(page)).toBeHidden();
    expect((await estado(page))!.objs).toHaveLength(1);
  });

  test('"Nível abaixo" leva a peça apoiada para o andar de baixo da bancada', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('b1', 'bancada', { x: 150, z: 40, L: 120, W: 60, H: 90, nprat: 1 }),
      peca('c1', 'caixa', { name: 'Canteiro', x: 180, z: 50, L: 40, W: 30, H: 12, pes: 0, apoio: 'b1', apoioN: 1, y: 90 }),
    ));
    await esperarQuadros(page, 10);
    expect((await pecaDe(page, 'c1')).apoioN).toBe(1);

    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));
    await escolherNoMenu(page, 'm:lv-');

    await expect.poll(async () => (await pecaDe(page, 'c1')).apoioN).toBe(0);
    expect((await pecaDe(page, 'c1')).y).toBeLessThan(90);
  });
});

test.describe('menus de contexto com toque', () => {
  test.use({ hasTouch: true });

  test('o toque longo numa peça abre o menu dela', async ({ page }) => {
    await abrirComProjeto(page, umCanteiro(), 'De cima');

    await abrirMenuComToque(page, await pontoDaPeca(page, 'c1'));

    await expect(menu(page).locator('h4').first()).toHaveText('Canteiro');
    await escolherNoMenu(page, 'm:dup');
    await expect.poll(async () => (await estado(page))!.objs.length).toBe(2);
  });

  test('o toque longo no piso abre o menu do piso', async ({ page }) => {
    await abrirComProjeto(page, umCanteiro(), 'De cima');

    await abrirMenuComToque(page, await pontoNoComodo(page, [230, 0, 150]));

    await expect(menu(page).locator('h4').first()).toHaveText('Piso: colocar aqui');
  });

  test('o toque curto só seleciona a peça: o menu não abre', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteiro', x: 40, z: 60, L: 80, W: 40 }),
      peca('c2', 'caixa', { name: 'Outro canteiro', x: 160, z: 60, L: 80, W: 40 }),
    ), 'De cima');

    await tocarComToque(page, await pontoDaPeca(page, 'c2'));
    await page.waitForTimeout(800);

    await expect(menu(page)).toBeHidden();
    await expect(page.getByTestId('lista-de-pecas').locator('[data-id="c2"]')).toHaveAttribute('aria-pressed', 'true');
  });
});
