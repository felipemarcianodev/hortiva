import { test, expect } from '../apoio/base';
import {
  abrirComProjeto, abrirMenuComMouse, arrastar, avisos, escolherNoMenu, pecaDe, peca, pontoDaPeca, pontoDoNivel, projeto,
} from '../apoio/cena';

const painelDeAvisos = (page: import('@playwright/test').Page) => page.getByTestId('avisos');

test.describe('rodízios', () => {
  test('rodízio fraco para um tambor cheio gera aviso; o carrinho tartaruga resolve', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('t1', 'tambor', { name: 'Tambor grande', x: 100, z: 60, vol: 200, D: 58, A: 93, rod: 'gel50', nrod: 4 }),
    ), 'De cima');

    await expect(painelDeAvisos(page)).toContainText('Tambor grande: cheio pesa');
    await expect(painelDeAvisos(page)).toContainText('cada rodízio precisa aguentar');

    // Pelo menu da peça: Rodízios > Carrinho tartaruga.
    await abrirMenuComMouse(page, await pontoDaPeca(page, 't1'));
    await escolherNoMenu(page, 'sub:rod');
    await escolherNoMenu(page, 'set:rod:tart');

    await expect.poll(async () => (await pecaDe(page, 't1')).rod).toBe('tart');
    await expect(painelDeAvisos(page)).not.toContainText('cada rodízio precisa aguentar');
    await expect(painelDeAvisos(page)).not.toContainText('Tambor grande: cheio pesa');
  });

  test('a mesma correção pelo campo do painel: escolher o rodízio e a quantidade', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('t1', 'tambor', { name: 'Tambor grande', x: 100, z: 60, vol: 200, D: 58, A: 93, rod: 'gel50', nrod: 4 }),
    ), 'De cima');
    await expect(painelDeAvisos(page)).toContainText('cada rodízio precisa aguentar');

    await page.locator('#editor select[data-k="rod"]').selectOption('ind50');
    await page.locator('#editor select[data-k="nrod"]').selectOption('8');

    // O protótipo guarda o valor do <select> como texto ("8"); o domínio lê com +o.nrod.
    await expect.poll(async () => Number((await pecaDe(page, 't1')).nrod)).toBe(8);
    expect((await pecaDe(page, 't1')).rod).toBe('ind50');
    await expect(painelDeAvisos(page)).not.toContainText('cada rodízio precisa aguentar');
  });
});

test.describe('avisos ligados a cada peça', () => {
  test('peça fora do cômodo avisa, o botão "Mostrar" seleciona a peça e corrigir a posição tira o aviso', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c0', 'caixa', { name: 'Canteiro bom', x: 10, z: 10, L: 60, W: 40 }),
      peca('c1', 'caixa', { name: 'Canteiro fora', x: 250, z: 10, L: 100, W: 40 }),
    ), 'De cima');

    await expect(painelDeAvisos(page)).toContainText('Canteiro fora passa dos limites do cômodo');
    await painelDeAvisos(page).locator('button[data-wsel][data-id="c1"]').click();
    await expect(page.getByTestId('lista-de-pecas').locator('[data-id="c1"]')).toHaveAttribute('aria-pressed', 'true');

    await page.locator('#editor input[data-k="x"]').fill('150');
    await page.locator('#editor input[data-k="x"]').blur();

    await expect(painelDeAvisos(page)).not.toContainText('passa dos limites');
    expect(await avisos(page)).toEqual([]);
  });

  test('peça alta demais para o andar da estante avisa que não cabe no vão', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('e1', 'estante', { name: 'Estante baixa', x: 150, z: 40, L: 80, W: 35, H: 150, andares: 6 }),
      peca('c1', 'caixa', { name: 'Canteiro alto', x: 10, z: 130, L: 40, W: 30, H: 35 }),
    ));
    expect(await avisos(page)).toEqual([]);

    await arrastar(page, await pontoDaPeca(page, 'c1'), await pontoDoNivel(page, 'e1', 0));

    await expect.poll(async () => (await pecaDe(page, 'c1')).apoio).toBe('e1');
    await expect(painelDeAvisos(page)).toContainText('Canteiro alto não cabe');
    await expect(painelDeAvisos(page)).toContainText('o vão é de');
  });

  test('bomba fraca para o recipiente avisa a vazão mínima (1000 L pedem ao menos 1000 L/h)', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('t1', 'caixad', { name: 'Caixa grande', x: 100, z: 20, vol: 1000, D: 152, A: 86 }),
      peca('p1', 'bomba', { name: 'Bomba pequena', em: 't1', vz: 300 }),
    ));

    await expect(painelDeAvisos(page)).toContainText('Bomba pequena: a vazão é pequena para Caixa grande');
  });
});
