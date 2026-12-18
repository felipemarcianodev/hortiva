import { test, expect } from '../apoio/base';
import {
  abrirComProjeto, arrastar, pecaDe, peca, pontoDaPeca, pontoDoNivel, pontoNoComodo, projeto, avisos, esperarQuadros,
} from '../apoio/cena';

test.describe('arrastar peças no piso', () => {
  test('arrasta um canteiro pelo piso com encaixe de 5 cm e sem sair do cômodo', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { x: 20, z: 20, L: 60, W: 40 })), 'De cima');
    const antes = await pecaDe(page, 'c1');

    await arrastar(page, await pontoDaPeca(page, 'c1'), await pontoNoComodo(page, [200, 0, 140]));

    await expect.poll(async () => (await pecaDe(page, 'c1')).x).not.toBe(antes.x);
    const depois = await pecaDe(page, 'c1');
    expect(depois.x! % 5).toBe(0);
    expect(depois.z! % 5).toBe(0);
    // O centro da peça fica perto do ponto em que o ponteiro foi solto.
    expect(Math.abs(depois.x! + 30 - 200)).toBeLessThanOrEqual(40);
    expect(Math.abs(depois.z! + 20 - 140)).toBeLessThanOrEqual(40);
    expect(depois.apoio ?? '').toBe('');
    expect(depois.y).toBe(0);
  });

  test('não deixa o canteiro passar da parede: encosta no limite do cômodo', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { x: 20, z: 20, L: 60, W: 40 })), 'De cima');

    await arrastar(page, await pontoDaPeca(page, 'c1'), await pontoNoComodo(page, [299, 0, 199]));

    await expect.poll(async () => (await pecaDe(page, 'c1')).x).toBeGreaterThanOrEqual(220);
    const depois = await pecaDe(page, 'c1');
    expect(depois.x! + 60).toBeLessThanOrEqual(300);
    expect(depois.z! + 40).toBeLessThanOrEqual(200);
    expect(await avisos(page)).toEqual([]);
  });
});

/** Cada andar é um teste próprio, com a peça saindo do piso: de um andar baixo a peça fica escondida atrás da estrutura. */
test.describe('empilhar nos andares da bancada', () => {
  // bancada com 2 prateleiras: andares 0 e 1 (prateleiras) e 2 (tampo)
  for (const andar of [0, 1, 2]) {
    test(`solta o canteiro no andar ${andar} da bancada e guarda o apoio e a altura`, async ({ page }) => {
      await abrirComProjeto(page, projeto(
        peca('b1', 'bancada', { x: 150, z: 40, L: 120, W: 60, H: 90, nprat: 2 }),
        peca('c1', 'caixa', { x: 10, z: 130, L: 40, W: 30, H: 12, pes: 0 }),
      ));

      await arrastar(page, await pontoDaPeca(page, 'c1'), await pontoDoNivel(page, 'b1', andar));

      await expect.poll(async () => (await pecaDe(page, 'c1')).apoio).toBe('b1');
      const c = await pecaDe(page, 'c1');
      expect(c.apoioN).toBe(andar);
      expect(c.y).toBeGreaterThan(0);
      // O tampo (andar 2) fica na altura da bancada; as prateleiras, abaixo dele.
      if (andar === 2) expect(c.y).toBeCloseTo(90, 0);
      else expect(c.y).toBeLessThan(90);
    });
  }
});

test.describe('empilhar nos andares da estante', () => {
  for (const andar of [0, 1, 2]) {
    test(`solta o canteiro no andar ${andar + 1} da estante e guarda o apoio e a altura`, async ({ page }) => {
      await abrirComProjeto(page, projeto(
        peca('e1', 'estante', { x: 150, z: 40, L: 80, W: 35, H: 180, andares: 3 }),
        peca('c1', 'caixa', { x: 10, z: 130, L: 40, W: 30, H: 12, pes: 0 }),
      ));

      await arrastar(page, await pontoDaPeca(page, 'c1'), await pontoDoNivel(page, 'e1', andar));

      await expect.poll(async () => (await pecaDe(page, 'c1')).apoio).toBe('e1');
      const c = await pecaDe(page, 'c1');
      expect(c.apoioN).toBe(andar);
      // Cada andar fica mais alto que o anterior. O último andar fica na altura da estante (H = 180), por isso o limite é inclusivo.
      expect(c.y).toBeGreaterThan(andar * 40);
      expect(c.y).toBeLessThanOrEqual(180);
    });
  }

  test('a peça apoiada sai do andar quando é arrastada de volta para o piso', async ({ page }) => {
    await abrirComProjeto(page, projeto(
      peca('b1', 'bancada', { x: 150, z: 40, L: 120, W: 60, H: 90, nprat: 0 }),
      peca('c1', 'caixa', { x: 180, z: 50, L: 40, W: 30, H: 12, pes: 0, apoio: 'b1', apoioN: 0, y: 90 }),
    ), 'De cima');
    expect((await pecaDe(page, 'c1')).apoio).toBe('b1');
    await esperarQuadros(page, 10);

    await arrastar(page, await pontoDaPeca(page, 'c1'), await pontoNoComodo(page, [40, 0, 150]));

    await expect.poll(async () => (await pecaDe(page, 'c1')).apoio ?? '').toBe('');
    expect((await pecaDe(page, 'c1')).y).toBe(0);
  });
});
