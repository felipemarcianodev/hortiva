import { test, expect } from '../apoio/base';
import {
  abrirComProjeto, abrirMenuComMouse, escolherNoMenu, estado, itemDoMenu, menu, peca, pontoNoComodo, projeto, type PecaJson, type ProjetoJson,
} from '../apoio/cena';

const PAREDE = { largura: 300, altura: 260 };
const janela = () => peca('j1', 'janela', { parede: 'fundo', pos: 100, y: 100, L: 120, H: 100 });

const placasDoFundo = (p: ProjetoJson): PecaJson[] => p.objs.filter(o => o.type === 'isopor' && o.parede === 'fundo');
const area = (placas: PecaJson[]): number => placas.reduce((s, o) => s + o.L * o.H, 0);
/** Nenhuma placa pode cobrir nem um pedaço da janela (retângulos que só se encostam não contam). */
const cobreAJanela = (o: PecaJson): boolean =>
  o.pos < 220 && o.pos + o.L > 100 && (o.y ?? 0) < 200 && (o.y ?? 0) + o.H > 100;

test.describe('isopor na parede inteira', () => {
  test('cobre a parede toda e deixa um recorte em volta da janela', async ({ page }) => {
    await abrirComProjeto(page, projeto(janela()), 'De frente');

    await abrirMenuComMouse(page, await pontoNoComodo(page, [40, 50, 0]));
    await escolherNoMenu(page, 'new:isofull');

    await expect.poll(async () => placasDoFundo((await estado(page))!).length).toBeGreaterThan(5);
    const placas = placasDoFundo((await estado(page))!);
    expect(placas.some(cobreAJanela)).toBe(false);
    // A parede menos a janela: nem sobra buraco nem passa de um lado ao outro.
    expect(area(placas)).toBeCloseTo(PAREDE.largura * PAREDE.altura - 120 * 100, 0);
    // Cada placa fica dentro da parede.
    for (const o of placas) {
      expect(o.pos).toBeGreaterThanOrEqual(0);
      expect(o.pos + o.L).toBeLessThanOrEqual(PAREDE.largura + 0.01);
      expect((o.y ?? 0) + o.H).toBeLessThanOrEqual(PAREDE.altura + 0.01);
    }
  });

  test('pedir de novo pergunta antes de apagar as placas e, confirmado, cobre tudo outra vez', async ({ page }) => {
    await abrirComProjeto(page, projeto(janela()), 'De frente');
    await abrirMenuComMouse(page, await pontoNoComodo(page, [40, 50, 0]));
    await escolherNoMenu(page, 'new:isofull');
    await expect.poll(async () => placasDoFundo((await estado(page))!).length).toBeGreaterThan(5);
    const antes = placasDoFundo((await estado(page))!).length;

    await abrirMenuComMouse(page, await pontoNoComodo(page, [40, 50, 0]));
    await escolherNoMenu(page, 'new:isofull');
    await expect(menu(page)).toContainText('Já tem');
    await expect(itemDoMenu(page, 'new:isofull!')).toBeVisible();
    // Cancelar não muda nada.
    await escolherNoMenu(page, 'close');
    expect(placasDoFundo((await estado(page))!)).toHaveLength(antes);

    await abrirMenuComMouse(page, await pontoNoComodo(page, [40, 50, 0]));
    await escolherNoMenu(page, 'new:isofull');
    await escolherNoMenu(page, 'new:isofull!');
    await expect(menu(page)).toBeHidden();
    const depois = placasDoFundo((await estado(page))!);
    expect(depois).toHaveLength(antes);
    expect(area(depois)).toBeCloseTo(PAREDE.largura * PAREDE.altura - 120 * 100, 0);
  });

  test('recorta em volta das peças uma placa que já cobria a janela', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      janela(),
      peca('i1', 'isopor', { name: 'Placa grande', parede: 'fundo', L: 300, H: 260, pos: 0, y: 0, e: 2 }),
    ), 'De frente');
    expect(placasDoFundo((await estado(page))!).some(cobreAJanela)).toBe(true);

    await abrirMenuComMouse(page, await pontoNoComodo(page, [40, 50, 0]));
    await expect(itemDoMenu(page, 'new:isocutall')).toBeVisible();
    await escolherNoMenu(page, 'new:isocutall');

    await expect.poll(async () => placasDoFundo((await estado(page))!).some(cobreAJanela)).toBe(false);
    const placas = placasDoFundo((await estado(page))!);
    expect(placas.length).toBeGreaterThan(1);
    expect(area(placas)).toBeCloseTo(PAREDE.largura * PAREDE.altura - 120 * 100, 0);
  });
});
