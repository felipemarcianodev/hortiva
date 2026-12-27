import { test, expect } from '../apoio/base';
import { abrirComProjeto, arrastarComToque, clicarNaCena, peca, pecaDe, pontoDaPeca, projeto } from '../apoio/cena';

test.describe('zoom no celular', () => {
  test.use({ hasTouch: true });

  test('pinçar em cima da peça selecionada muda só a vista, sem tirar a peça do lugar', async ({ page, context }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { L: 100, W: 40, H: 35, x: 100, z: 80 })));
    await clicarNaCena(page, await pontoDaPeca(page, 'c1'));
    const p = await pontoDaPeca(page, 'c1'), antes = await pecaDe(page, 'c1');
    const cdp = await context.newCDPSession(page);
    const dedos = (type: 'touchStart' | 'touchMove', d: number, n = 2) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: p.x - d, y: p.y, id: 0 }, { x: p.x + d, y: p.y, id: 1 }].slice(0, n) });
    // Juntos: numa máquina lenta, a espera entre os dois dedos virava dedo segurado e abria o menu.
    await Promise.all([dedos('touchStart', 10, 1), dedos('touchStart', 10)]);
    for (let d = 15; d <= 80; d += 5) await dedos('touchMove', d);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const depois = await pecaDe(page, 'c1');
    expect([depois.x, depois.z]).toEqual([antes.x, antes.z]);
  });

  test('torcer dois dedos no fundo gira a vista, sem mexer na peça', async ({ page, context }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { L: 30, W: 30, H: 20, x: 20, z: 20 })));
    const p = await pontoDaPeca(page, 'c1'), antes = await pecaDe(page, 'c1');
    const cdp = await context.newCDPSession(page), meio = { x: p.x + 60, y: p.y - 100 };
    const dedos = (type: 'touchStart' | 'touchMove', graus: number) => {
      const c = 50 * Math.cos(graus * Math.PI / 180), s = 50 * Math.sin(graus * Math.PI / 180);
      return cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: meio.x - c, y: meio.y - s, id: 0 }, { x: meio.x + c, y: meio.y + s, id: 1 }] });
    };
    await dedos('touchStart', 0);
    for (let g = 5; g <= 60; g += 5) await dedos('touchMove', g);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => { const q = await pontoDaPeca(page, 'c1'); return Math.hypot(q.x - p.x, q.y - p.y); }).toBeGreaterThan(30);
    expect((await pecaDe(page, 'c1')).x).toBe(antes.x);
  });

  test('um dedo no fundo arrasta a tela', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { L: 30, W: 30, H: 20, x: 100, z: 80 })));
    const p = await pontoDaPeca(page, 'c1');
    await arrastarComToque(page, { x: p.x - 120, y: p.y - 120 }, { x: p.x - 60, y: p.y - 100 });
    await expect.poll(async () => (await pontoDaPeca(page, 'c1')).x).toBeGreaterThan(p.x + 30);
  });
});
