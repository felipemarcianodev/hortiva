import { describe, expect, it } from 'vitest';
import { box, calcular, route, sifaoDe } from '../../../../dominio';
import { peca, projetoCom } from '../../../../dominio/auxiliar';
import { alcaTocada, iniciarArrasteCano, iniciarArrastePeca, gradeDasTeclas, alternarGiro, iniciarGiro, moverCano, moverGiro, moverPeca, naGrade, patchDoArraste, snap5, type Raio } from './arraste';

/** Raio falso: o ponteiro "acerta" um ponto fixo do plano horizontal e uma lista de peças. */
function raioFalso(opc: { x?: number; y?: number; z?: number; acertos?: Array<{ id: string; ponto: [number, number, number] }>; clienteY?: number }): Raio {
  return {
    clienteY: opc.clienteY ?? 0,
    plano: (eixo, valor) => {
      if (eixo === 'y') return [opc.x ?? 0, valor, opc.z ?? 0];
      if (eixo === 'z') return [opc.x ?? 0, opc.y ?? 0, valor];
      return [valor, opc.y ?? 0, opc.z ?? 0];
    },
    acertos: () => (opc.acertos ?? []).map(a => ({ id: a.id, fantasma: false, ponto: a.ponto })),
    faceDe: () => ({ ponto: [10, 20, 30], normal: [0, 0.2, 1] }),
    vertical: p => (opc.y === undefined ? [p[0], p[1], p[2]] : [p[0], opc.y, p[2]]),
    telaY: p => 500 - p[1],
  };
}

describe('arraste', () => {
  it('grade do arraste: Alt = 1 cm, Shift = 10 cm, senão 5 cm', () => {
    expect(gradeDasTeclas({ altKey: true, shiftKey: true })).toBe(1);
    expect(gradeDasTeclas({ altKey: false, shiftKey: true })).toBe(10);
    expect(gradeDasTeclas({ altKey: false, shiftKey: false })).toBe(5);
    expect(naGrade(13, 1)).toBe(13);
    expect(naGrade(13, 10)).toBe(10);
    expect(naGrade(13)).toBe(15);
  });

  it('snap5 arredonda para múltiplos de 5', () => {
    expect(snap5(12)).toBe(10);
    expect(snap5(13)).toBe(15);
  });

  it('move uma caixa no piso com encaixe de 5 cm e sem sair do cômodo', () => {
    const proj = calcular(projetoCom(peca('o1', 'caixa', { x: 0, z: 0 }))).projeto;
    const o = proj.objs[0];
    const st = iniciarArrastePeca(proj, o, [75, 0, 20]);
    const r = moverPeca(proj, o, st, raioFalso({ x: 1000, z: 123 }));
    expect(r.moveu).toBe(true);
    // 150 de comprimento em um cômodo de 300 -> x máximo 150; z: 123 - 20 de dx... encaixado de 5 em 5
    expect(o.x).toBe(150);
    expect(o.z % 5).toBe(0);
    expect(o.apoio).toBe('');
    expect(r.viz?.id).toBe('o1');
    expect(r.viz?.lift).toBe(20);
  });

  it('o caixote gruda na borda do vizinho e o tanque cai em cima de dois paletes', () => {
    const p1 = calcular(projetoCom(peca('a', 'caixote', { x: 52, z: 41, L: 50, W: 30, H: 30 }), peca('b', 'caixote', { x: 200, z: 0, L: 50, W: 30, H: 30 }))).projeto;
    const b = p1.objs[1];
    moverPeca(p1, b, iniciarArrastePeca(p1, b, [200, 0, 0]), raioFalso({ x: 130, z: 55 }));
    expect([b.x, b.z]).toEqual([102, 41]);
    const p2 = calcular(projetoCom(peca('a', 'palete', { x: 50, z: 50, L: 70, W: 70, H: 7 }), peca('b', 'palete', { x: 120, z: 50, L: 70, W: 70, H: 7 }), peca('t', 'tanque', { x: 0, z: 0, L: 150, W: 70, H: 33 }))).projeto;
    const t = p2.objs[2];
    moverPeca(p2, t, iniciarArrastePeca(p2, t, [0, 0, 0]), raioFalso({ acertos: [{ id: 'a', ponto: [80, 7, 80] }], clienteY: 493 }));
    expect([t.apoio, t.x, t.y]).toEqual(['a', 45, 7]);
  });

  it('empilha a peça no nível do tampo da bancada, com apoio e apoioN', () => {
    const proj = calcular(projetoCom(
      peca('b1', 'bancada', { x: 50, z: 50, L: 120, W: 60 }),
      peca('c1', 'caixa', { x: 0, z: 0, L: 60, W: 40 }),
    )).projeto;
    const o = proj.objs[1];
    const st = iniciarArrastePeca(proj, o, [10, 0, 10]);
    const r = moverPeca(proj, o, st, raioFalso({ acertos: [{ id: 'b1', ponto: [100, 90, 80] }], clienteY: 500 - 90 }));
    expect(r.moveu).toBe(true);
    expect(o.apoio).toBe('b1');
    expect(o.apoioN).toBe(1);
    expect(o.y).toBe(90);
    expect(r.viz?.target).toBe('b1');
    expect(patchDoArraste(o, st)).toMatchObject({ apoio: 'b1', apoioN: 1, y: 90 });
  });

  it('janela desliza no plano da parede e gera patch com pos e y', () => {
    const proj = calcular(projetoCom(peca('j1', 'janela', { parede: 'fundo', pos: 10, y: 20 }))).projeto;
    const o = proj.objs[0];
    const st = iniciarArrastePeca(proj, o, [60, 50, 3]);
    const r = moverPeca(proj, o, st, raioFalso({ x: 100, y: 80 }));
    expect(r.moveu).toBe(true);
    const patch = patchDoArraste(o, st);
    expect(Object.keys(patch).sort()).toEqual(['pos', 'y']);
    expect(patch['pos'] as number % 5).toBe(0);
    expect(patch['y'] as number).toBeLessThanOrEqual(proj.cfg.rh - 100);
  });

  it('bolinha da curva do cano grava wx e wz limitados ao cômodo', () => {
    const proj = calcular(projetoCom(
      peca('t1', 'tambor', { x: 10, z: 10 }),
      peca('t2', 'tambor', { x: 200, z: 10 }),
      peca('p1', 'cano', { de: 't1', para: 't2' }),
    )).projeto;
    const o = proj.objs[2];
    const st = iniciarArrasteCano(proj, o, 'w', [0, 0, 0], raioFalso({ x: 0, z: 0 }))!;
    expect(st).not.toBeNull();
    expect(moverCano(proj, o, st, raioFalso({ x: 5000, z: -40 }))).toBe(true);
    expect(patchDoArraste(o, st)).toEqual({ wx: proj.cfg.rw, wz: 0 });
  });

  it('chegada com cano com furos anda no plano por cima do canteiro: vai para o meio e para a frente, sem sair da peça', () => {
    const proj = calcular(projetoCom(
      peca('t1', 'tambor', { x: 10, z: 10 }),
      peca('c1', 'caixa', { x: 100, z: 50, L: 100, W: 40, H: 30 }),
      peca('p1', 'cano', { de: 't1', para: 'c1' }),
      peca('f1', 'chuveiro', { forma: 'furado', cano: 'p1' }),
    )).projeto;
    const o = proj.objs[2];
    const st = iniciarArrasteCano(proj, o, 'b', [0, 0, 0], raioFalso({ x: 150, z: 70 }))!;
    // a face acertada pelo raio (falso: [10, 20, 30]) não conta; vale o ponto no plano
    expect(moverCano(proj, o, st, raioFalso({ x: 150, z: 85 }))).toBe(true);
    expect((o['bp'] as number[])[2]).toBe(15);
    expect((o['bp'] as number[]).slice(3)).toEqual([0, 1, 0]);
    // longe na frente: para dentro da borda; no comprimento, o cano de 90 cm só anda 5 cm para cada lado
    moverCano(proj, o, st, raioFalso({ x: 400, z: 500 }));
    const bp = o['bp'] as number[];
    expect(bp[0]).toBe(5);
    expect(bp[2]).toBeLessThan(20);
    expect(bp[2]).toBeGreaterThan(15);
    expect(patchDoArraste(o, st)).toEqual({ bp });
    expect(moverCano(proj, o, st, { ...raioFalso({}), plano: () => null })).toBe(false);
  });

  it('chegada com chuveiro de crivo anda livre dentro da borda', () => {
    const proj = calcular(projetoCom(
      peca('t1', 'tambor', { x: 10, z: 10 }),
      peca('c1', 'caixa', { x: 100, z: 50, L: 100, W: 40, H: 30 }),
      peca('p1', 'cano', { de: 't1', para: 'c1' }),
      peca('f1', 'chuveiro', { forma: 'crivo', diam: 10, cano: 'p1' }),
    )).projeto;
    const o = proj.objs[2];
    const st = iniciarArrasteCano(proj, o, 'b', [0, 0, 0], raioFalso({ x: 150, z: 70 }))!;
    moverCano(proj, o, st, raioFalso({ x: -500, z: -500 }));
    const bp = o['bp'] as number[];
    expect([bp[0], bp[2]]).toEqual([-45, -15]);
  });

  it('corpo do cano: o trecho no comprimento desliza só na profundidade; o da profundidade, só para o lado', () => {
    const proj = calcular(projetoCom(
      peca('t1', 'tambor', { x: 10, z: 10 }),
      peca('t2', 'tambor', { x: 200, z: 150 }),
      peca('p1', 'cano', { de: 't1', para: 't2', wx: 100, wz: 80 }),
    )).projeto;
    const o = proj.objs[2], o2 = structuredClone(o);
    const rt = route(proj, o)!;
    const ry = rt.ry;
    // trecho de (100, ry, 80) até a chegada, no eixo x
    const st = iniciarArrasteCano(proj, o, 'w', [150, ry, 80], raioFalso({ x: 150, z: 80 }))!;
    expect(st.trecho).toBe('wz');
    moverCano(proj, o, st, raioFalso({ x: 300, z: 120 }));
    expect([o['wx'], o['wz']]).toEqual([100, 120]);
    expect(patchDoArraste(o, st)).toEqual({ wz: 120 });
    // trecho na profundidade, em x = 100
    const st2 = iniciarArrasteCano(proj, o2, 'w', [100, ry, 50], raioFalso({ x: 100, z: 50 }))!;
    expect(st2.trecho).toBe('wx');
    moverCano(proj, o2, st2, raioFalso({ x: 130, z: 200 }));
    expect([o2['wx'], o2['wz']]).toEqual([130, 80]);
    expect(patchDoArraste(o2, st2)).toEqual({ wx: 130 });
    // pela bolinha (com centro), anda livre
    expect(iniciarArrasteCano(proj, o, 'w', [0, 0, 0], null, [100, ry, 80])!.trecho).toBeUndefined();
  });

  it('bolinha da curva desenhada afastada guarda a distância até o ponto real', () => {
    const proj = calcular(projetoCom(
      peca('t1', 'tambor', { x: 10, z: 10 }),
      peca('t2', 'tambor', { x: 200, z: 10 }),
      peca('p1', 'cano', { de: 't1', para: 't2' }),
    )).projeto;
    const o = proj.objs[2];
    const sem = iniciarArrasteCano(proj, o, 'w', [0, 0, 0], raioFalso({ x: 0, z: 0 }))!;
    const centro: [number, number, number] = [sem.dx + 7, 0, sem.dz - 3];
    const st = iniciarArrasteCano(proj, o, 'w', [0, 0, 0], raioFalso({ x: 0, z: 0 }), centro)!;
    expect(st.dx).toBeCloseTo(-7, 6);
    expect(st.dz).toBeCloseTo(3, 6);
  });

  it('seta de altura da curva grava ry: segue o ponteiro na vertical, na grade e dentro do cômodo', () => {
    const proj = calcular(projetoCom(
      peca('t1', 'tambor', { x: 10, z: 10 }),
      peca('t2', 'tambor', { x: 200, z: 10 }),
      peca('p1', 'cano', { de: 't1', para: 't2' }),
    )).projeto;
    const o = proj.objs[2];
    // tocou 4 cm abaixo do ponto da curva: a diferença se mantém
    const st = iniciarArrasteCano(proj, o, 'y', [0, 0, 0], raioFalso({ y: 100 }))!;
    expect(st.cano).toBe('y');
    const ry0 = st.hy!;
    expect(st.dy).toBeCloseTo(ry0 - 100, 6);
    st.grade = 1;
    expect(moverCano(proj, o, st, raioFalso({ y: 150 }))).toBe(true);
    expect(patchDoArraste(o, st)).toEqual({ ry: Math.round(ry0 + 50) });
    st.grade = 5;
    moverCano(proj, o, st, raioFalso({ y: 9000 }));
    expect(o['ry']).toBe(proj.cfg.rh);
    moverCano(proj, o, st, raioFalso({ y: -9000 }));
    expect(o['ry']).toBe(0);
    // sem plano (raio paralelo) não mexe; sem rota não começa nem move
    expect(moverCano(proj, o, st, { ...raioFalso({}), vertical: () => null })).toBe(false);
    const solto = { ...o, para: '' } as typeof o;
    expect(iniciarArrasteCano(proj, solto, 'y', [0, 0, 0], null)).toBeNull();
    expect(moverCano(proj, solto, st, raioFalso({ y: 10 }))).toBe(false);
    // sem raio, usa o ponto tocado
    const st2 = iniciarArrasteCano(proj, o, 'y', [0, 30, 0], null)!;
    expect(st2.dy).toBeCloseTo(st2.hy! - 30, 6);
  });

  it('o anel de giro só pega onde está à vista: atrás da peça, o toque é na peça; a alça do cano pega sempre', () => {
    const o = (h?: string, visible = true) => ({ object: { userData: h ? { h } : {}, visible } }), peca = o(), anel = o('g'), alca = o('w');
    expect(alcaTocada([peca, anel])).toBeUndefined();
    expect(alcaTocada([anel, peca])).toBe(anel);
    expect(alcaTocada([peca, alca])).toBe(alca);
    expect(alcaTocada([o('w', false), peca])).toBeUndefined();
  });
  it('anel de giro: um quarto de volta em torno da peça alterna 0° e 90°; meia volta volta a 0°', () => {
    const proj = calcular(projetoCom(peca('b1', 'bancada', { x: 100, z: 100, L: 100, W: 50 }))).projeto;
    const o = proj.objs[0];
    // tocou à direita do centro (ângulo 0)
    const st = iniciarGiro(proj, o, [300, 0, 125]);
    expect(st.giro).toMatchObject({ cx: 150, cz: 125, rot0: 0 });
    const em = (x: number, z: number) => moverGiro(proj, o, st, raioFalso({ x, z }));
    expect(em(300, 140)).toBe(false); // pouco: continua 0°
    expect(em(150, 300)).toBe(true); // um quarto de volta
    expect(o['rot']).toBe(90);
    // gira em torno do centro: 50 × 100 com o mesmo centro (150, 125)
    expect([o['x'], o['z']]).toEqual([125, 75]);
    expect(em(0, 125)).toBe(true); // meia volta: 0°
    expect([o['x'], o['z']]).toEqual([100, 100]);
    expect(o['rot']).toBe(0);
    expect(em(150, -100)).toBe(true); // -90°: 90°
    expect(o['rot']).toBe(90);
    expect(patchDoArraste(o, st)).toEqual({ rot: 90, x: 125, z: 75 });
    expect(moverGiro(proj, o, { ...st, giro: undefined }, raioFalso({}))).toBe(false);
    expect(moverGiro(proj, o, st, { ...raioFalso({}), plano: () => null })).toBe(false);
    // toque sem arrastar: 90° a mais, em torno do centro
    expect(alternarGiro(proj, o, st)).toEqual({ rot: 0, x: 100, z: 100 });
    expect(alternarGiro(proj, o, { ...st, giro: undefined })).toEqual({ x: 100, z: 100, y: o['y'], apoio: o['apoio'] });
    // apoiada em outra peça: só a rotação
    const ap = { ...o, apoio: 'x1', rot: 0 } as typeof o;
    expect(moverGiro(proj, ap, st, raioFalso({ x: 150, z: 300 }))).toBe(true);
    expect(patchDoArraste(ap, st)).toEqual({ rot: 90 });
    expect(iniciarGiro(proj, { ...o, rot: 90 } as typeof o, [0, 0, 0]).giro!.rot0).toBe(90);
  });

  it('anel de giro do tambor: a frente segue o dedo pelos quatro lados', () => {
    const proj = calcular(projetoCom(peca('t', 'tambor', { x: 100, z: 100 }))).projeto, o = proj.objs[0], B = box(proj, o);
    const st = iniciarGiro(proj, o, [B.cx, 0, B.cz + 80]);
    const em = (dx: number, dz: number): unknown => { moverGiro(proj, o, st, raioFalso({ x: B.cx + dx, z: B.cz + dz })); return o['rot']; };
    expect([em(80, 0), em(0, -80), em(-80, 0), em(0, 80)]).toEqual([90, 180, 270, 0]);
    expect([1, 2, 3, 4].map(() => alternarGiro(proj, o, st)['rot'])).toEqual([90, 180, 270, 0]);
    expect([o['x'], o['z']]).toEqual([100, 100]);
  });

  it('o balde do sifão anda sozinho pelo chão; pelo tubo, quem anda é o sifão', () => {
    const p = calcular(projetoCom(peca('q', 'tanque', { L: 50, W: 50, H: 50, x: 100, z: 50 }), peca('a', 'sifao', { em: 'q' }))).projeto, o = p.objs[1], px = o['px'];
    const b = sifaoDe(p, o)!.balde, st = iniciarArrastePeca(p, o, [b.x + 5, 20, b.z]);
    expect(st.balde).toBe(true);
    expect(moverPeca(p, o, st, raioFalso({ x: 45, z: 60 })).moveu).toBe(true);
    expect(sifaoDe(p, o)!.balde).toEqual({ x: 40, z: 60 });
    expect(patchDoArraste(o, st)).toEqual({ lado: 'livre', baldex: -85, baldez: -15 });
    expect(o['px']).toBe(px);
    expect(moverPeca(p, o, st, { ...raioFalso({}), plano: () => null }).moveu).toBe(false);
    expect(iniciarArrastePeca(p, o, [125, 20, 75]).balde).toBeUndefined();
  });

  it('bolinha da chegada grava bp com o eixo dominante da normal', () => {
    const proj = calcular(projetoCom(
      peca('t1', 'tambor', { x: 10, z: 10 }),
      peca('t2', 'tambor', { x: 200, z: 10 }),
      peca('p1', 'cano', { de: 't1', para: 't2' }),
    )).projeto;
    const o = proj.objs[2];
    const st = iniciarArrasteCano(proj, o, 'b', [0, 0, 0], null)!;
    moverCano(proj, o, st, raioFalso({}));
    const bp = patchDoArraste(o, st)['bp'] as number[];
    expect(bp.slice(3)).toEqual([0, 0, 1]);
  });
});
