import { test, expect } from '../apoio/base';
import {
  abrirComProjeto, abrirMenuComMouse, arrastar, clicarNaCena, escolherNoMenu, estado, pecaDe, peca, pontoDaAlca, pontoDaPeca, projeto, esperarQuadros,
} from '../apoio/cena';

/** Dois tambores no piso e uma bomba no primeiro: o menor projeto em que um cano faz sentido. */
const doisTambores = () => projeto(
  peca('t1', 'tambor', { name: 'Tambor A', x: 20, z: 100, vol: 200, D: 58, A: 93 }),
  peca('t2', 'tambor', { name: 'Tambor B', x: 200, z: 100, vol: 200, D: 58, A: 93 }),
  peca('p1', 'bomba', { name: 'Bomba A', em: 't1', vz: 1000 }),
);

test.describe('canos', () => {
  test('liga um cano de um tambor a outro pelo menu da peça e pela escolha no 3D', async ({ page }) => {
    await abrirComProjeto(page, doisTambores());

    await abrirMenuComMouse(page, await pontoDaPeca(page, 't1'));
    await escolherNoMenu(page, 'm:pipe');

    // O app entra no modo de escolha e espera o toque no tambor de chegada.
    await expect(page.locator('.pickbar')).toBeVisible();
    await clicarNaCena(page, await pontoDaPeca(page, 't2'));

    await expect(page.locator('.pickbar')).toBeHidden();
    await expect.poll(async () => (await estado(page))!.objs.filter(o => o.type === 'cano').length).toBe(1);
    const cano = (await estado(page))!.objs.find(o => o.type === 'cano')!;
    expect(cano.de).toBe('t1');
    expect(cano.para).toBe('t2');
    await expect(page.getByTestId('lista-de-pecas')).toContainText('Tambor A → Tambor B');
  });

  test('ajusta o caminho: arrasta a curva, sobe a passagem e volta ao traçado automático', async ({ page }) => {
    const p = doisTambores();
    p.objs.push(peca('k1', 'cano', { name: 'Cano A para B', de: 't1', para: 't2', dm: 40 }));
    await abrirComProjeto(page, p, 'De cima');
    await page.getByTestId('lista-de-pecas').locator('[data-id="k1"]').click();
    await esperarQuadros(page, 4);
    expect((await pecaDe(page, 'k1')).wx).toBeUndefined();

    // A bolinha amarela é a curva do caminho: arrastar grava a posição dela.
    const curva = await pontoDaAlca(page, 'k1', 'w');
    await arrastar(page, curva, { x: curva.x + 30, y: curva.y + 50 });

    await expect.poll(async () => (await pecaDe(page, 'k1')).wz).toBeDefined();
    const k = await pecaDe(page, 'k1');
    expect(k.wx % 5).toBe(0);
    expect(k.wz % 5).toBe(0);

    // A altura da passagem sobe 10 cm pelo menu do cano.
    await abrirMenuComMouse(page, await pontoDaAlca(page, 'k1', 'w'));
    await escolherNoMenu(page, 'ry:10');
    await expect.poll(async () => typeof (await pecaDe(page, 'k1')).ry).toBe('number');

    // E "Voltar ao traçado automático" apaga os ajustes feitos à mão.
    await abrirMenuComMouse(page, await pontoDaAlca(page, 'k1', 'w'));
    await escolherNoMenu(page, 'rauto');
    await expect.poll(async () => (await pecaDe(page, 'k1')).wx).toBeUndefined();
    expect((await pecaDe(page, 'k1')).ry).toBeUndefined();
  });

  test('arrasta a chegada do cano para outro ponto do tambor e grava o ponto de encaixe', async ({ page }) => {
    const p = doisTambores();
    p.objs.push(peca('k1', 'cano', { name: 'Cano A para B', de: 't1', para: 't2', dm: 40 }));
    await abrirComProjeto(page, p, 'De cima');
    await page.getByTestId('lista-de-pecas').locator('[data-id="k1"]').click();
    await esperarQuadros(page, 4);

    // Vista de cima, a curva (w) fica a poucos pixels da chegada (b) e é mais alta, então o raio no centro de b acerta w primeiro
    // (no protótipo também: vale a primeira bolinha acertada). Pega b pelo lado oposto à curva, ainda dentro da bolinha.
    const b = await pontoDaAlca(page, 'k1', 'b');
    const w = await pontoDaAlca(page, 'k1', 'w');
    const dist = Math.hypot(b.x - w.x, b.y - w.y) || 1;
    const chegada = { x: b.x + (b.x - w.x) / dist * 4, y: b.y + (b.y - w.y) / dist * 4 };
    const alvo = await pontoDaPeca(page, 't2');
    await arrastar(page, chegada, { x: alvo.x + 18, y: alvo.y + 12 });

    await expect.poll(async () => (await pecaDe(page, 'k1')).bp).toBeDefined();
    expect(Array.isArray((await pecaDe(page, 'k1')).bp)).toBe(true);
  });
});
