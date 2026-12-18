import { describe, expect, it } from 'vitest';
import { calcular } from '../../../../dominio';
import { peca, projetoCom } from '../../../../dominio/auxiliar';
import { iniciarArrasteCano, iniciarArrastePeca, gradeDasTeclas, moverCano, moverPeca, naGrade, patchDoArraste, snap5, type Raio } from './arraste';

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
