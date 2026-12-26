import { test, expect } from '../apoio/base';
import { adicionarPeca, abrirComProjeto, abrirMenuComMouse, avisos, escolherNoMenu, estado, pecaDe, peca, pontoDaPeca, projeto } from '../apoio/cena';

test.describe('tanque de cimento', () => {
  test('adicionar pelo painel, ver os litros e os materiais', async ({ page }) => {
    await abrirComProjeto(page, projeto());
    await adicionarPeca(page, '[data-t="tanque"]');
    await expect.poll(async () => (await estado(page))?.objs.map(o => o.type)).toEqual(['tanque']);
    await expect(page.locator('#editor')).toContainText('150 L até a borda e 122 L com a folga');
    expect((await avisos(page)).some(a => a.includes('22 cm de profundidade'))).toBe(true);
    await page.locator('[data-st=mat]').click();
    await expect(page.getByTestId('compras')).toContainText('Impermeabilizante atóxico');
  });

  test('trocar a massa pelo menu da peça', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('t1', 'tanque', { x: 60, z: 60 })));
    await abrirMenuComMouse(page, await pontoDaPeca(page, 't1'));
    await escolherNoMenu(page, 'sub:massa');
    await escolherNoMenu(page, 'set:massa:leve');
    await expect.poll(async () => (await pecaDe(page, 't1')).massa).toBe('leve');
  });
});

test.describe('sementeiras como filtro', () => {
  for (const [botao, nome] of [['#kitFiltroV', 'em pilha'], ['#kitFiltroH', 'lado a lado']] as const) {
    test(`montar o filtro ${nome} com um toque, sem avisos`, async ({ page }) => {
      await abrirComProjeto(page, projeto());
      await adicionarPeca(page, botao);
      await expect.poll(async () => (await estado(page))?.objs.filter(o => o.type === 'sementeira').length).toBe(4);
      expect(await avisos(page)).toEqual([]);
      await page.locator('[data-st=mat]').click();
      await expect(page.getByTestId('compras')).toContainText('Lã de filtro');
    });
  }
});

test('animar a água: mostra o estado do circuito e desliga', async ({ page }) => {
  await abrirComProjeto(page, projeto());
  await adicionarPeca(page, '#kitFiltroV');
  await page.locator('#animar').check();
  await expect(page.getByTestId('estado-da-agua')).toContainText('Água correndo');
  await page.locator('#animar').uncheck();
  await expect(page.getByTestId('estado-da-agua')).toHaveCount(0);
});
