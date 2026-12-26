import type { Page } from '@playwright/test';
import { test, expect } from '../apoio/base';
import { adicionarPeca, abrirComProjeto, esperarSalvo, estado, indicador, peca, projeto } from '../apoio/cena';
import { esperarVinculo, precosDoItem, projetoNoServidor } from '../apoio/servidor';

// O modo sem rede depende do service worker: aqui ele fica ligado (nos demais specs é bloqueado).
test.use({ serviceWorkers: 'allow' });
test.setTimeout(120_000);

const adicionar = (page: Page, tipo: string) => adicionarPeca(page, `[data-t="${tipo}"]`);
const total = async (page: Page) => (await estado(page))?.objs.length;

/**
 * Espera o service worker assumir a página e guardar a casca do app: ele só registra quando o app fica estável
 * (até 30 s) e só então baixa os arquivos. Depois recarrega a página, já sob o controle dele.
 */
async function esperarCascaEmCache(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), { timeout: 60_000 }).toBe(true);
  await expect.poll(() => page.evaluate(async () => {
    const ngsw = await (await fetch('/ngsw.json', { cache: 'no-store' })).json() as { assetGroups: Array<{ installMode: string; urls: string[] }> };
    const previstos = ngsw.assetGroups.filter(g => g.installMode === 'prefetch').reduce((n, g) => n + g.urls.length, 0);
    let guardados = 0;
    for (const nome of await caches.keys()) if (nome.includes(':assets:')) guardados += (await (await caches.open(nome)).keys()).length;
    return previstos > 0 && guardados >= previstos;
  }), { timeout: 60_000 }).toBe(true);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 15_000 }).toBe(true);
}

test.describe('modo sem rede', () => {
  test('edita sem internet, reabre com a cópia local e sobe a mudança quando a rede volta', async ({ page, context, request }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { name: 'Canteiro', x: 20, z: 20 })));
    const v = await esperarVinculo(page);
    await esperarCascaEmCache(page);
    await expect.poll(() => total(page)).toBe(1);

    await context.setOffline(true);
    await adicionar(page, 'bancada');
    await expect(page.getByTestId('sem-internet')).toBeVisible();
    await expect(indicador(page)).toHaveAttribute('data-estado', 'sem-conexao', { timeout: 15_000 });
    await expect(indicador(page)).toHaveText('Sem conexão: guardado neste aparelho');
    // O servidor (consultado por fora do navegador) ainda não sabe da bancada.
    expect((await projetoNoServidor(request, v.id)).dados.objs).toHaveLength(1);
    // Dá tempo de a cópia local chegar ao IndexedDB antes de recarregar.
    await page.waitForTimeout(1000);

    // Fechou e abriu de novo sem internet: a página vem do service worker e o projeto, da cópia local.
    await page.reload();
    await expect.poll(() => total(page)).toBe(2);
    await expect(page.getByTestId('sem-internet')).toBeVisible();
    await expect(indicador(page)).toHaveAttribute('data-estado', 'sem-conexao', { timeout: 15_000 });

    await context.setOffline(false);
    await expect(indicador(page)).toHaveAttribute('data-estado', 'salvo', { timeout: 30_000 });
    await expect(page.getByTestId('sem-internet')).toBeHidden();
    await expect.poll(async () => (await projetoNoServidor(request, v.id)).dados.objs.length).toBe(2);
    await esperarSalvo(page);
  });

  test('preço digitado sem rede entra na fila e sobe para o catálogo quando a conexão volta', async ({ page, context, request }) => {
    await abrirComProjeto(page, projeto(peca('i1', 'isopor', { name: 'Placa', parede: 'fundo', L: 100, H: 50, pos: 0, y: 0, e: 2 })));
    await esperarSalvo(page);
    await esperarCascaEmCache(page);

    const lojas = page.waitForResponse(r => r.url().endsWith('/api/lojas') && r.ok());
    await page.getByTestId('aba-cotacoes').click();
    await lojas;
    const linha = page.locator('#qtb tr[data-chave^="isopor|"]');
    await expect(linha).toBeVisible();
    const chave = (await linha.getAttribute('data-chave'))!;
    const preco = 20 + Math.floor(Math.random() * 60) + 0.25;

    await context.setOffline(true);
    await linha.locator('input[data-j="2"]').fill(String(preco));
    await expect(page.getByTestId('aviso-catalogo')).toBeVisible({ timeout: 15_000 });
    await expect(linha.locator('input[data-j="2"]')).toHaveValue(String(preco));

    await context.setOffline(false);
    await expect.poll(async () => (await precosDoItem(request, chave))[2], { timeout: 30_000 }).toBe(preco);
    await expect(page.getByTestId('aviso-catalogo')).toBeHidden({ timeout: 15_000 });
  });
});
