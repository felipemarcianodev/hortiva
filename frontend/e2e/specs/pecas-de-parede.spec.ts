import { test, expect } from '../apoio/base';
import { abrirComProjeto, arrastar, pecaDe, peca, pontoDaPeca, projeto, esperarQuadros } from '../apoio/cena';

/**
 * Peças de parede deslizam pela parede: o ponteiro leva a peça para os lados e para cima ou para baixo, com encaixe de 5 cm,
 * sem sair da parede e sem trocar de parede. A vista é "De frente" para a parede do fundo aparecer de frente.
 */
test.describe('peças de parede deslizando', () => {
  test('a janela desliza ao longo da parede do fundo e respeita os limites', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('j1', 'janela', { parede: 'fundo', pos: 20, y: 90, L: 100, H: 80 })), 'De frente');
    const inicio = await pontoDaPeca(page, 'j1', 'centro');

    await arrastar(page, inicio, { x: inicio.x + 300, y: inicio.y - 40 });

    await expect.poll(async () => (await pecaDe(page, 'j1')).pos).toBeGreaterThan(60);
    const j = await pecaDe(page, 'j1');
    expect(j.parede).toBe('fundo');
    expect(j.pos % 5).toBe(0);
    expect(j.y! % 5).toBe(0);
    expect(j.pos).toBeLessThanOrEqual(300 - 100);
    expect(j.y!).toBeGreaterThan(90);
    expect(j.y!).toBeLessThanOrEqual(260 - 80);
  });

  test('a janela puxada para fora do canto fica presa no começo da parede', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('j1', 'janela', { parede: 'fundo', pos: 60, y: 90, L: 100, H: 80 })), 'De frente');
    const inicio = await pontoDaPeca(page, 'j1', 'centro');

    await arrastar(page, inicio, { x: inicio.x - 400, y: inicio.y });

    await expect.poll(async () => (await pecaDe(page, 'j1')).pos).toBe(0);
  });

  test('o jardim vertical desliza pela parede e continua nela', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('v1', 'jardim', { tipo: 'ripas', parede: 'fundo', pos: 10, y: 60, L: 60, H: 100, n: 3, col: 2 })), 'De frente');
    const inicio = await pontoDaPeca(page, 'v1', 'centro');

    await arrastar(page, inicio, { x: inicio.x + 260, y: inicio.y });

    await expect.poll(async () => (await pecaDe(page, 'v1')).pos).toBeGreaterThan(50);
    const v = await pecaDe(page, 'v1');
    expect(v.parede).toBe('fundo');
    expect(v.pos % 5).toBe(0);
    expect(v.pos).toBeLessThanOrEqual(300 - 60);
  });

  test('a placa de isopor da parede desliza sem virar peça de piso', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('i1', 'isopor', { parede: 'fundo', L: 100, H: 100, pos: 0, y: 60, e: 2 })), 'De frente');
    const inicio = await pontoDaPeca(page, 'i1', 'centro');

    await arrastar(page, inicio, { x: inicio.x + 240, y: inicio.y - 30 });

    await expect.poll(async () => (await pecaDe(page, 'i1')).pos).toBeGreaterThan(40);
    const i = await pecaDe(page, 'i1');
    expect(i.parede).toBe('fundo');
    expect(i.pos % 5).toBe(0);
    expect(i.pos).toBeLessThanOrEqual(200);
    await esperarQuadros(page, 2);
  });
});
