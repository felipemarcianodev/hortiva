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
    // Uma placa pequena no canto alto da parede deixa o ponto do clique (40, 50) livre: se a parede toda
    // estivesse coberta, o botão direito acertaria uma placa e abriria o menu da peça, não o da parede.
    await abrirComProjeto(page, projeto(
      janela(),
      peca('i1', 'isopor', { name: 'Placa solta', parede: 'fundo', L: 40, H: 40, pos: 250, y: 200, e: 2 }),
    ), 'De frente');
    expect(placasDoFundo((await estado(page))!)).toHaveLength(1);

    await abrirMenuComMouse(page, await pontoNoComodo(page, [40, 50, 0]));
    await escolherNoMenu(page, 'new:isofull');
    await expect(menu(page)).toContainText('Já tem 1 placa');
    await expect(itemDoMenu(page, 'new:isofull!')).toBeVisible();
    // Cancelar não muda nada.
    await escolherNoMenu(page, 'close');
    expect(placasDoFundo((await estado(page))!)).toHaveLength(1);

    await abrirMenuComMouse(page, await pontoNoComodo(page, [40, 50, 0]));
    await escolherNoMenu(page, 'new:isofull');
    await escolherNoMenu(page, 'new:isofull!');
    await expect(menu(page)).toBeHidden();
    // A placa solta foi apagada e a parede foi coberta de novo, menos a janela.
    await expect.poll(async () => placasDoFundo((await estado(page))!).length).toBeGreaterThan(5);
    const depois = placasDoFundo((await estado(page))!);
    expect(depois.some(o => o.id === 'i1')).toBe(false);
    expect(depois.some(cobreAJanela)).toBe(false);
    expect(area(depois)).toBeCloseTo(PAREDE.largura * PAREDE.altura - 120 * 100, 0);
  });

  test('recorta em volta das peças uma placa que já cobria a janela', async ({ page }) => {
    // A placa cobre a janela (x 100 a 220, y 100 a 200) mas deixa livre o ponto do clique (x 40): uma placa
    // que cobrisse a parede toda faria o botão direito abrir o menu da peça, e não o da parede.
    await abrirComProjeto(page, projeto(
      janela(),
      peca('i1', 'isopor', { name: 'Placa grande', parede: 'fundo', L: 160, H: 120, pos: 90, y: 90, e: 2 }),
    ), 'De frente');
    expect(placasDoFundo((await estado(page))!).some(cobreAJanela)).toBe(true);

    await abrirMenuComMouse(page, await pontoNoComodo(page, [40, 50, 0]));
    await expect(itemDoMenu(page, 'new:isocutall')).toBeVisible();
    await escolherNoMenu(page, 'new:isocutall');

    await expect.poll(async () => placasDoFundo((await estado(page))!).some(cobreAJanela)).toBe(false);
    const placas = placasDoFundo((await estado(page))!);
    expect(placas.length).toBeGreaterThan(1);
    // Sobra a placa menos a janela, que cabe inteira dentro dela.
    expect(area(placas)).toBeCloseTo(160 * 120 - 120 * 100, 0);
  });
});
