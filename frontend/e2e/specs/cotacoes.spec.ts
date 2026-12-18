import type { Page } from '@playwright/test';
import { test, expect } from '../apoio/base';
import { abrirComProjeto, estado, peca, projeto } from '../apoio/cena';
import { precosDoItem } from '../apoio/servidor';

const aoGravarLoja = (page: Page) => page.waitForResponse(r => /\/api\/lojas\//.test(r.url()) && r.request().method() === 'PUT' && r.ok());

/** Abre a aba de cotações pelo cabeçalho (navegação do app, sem recarregar) e espera o catálogo chegar. */
async function abrirCotacoes(page: Page): Promise<void> {
  const lojas = page.waitForResponse(r => r.url().endsWith('/api/lojas') && r.ok());
  await page.getByTestId('aba-cotacoes').click();
  await expect(page.getByTestId('aba-cotacoes-conteudo')).toBeVisible();
  await lojas;
}

test.describe('aba de cotações', () => {
  test('preço digitado é gravado no catálogo, destaca o menor e volta depois de recarregar', async ({ page, request }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { name: 'Canteiro da cotação', x: 20, z: 20 })));
    await abrirCotacoes(page);

    const linha = page.locator('#qtb tr[data-chave^="tabua|"]');
    await expect(linha).toBeVisible();
    const chave = (await linha.getAttribute('data-chave'))!;
    const barato = 30 + Math.floor(Math.random() * 40) + 0.5;
    const caro = barato + 12;

    await linha.locator('input[data-j="0"]').fill(String(barato));
    await linha.locator('input[data-j="1"]').fill(String(caro));

    await expect(linha.locator('input[data-j="0"]')).toHaveClass(/win/);
    await expect(linha.locator('input[data-j="1"]')).not.toHaveClass(/win/);
    await expect(linha.locator('td.best')).toContainText('R$');
    await expect(linha.locator('td.best')).not.toHaveText('—');
    // Cada célula tem o próprio temporizador de 800 ms e o próprio PUT. Dois `waitForResponse` em paralelo resolvem os dois
    // no primeiro PUT, então a espera é pelo estado do catálogo no servidor, que só fica completo depois dos dois envios.
    await expect.poll(async () => (await precosDoItem(request, chave)).slice(0, 2), { timeout: 15_000 }).toEqual([barato, caro]);

    // O preço vale para o catálogo inteiro: depois de recarregar a aba, ele continua lá.
    await page.goto('/cotacoes');
    const depois = page.locator(`#qtb tr[data-chave="${chave}"]`);
    await expect(depois.locator('input[data-j="0"]')).toHaveValue(String(barato));
    await expect(depois.locator('input[data-j="1"]')).toHaveValue(String(caro));
    await expect(depois.locator('input[data-j="0"]')).toHaveClass(/win/);
  });

  test('o nome da loja é editável e fica guardado no catálogo', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { x: 20, z: 20 })));
    await abrirCotacoes(page);
    const nome = `Casa do Jardim ${Date.now() % 100000}`;

    const gravada = aoGravarLoja(page);
    await page.locator('#qs2').fill(nome);
    await gravada;

    await page.goto('/cotacoes');
    await expect(page.locator('#qs2')).toHaveValue(nome);
    await expect(page.locator('#qtable thead')).toContainText(nome);
  });

  test('o status da peça muda na aba e vale no simulador', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { name: 'Canteiro', x: 20, z: 20 })));
    await abrirCotacoes(page);

    await page.locator('select[data-st="c1"]').selectOption('3');

    await page.getByTestId('aba-montagem').click();
    await expect.poll(async () => (await estado(page))?.objs[0]?.st).toBe(3);
  });

  test('escolher as peças da cotação muda a lista de itens', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteiro', x: 20, z: 20 }),
      peca('i1', 'isopor', { name: 'Placa', parede: 'fundo', L: 100, H: 50, pos: 0, y: 0, e: 2 }),
    ));
    await abrirCotacoes(page);
    await expect(page.locator('#qtb tr[data-chave^="isopor|"]')).toBeVisible();
    await expect(page.locator('#qtb tr[data-chave^="tabua|"]')).toBeVisible();

    await page.locator('[data-qm="none"]').click();
    await page.locator('#qchips [data-qo="i1"]').click();

    await expect(page.locator('#qtb tr[data-chave^="isopor|"]')).toBeVisible();
    await expect(page.locator('#qtb tr[data-chave^="tabua|"]')).toHaveCount(0);
  });
});

test.describe('aba de cotações no celular', () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true });

  test('cada item vira um cartão com os três preços à vista, sem rolar para o lado', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { x: 20, z: 20 })));
    await abrirCotacoes(page);

    await expect(page.locator('#qtable thead')).toBeHidden();
    const linha = page.locator('#qtb tr[data-chave^="tabua|"]');
    await linha.scrollIntoViewIfNeeded();
    for (const j of [0, 1, 2]) await expect(linha.locator(`input[data-j="${j}"]`)).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const larguraDoStatus = await page.locator('#stb select').first().evaluate(e => e.getBoundingClientRect().width);
    expect(larguraDoStatus).toBeGreaterThan(200);
  });
});
