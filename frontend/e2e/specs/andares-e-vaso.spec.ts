import { test, expect } from '../apoio/base';
import {
  adicionarPeca,
  abrirComProjeto, abrirMenuComMouse, arrastar, avisos, escolherNoMenu, estado, pecaDe, peca, pontoDaPeca, pontoDoNivel, projeto,
} from '../apoio/cena';

const painelDeAvisos = (page: import('@playwright/test').Page) => page.getByTestId('avisos');
const andares = { nband: 2, vao: 40, esa: 7, esb: 7, meio: false, mea: 3.5, meb: 7 };

test.describe('vaso', () => {
  test('adicionar pelo painel, apoiar no canteiro e mudar o formato pelo menu', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteiro', x: 60, z: 40, L: 150, W: 40, H: 35 }),
      peca('v0', 'vaso', { name: 'Vaso solto', x: 120, z: 140, D: 30, A: 25 }),
    ));

    const vaso = { id: 'v0' };
    await arrastar(page, await pontoDaPeca(page, vaso.id), await pontoDoNivel(page, 'c1', 0));
    await expect.poll(async () => (await pecaDe(page, vaso.id)).apoio).toBe('c1');

    await abrirMenuComMouse(page, await pontoDaPeca(page, vaso.id));
    await escolherNoMenu(page, 'sub:formato');
    await escolherNoMenu(page, 'set:formato:pet');
    await expect.poll(async () => (await pecaDe(page, vaso.id)).formato).toBe('pet');
    await page.locator('[data-st=mat]').click();
    await expect(page.getByTestId('compras')).toContainText('Garrafa PET de 2 L para vaso');

    await page.locator('[data-st=pecas]').click();
    await adicionarPeca(page, '[data-t="vaso"]');
    await expect.poll(async () => (await estado(page))?.objs.filter(o => o.type === 'vaso').length).toBe(2);
  });

  test('"Transformar em vaso" troca o canteiro por um vaso no mesmo lugar', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteirinho', x: 60, z: 60, L: 40, W: 30, H: 25 }),
    ));
    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));
    await escolherNoMenu(page, 'm:vaso');
    await expect.poll(async () => (await pecaDe(page, 'c1')).type).toBe('vaso');
    expect(await pecaDe(page, 'c1')).toMatchObject({ name: 'Canteirinho', D: 30, A: 25 });
  });
});

test.describe('canteiro com andares de bancada', () => {
  test('ligar 2 andares pelo menu e arrastar um aquário para o andar 1', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteiro', x: 60, z: 60, L: 150, W: 40, H: 35, pes: 3 }),
      peca('a1', 'aquario', { name: 'Aquário', x: 40, z: 150, vol: 20, L: 40, W: 25, H: 25 }),
    ));

    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));
    await escolherNoMenu(page, 'sub:nband');
    await escolherNoMenu(page, 'set:nband:2');
    await expect.poll(async () => Number((await pecaDe(page, 'c1')).nband)).toBe(2);
    expect(await pecaDe(page, 'c1')).toMatchObject({ vao: 40, esa: 7, esb: 7, trava: true });

    await arrastar(page, await pontoDaPeca(page, 'a1'), await pontoDoNivel(page, 'c1', 1));
    await expect.poll(async () => (await pecaDe(page, 'a1')).apoio).toBe('c1');
    expect((await pecaDe(page, 'a1')).apoioN).toBe(1);
    expect((await pecaDe(page, 'a1')).y).toBe(80);
  });

  test('aquário pesado avisa que o andar passa da capacidade; o reforço no meio resolve', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteiro', x: 60, z: 60, L: 150, W: 40, H: 35, pes: 3, ...andares }),
      peca('a1', 'aquario', { name: 'Aquário', vol: 100, L: 80, W: 35, H: 36, apoio: 'c1', apoioN: 1, x: 95, z: 62 }),
    ));
    await expect(painelDeAvisos(page)).toContainText('o andar 1 leva uns 142 kg e aguenta uns 105 kg');

    await abrirMenuComMouse(page, await pontoDaPeca(page, 'c1'));
    await escolherNoMenu(page, 'tog:meio');
    await expect.poll(async () => (await pecaDe(page, 'c1')).meio).toBe(true);
    await expect(painelDeAvisos(page)).not.toContainText('aguenta uns');
  });

  test('luz embaixo do andar 2 com aquário em cima: aviso de proteção contra água e fio na lista de compras', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteiro', x: 60, z: 60, L: 150, W: 40, H: 35, pes: 3, ...andares }),
      peca('a1', 'aquario', { name: 'Aquário', vol: 20, L: 40, W: 25, H: 25, apoio: 'c1', apoioN: 2, x: 80, z: 65 }),
      peca('l1', 'luz', { name: 'Luz do andar', W: 30, fix: 'andar', sobre: 'c1', nivel: 2 }),
    ));
    await expect.poll(async () => (await pecaDe(page, 'l1')).y).toBe(106.5);
    expect(await avisos(page)).toContain('Luz do andar fica embaixo de um andar com água ou terra: use fio e luminária protegidos contra água.');

    await page.locator('[data-st=mat]').click();
    await expect(page.getByTestId('compras')).toContainText('Fio extensor');
  });

  test('a aba Material mostra o plano de corte e a compra da madeira das estacas por seção', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('c1', 'caixa', { name: 'Canteiro', x: 60, z: 60, L: 150, W: 40, H: 35, pes: 3, ...andares, meio: true, furo: true }),
    ));
    await page.locator('[data-st=mat]').click();
    const planos = page.getByTestId('planos');
    await expect(planos).toContainText('Madeira 7 × 7 cm, barras de 300 cm');
    await expect(planos).toContainText('Madeira 3,5 × 7 cm, barras de 300 cm');
    await expect(planos).toContainText('Madeira 2 × 2 cm, barras de 300 cm');
    await expect(page.getByTestId('compras')).toContainText('Madeira 7 × 7 cm');
    await expect(page.getByTestId('kpis')).toContainText('de outras seções');
  });
});
