import { describe, expect, it } from 'vitest';
import { box, calcular, route } from '../../../../dominio';
import { peca, projetoCom } from '../../../../dominio/auxiliar';
import {
  agruparPartes, caixaParaVista, corDoCano, descreverCano, descreverMarcador, descreverPeca, descreverRotulo, esmaecer, posicaoDaAlcaDaCurva, TONES,
  textoDoRotulo, transformacaoDoGrupo,
} from './descricao';
import { descreverGuias, paredeDaPeca } from './guias';
import { calcularVista, superficieNoRaio } from './superficie';

const opc = { selId: null, soEmCotacao: false };

describe('descrição das malhas', () => {
  it('converte as partes de um canteiro em caixas com tons de madeira e terra', () => {
    const r = calcular(projetoCom(peca('o1', 'caixa', { horta: 'nada' })));
    const d = descreverPeca(r.projeto, r.projeto.objs[0], agruparPartes(r).get('o1')!, opc);
    expect(d.malhas.length).toBe(r.all.length);
    const tabua = d.malhas.find(m => TONES.includes(m.mat.cor as string));
    expect(tabua?.geo.t).toBe('caixa');
    expect(tabua?.bordas).toBeDefined();
    expect(d.malhas.some(m => m.mat.cor === '#5b3a22')).toBe(true);
    expect(d.malhas.every(m => m.id === 'o1')).toBe(true);
  });

  it('tambor com bomba dentro fica translúcido e sem escrita de profundidade', () => {
    const r = calcular(projetoCom(peca('t1', 'tambor'), peca('b1', 'bomba', { em: 't1' })));
    const t = r.projeto.objs[0];
    const d = descreverPeca(r.projeto, t, agruparPartes(r).get('t1')!, opc);
    expect(d.malhas[0].geo.t).toBe('cilindro');
    expect(d.malhas[0].mat).toMatchObject({ op: 0.5, semEscritaProf: true });
    const d2 = descreverPeca(r.projeto, t, agruparPartes(r).get('t1')!, { selId: 'b1', soEmCotacao: false });
    expect(d2.malhas[0].mat.op).toBe(0.28);
  });

  it('luz ganha cone fantasma e cabo; esmaecer troca por casca cinza sem toque', () => {
    const r = calcular(projetoCom(peca('l1', 'luz', { fix: 'teto', y: 100 })));
    const d = descreverPeca(r.projeto, r.projeto.objs[0], agruparPartes(r).get('l1')!, opc);
    expect(d.malhas.some(m => m.geo.t === 'cone' && m.fantasma)).toBe(true);
    const e = esmaecer(d);
    expect(e.malhas.every(m => m.fantasma && m.mat.op === 0.12)).toBe(true);
    expect(e.linhas).toEqual([]);
  });

  it('luz embaixo do andar 2 do canteiro: o cone vai até o tampo do andar 1 e não há cabo até o teto', () => {
    const r = calcular(projetoCom(peca('c1', 'caixa', { nband: 2, vao: 40, esa: 7, esb: 7, mea: 3.5, meb: 7 }),
      peca('l1', 'luz', { fix: 'andar', sobre: 'c1', nivel: 2 })));
    const l = r.projeto.objs[1], d = descreverPeca(r.projeto, l, agruparPartes(r).get('l1')!, opc);
    const cone = d.malhas.find(m => m.geo.t === 'cone')!;
    expect(cone.geo).toMatchObject({ h: 106.5 - 80 });
    const teto = calcular(projetoCom(peca('l1', 'luz', { fix: 'teto', y: 100 })));
    const dt = descreverPeca(teto.projeto, teto.projeto.objs[0], agruparPartes(teto).get('l1')!, opc);
    expect(d.malhas.length + d.linhas.length).toBeLessThan(dt.malhas.length + dt.linhas.length);
  });

  it('canteiro com furo e travamento: o furo vira cilindro escuro e as diagonais giram no plano do fundo', () => {
    const r = calcular(projetoCom(peca('c1', 'caixa', { nband: 2, vao: 40, esa: 7, esb: 7, mea: 3.5, meb: 7, furo: true, trava: true })));
    const d = descreverPeca(r.projeto, r.projeto.objs[0], agruparPartes(r).get('c1')!, opc);
    expect(d.malhas.filter(m => m.geo.t === 'cilindro' && m.mat.cor === '#1b1d1f')).toHaveLength(2);
    const giradas = d.malhas.filter(m => m.rot && m.rot[2] !== 0 && m.geo.t === 'caixa');
    expect(giradas).toHaveLength(2);
    expect(giradas[0].rot![2]).toBeCloseTo(-giradas[1].rot![2], 9);
  });

  it('cano selecionado usa a cor de seleção escolhida pelo usuário', () => {
    const r = calcular(projetoCom(peca('t1', 'tambor', { x: 10, z: 10 }), peca('c1', 'caixa', { x: 150, z: 10 }), peca('p1', 'cano', { de: 't1', para: 'c1' })));
    const p = r.projeto.objs[2];
    const d = descreverCano(r.projeto, p, route(r.projeto, p), { selId: 'p1', soEmCotacao: false, corSelecao: '#00c2ff' });
    expect(d.malhas.filter(m => !m.alca).every(m => m.mat.cor === '#00c2ff')).toBe(true);
    expect(corDoCano(p, false, false, '#00c2ff')).toBe('#b0734a');
    expect(corDoCano(p, true, true, '#00c2ff')).toBe('#9aa3a8');
  });

  it('vista "Peça": enquadra a peça, a rota do cano e a peça que segura o arco', () => {
    const r = calcular(projetoCom(peca('t1', 'tambor', { x: 10, z: 10 }), peca('c1', 'caixa', { x: 150, z: 10 }),
      peca('p1', 'cano', { de: 't1', para: 'c1' }), peca('a1', 'arco', { host: 'c1' })));
    const ctx = r.projeto, [, c1, p1, a1] = ctx.objs;
    expect(caixaParaVista(ctx, undefined)).toBeNull();
    expect(caixaParaVista(ctx, c1)).toEqual(box(ctx, c1));
    expect(caixaParaVista(ctx, a1)).toEqual(box(ctx, c1));
    const cx = caixaParaVista(ctx, p1)!, rt = route(ctx, p1)!;
    expect(cx.x0).toBe(Math.min(...rt.pts.map(q => q[0])));
    expect(cx.y1).toBe(Math.max(...rt.pts.map(q => q[1])));
    expect(caixaParaVista(ctx, { ...a1, host: 'x' } as never)).toBeNull();
    expect(caixaParaVista(ctx, { ...p1, para: '' } as never)).toBeNull();
  });

  it('vaso: redondo vira cilindro com terra redonda e planta; quadrado vira caixa; PET fica transparente', () => {
    const r = calcular(projetoCom(peca('v1', 'vaso', { mat: 'ceramica' }), peca('v2', 'vaso', { formato: 'quadrado', mat: 'cimento' }), peca('v3', 'vaso', { formato: 'pet' })));
    const grupos = agruparPartes(r);
    const red = descreverPeca(r.projeto, r.projeto.objs[0], grupos.get('v1')!, opc);
    expect(red.malhas.map(m => m.geo.t)).toEqual(['cilindro', 'esfera', 'cilindro']);
    expect(red.malhas[0].mat.cor).toBe('#c46a3c');
    const qua = descreverPeca(r.projeto, r.projeto.objs[1], grupos.get('v2')!, opc);
    expect(qua.malhas.map(m => m.geo.t)).toEqual(['caixa', 'esfera', 'caixa']);
    expect(qua.malhas[0].mat.cor).toBe('#9a9c98');
    const pet = descreverPeca(r.projeto, r.projeto.objs[2], grupos.get('v3')!, opc);
    expect(pet.malhas[0].mat).toMatchObject({ cor: '#a9dcec', op: 0.7 });
  });

  it('cano selecionado ganha três bolinhas arrastáveis, a seta de altura da curva e cor de destaque', () => {
    const r = calcular(projetoCom(peca('t1', 'tambor', { x: 10, z: 10 }), peca('t2', 'tambor', { x: 200, z: 10 }), peca('p1', 'cano', { de: 't1', para: 't2' })));
    const cano = r.projeto.objs[2];
    const rt = r.pipes[0].r;
    const d = descreverCano(r.projeto, cano, rt, { selId: 'p1', soEmCotacao: false });
    expect(d.malhas.filter(m => m.alca).map(m => m.alca)).toEqual(['a', 'w', 'b', 'y']);
    const w = d.malhas.find(m => m.alca === 'w')!, y = d.malhas.find(m => m.alca === 'y')!;
    expect(y.geo.t).toBe('cone');
    expect(y.pos[0]).toBe(w.pos[0]);
    expect(y.pos[1]).toBeGreaterThan(w.pos[1]);
    expect(d.malhas.filter(m => !m.alca).every(m => m.mat.cor === '#ff2bd6')).toBe(true);
    const sem = descreverCano(r.projeto, cano, rt, opc);
    expect(sem.malhas.some(m => m.alca)).toBe(false);
  });

  it('alça da curva longe da saída e da chegada fica no ponto da curva', () => {
    const ends = { a: [0, 50, 0], w: [100, 150, 0], b: [100, 50, 80] };
    expect(posicaoDaAlcaDaCurva(ends, 5, true)).toEqual([100, 150, 0]);
  });

  it('alça da curva em cima da chegada, vista de cima, é afastada para longe da saída', () => {
    const ends = { a: [0, 50, 0], w: [100, 150, 80], b: [100, 50, 82] };
    const p = posicaoDaAlcaDaCurva(ends, 5, true);
    expect(Math.hypot(p[0] - 100, p[2] - 82)).toBeCloseTo(12.5, 5);
    expect(p[1]).toBe(150);
    expect(posicaoDaAlcaDaCurva(ends, 5, false)).toEqual([100, 150, 80]);
  });

  it('alça da curva em cima da saída é afastada na direção da chegada', () => {
    const ends = { a: [0, 50, 0], w: [0, 150, 0], b: [0, 50, 0] };
    expect(posicaoDaAlcaDaCurva(ends, 4, true)).toEqual([10, 150, 0]);
    const p = posicaoDaAlcaDaCurva({ a: [0, 50, 0], w: [1, 150, 0], b: [60, 50, 0] }, 4, false);
    expect(p[0]).toBeCloseTo(-10, 6);
    expect(p[2]).toBeCloseTo(0, 6);
  });

  it('cano sem chegada selecionado mostra o aviso vermelho', () => {
    const r = calcular(projetoCom(peca('t1', 'tambor'), peca('p1', 'cano', { de: 't1', para: '' })));
    const d = descreverCano(r.projeto, r.projeto.objs[1], null, { selId: 'p1', soEmCotacao: false });
    expect(d.sprites[0].texto).toBe('cano sem chegada');
  });

  it('rótulo do tambor não repete a função quando o nome já a contém', () => {
    const r = calcular(projetoCom(peca('t1', 'tambor', { name: 'Decantador 1', func: 'decant' })));
    expect(textoDoRotulo(r.projeto.objs[0])).toBe('Decantador 1');
    const t2 = { ...r.projeto.objs[0], name: 'Tambor A', func: 'filtro' };
    expect(textoDoRotulo(t2)).toBe('Tambor A\nFiltro biológico');
    const rot = descreverRotulo(r.projeto, r.projeto.objs[0], opc, 20);
    expect(rot.pos[1]).toBeGreaterThan(20);
  });

  it('a etiqueta acompanha o giro da peça redonda ou quadrada e fica na frente das outras', () => {
    const em = (t: Parameters<typeof peca>[1], extra: object, rot: number): number[] => {
      const p = calcular(projetoCom(peca('o1', t, { x: 100, z: 100, ...extra, rot }))).projeto, B = box(p, p.objs[0]), r = descreverRotulo(p, p.objs[0], opc, 0);
      return [Math.sign(Math.round(r.pos[0] - B.cx)), Math.sign(Math.round(r.pos[2] - B.cz)), Math.round(r.rotY * 180 / Math.PI)].map(v => v + 0);
    };
    for (const t of ['tambor', 'caixad'] as const) {
      expect([0, 90, 180, 270].map(g => em(t, {}, g))).toEqual([[0, 1, 0], [1, 0, 90], [0, -1, 180], [-1, 0, -90]]);
    }
    expect(em('aquario', { L: 40, W: 40 }, 90)).toEqual([1, 0, 90]);
    expect(em('aquario', { L: 60, W: 30 }, 90)).toEqual([0, 1, 0]);
  });

  it('as marcas da tampa ficam em cima do corpo, com e sem rodízios', () => {
    for (const t of ['tambor', 'caixad'] as const) for (const rod of ['', 'gel50', 'tart']) {
      const r = calcular(projetoCom(peca('o1', t, { rod }))), o = r.projeto.objs[0];
      const m = descreverPeca(r.projeto, o, agruparPartes(r).get('o1')!, opc).malhas, topo = box(r.projeto, o).y1;
      const acima = m.filter(x => (x.pos?.[1] ?? 0) > topo);
      expect([t, rod, acima.length]).toEqual([t, rod, 2]);
      expect(acima.some(x => x.pos![2] > 0)).toBe(true);
    }
  });

  it('marcador de queda fica 0,6 cm acima do ponto de apoio', () => {
    const d = descreverMarcador({ id: 'a', lift: 20, landY: 90, target: 'b', w: 40, d: 30, cx: 5, cz: 6 });
    expect(d.malhas[0].pos).toEqual([5, 90.6, 6]);
    expect(d.linhas[0].pts).toEqual([[5, 90, 6], [5, 110, 6]]);
  });

  it('posição do grupo usa o centro da pegada e gira com a rotação', () => {
    const r = calcular(projetoCom(peca('o1', 'caixa', { x: 10, z: 20, rot: 90, L: 100, W: 40 })));
    const t = transformacaoDoGrupo(r.projeto, r.projeto.objs[0])!;
    expect(t.pos).toEqual([30, 0, 70]);
    expect(t.rotY).toBeCloseTo(Math.PI / 2);
    const arco = calcular(projetoCom(peca('a1', 'arco', { host: 'xx' })));
    expect(transformacaoDoGrupo(arco.projeto, arco.projeto.objs[0])).toBeNull();
  });
});

describe('guias, superfície e vista', () => {
  it('réguas do cômodo e cotas da peça selecionada no piso', () => {
    const r = calcular(projetoCom(peca('o1', 'caixa', { x: 20, z: 10 })));
    const g = descreverGuias(r.projeto, r.projeto.objs[0]);
    expect(g.sprites.some(s => s.texto === 'pé-direito 260 cm')).toBe(true);
    expect(g.sprites.some(s => s.texto === '20 cm da parede esquerda')).toBe(true);
    expect(g.sprites.some(s => s.texto.startsWith('altura '))).toBe(true);
    expect(descreverGuias(r.projeto, undefined).sprites.every(s => s.bg !== '#f0c419')).toBe(true);
  });

  it('janela é peça de parede; canteiro não', () => {
    const r = calcular(projetoCom(peca('j1', 'janela', { parede: 'esq' }), peca('o1', 'caixa')));
    expect(paredeDaPeca(r.projeto.objs[0])).toBe('esq');
    expect(paredeDaPeca(r.projeto.objs[1])).toBeNull();
  });

  it('surfAt acha o piso, a parede do fundo e ignora o que está fora do cômodo', () => {
    const cfg = { rw: 300, rd: 200, rh: 260 };
    expect(superficieNoRaio(cfg, [100, 100, 100], [0, -1, 0])).toEqual({ kind: 'piso', p: [100, 0, 100] });
    const fundo = superficieNoRaio(cfg, [100, 100, 100], [0, 0, -1]);
    expect(fundo).toMatchObject({ kind: 'parede', wall: 'fundo' });
    expect(superficieNoRaio(cfg, [100, 100, 100], [0, 1, 0.0001])).toBeNull();
    expect(superficieNoRaio(cfg, [100, 100, 100], [1, 0, 0])).toMatchObject({ wall: 'dir', p: [300, 100, 100] });
  });

  it('vista isométrica centra no cômodo; em tela larga fica mais baixa e mais perto', () => {
    const cfg = { rw: 300, rd: 200, rh: 260 };
    expect(calcularVista('iso', cfg, 1, null).alvo).toEqual([150, 60, 100]);
    const larga = calcularVista('iso', cfg, 2, null);
    expect(larga.alvo[1]).toBe(90);
    expect(larga.posicao[0]).toBeCloseTo(150 + 300 * 0.84 * 0.9);
    const sel = calcularVista('sel', cfg, 2, { x0: 0, z0: 0, w: 50, d: 50, cx: 25, cz: 25, y0: 0, y1: 100 });
    expect(sel.alvo).toEqual([25, 50, 25]);
  });
});
