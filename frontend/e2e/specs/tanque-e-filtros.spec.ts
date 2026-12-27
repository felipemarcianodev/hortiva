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

test.describe('filtro de jardineira', () => {
  // O estado da água só aparece com a animação ligada.
  test.use({ comAnimacao: true });

  test('em 3 partes: monta em cima do tanque e lista os materiais', async ({ page }) => {
    await abrirComProjeto(page, projeto());
    await adicionarPeca(page, '#kitFiltroJ');
    await expect.poll(async () => (await estado(page))?.objs.find(o => o.type === 'sementeira')?.recheio).toBe('partes');
    expect(await avisos(page)).toEqual([]);
    await expect(page.getByTestId('estado-da-agua')).toContainText('Água correndo');
    await page.locator('[data-st=mat]').click();
    await expect(page.getByTestId('compras')).toContainText('Silicone para aquário');
    await expect(page.getByTestId('compras')).toContainText('Mídia biológica');
  });
});

test('canteiro: escolher as plantas e a frutífera do desenho', async ({ page }) => {
  await abrirComProjeto(page, projeto());
  await adicionarPeca(page, '[data-t="caixa"]');
  await page.locator('#editor [data-k="horta"]').selectOption('flores');
  await page.locator('#editor [data-k="fruta"]').selectOption('limao');
  await expect.poll(async () => { const c = (await estado(page))?.objs.find(o => o.type === 'caixa'); return [c?.horta, c?.fruta]; }).toEqual(['flores', 'limao']);
});

test('montar a partir de: a tábua que a pessoa tem vira plano de corte e lista do que falta', async ({ page }) => {
  await abrirComProjeto(page, projeto());
  await adicionarPeca(page, '[data-t="caixa"]');
  await page.locator('.como-montar').click();
  const guia = page.getByTestId('guia-montagem');
  await guia.getByText('Montar a partir do material que eu tenho').click();
  await guia.getByTestId('mais-material').click();
  await expect(guia.getByTestId('resultado-bruto')).toContainText('Falta comprar');
  await expect(guia.getByRole('heading', { name: '1. Prepare o material' })).toBeVisible();
});

test.describe('animação', () => {
  test.use({ comAnimacao: true });

  test('animar a água: mostra o estado do circuito e desliga', async ({ page }) => {
    await abrirComProjeto(page, projeto());
    await adicionarPeca(page, '#kitFiltroV');
    await expect(page.locator('#animar')).toBeChecked();
    await expect(page.getByTestId('estado-da-agua')).toContainText('Água correndo');
    await page.locator('#animar').uncheck();
    await expect(page.getByTestId('estado-da-agua')).toHaveCount(0);
  });
});
