import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { infoDosPes, peso, rodInfo, sobraNoApoio } from './calculos';
import { itensDeCompra } from './compras';
import { acaoDoEditor, alterarCampo } from './edicao';
import { box, height } from './geometria';
import { passosDaMontagem } from './montagem';
import { parts } from './partes';
import { arranjoDosPes, BALANCO, capacidadeDosPes, paresDePes, perfilDosPes, recuoIdeal, temPes } from './pes';

const t = (extra: Record<string, unknown> = {}): any => peca('t1', 'tanque', { L: 150, W: 70, H: 33, ...extra });
const comPes = (extra: Record<string, unknown> = {}): any => t({ pe: 'madeira', peh: 60, pesm: '7.5', pesf: '40', ...extra });
const textos = (...ps: any[]): string[] => calcular(projetoCom(...ps)).avisos.map(a => a.texto);

describe('pés do tanque e do aquário', () => {
  it('sem pés nada muda; com pés, a peça sobe e o projeto sem o campo continua igual', () => {
    const p = projetoCom(t()), q = projetoCom(comPes());
    expect(temPes(p.objs[0])).toBe(false);
    expect(infoDosPes(p, p.objs[0])).toBeNull();
    expect(height(p, p.objs[0])).toBe(33);
    expect(height(q, q.objs[0])).toBe(93);
    expect(temPes(peca('b', 'bancada', { pe: 'ferro' }) as any)).toBe(false);
  });

  it('com 2 pares, o recuo ideal é 20,7% do comprimento; o digitado vale, dentro da peça', () => {
    expect(recuoIdeal(100, 2)).toBeCloseTo(100 * BALANCO, 1);
    expect(arranjoDosPes(comPes(), 2).xs).toHaveLength(2);
    expect(arranjoDosPes(comPes({ perec: 10 }), 3).vao).toBeCloseTo(65, 6);
    expect(arranjoDosPes(comPes({ perec: 500 }), 2).recuo).toBe(67.5);
    expect(arranjoDosPes(comPes({ peh: 30 }), 2).trava).toBe(false);
  });

  it('mais pés e perfil mais grosso aguentam mais; perfil desconhecido cai no padrão', () => {
    expect(capacidadeDosPes(comPes(), 3)).toBeGreaterThan(capacidadeDosPes(comPes(), 2));
    expect(capacidadeDosPes(comPes({ pesm: '10' }), 2)).toBeGreaterThan(capacidadeDosPes(comPes({ pesm: '5' }), 2));
    expect(capacidadeDosPes(comPes({ pe: 'ferro', pesf: '50' }), 2)).toBeGreaterThan(capacidadeDosPes(comPes({ pe: 'ferro', pesf: '30' }), 2));
    expect(perfilDosPes(comPes({ pesm: 'x' })).a).toBe(7.5);
    expect(perfilDosPes(comPes({ pe: 'ferro', pesf: 'x' })).a).toBe(4);
  });

  it('o automático põe pés até aguentar; o número escolhido vale mesmo fraco e gera aviso', () => {
    expect(paresDePes(comPes(), 1)).toBe(2);
    expect(paresDePes(comPes(), 1e9)).toBe(6);
    const p = projetoCom(comPes()), i = infoDosPes(p, p.objs[0])!;
    expect(i.ok).toBe(true);
    expect(textos(comPes()).some(x => x.includes('a base leva'))).toBe(false);
    expect(textos(comPes({ pesm: '5', pen: '4', perec: 2 })).some(x => x.includes('a base leva'))).toBe(true);
    expect(textos(comPes({ W: 30, peh: 90 })).some(x => x.includes('pode tombar'))).toBe(true);
  });

  it('a madeira entra no plano de corte e o ferro, em barras de 6 m; o peso soma a base', () => {
    const m = calcular(projetoCom(comPes())), c5 = calcular(projetoCom(comPes({ pesm: '5' }))), f = calcular(projetoCom(comPes({ pe: 'ferro' })));
    expect(m.cbs[0].a).toBe(7.5);
    expect(c5.cais.some(x => x.name === 'Pé da base')).toBe(true);
    const metalon = itensDeCompra(f).find(i => i.key === 'metalon|40')!;
    expect(metalon.unit).toBe('barra de 6 m');
    expect(metalon.qty).toBeGreaterThan(1);
    expect(itensDeCompra(m).find(i => i.key === 'sapata')!.qty).toBe(m.all.filter(x => x.name === 'Pé da base').length);
    expect(itensDeCompra(calcular(projetoCom(t()))).some(i => i.key === 'sapata')).toBe(false);
    const semPes = projetoCom(t()), q = projetoCom(comPes({ pe: 'ferro' }));
    expect(peso(q, q.objs[0])).toBeGreaterThan(peso(semPes, semPes.objs[0]) + 10);
    const topo = Math.max(...parts(q, q.objs[0]).filter(x => x.k === 'metalon').map(x => x.pos![1] + x.size![1] / 2));
    expect(topo).toBeCloseTo(60, 6);
  });

  it('escolher os pés tira os rodízios e o apoio; aquário também tem', () => {
    const p = projetoCom(peca('b', 'bancada'), t({ rod: 'gel50', apoio: 'b' }), peca('a', 'aquario'));
    const o = alterarCampo(p, 't1', 'pe', 'ferro').objs[1];
    expect([o.apoio, o.rod, o.y, o.peh, o.pesf]).toEqual(['', '', 0, 60, '40']);
    const q = projetoCom(comPes({ rod: 'gel50' }));
    expect(rodInfo(q, q.objs[0])).toBeNull();
    const a = alterarCampo(p, 'a', 'pe', 'madeira');
    expect(infoDosPes(a, a.objs[2])!.ok).toBe(true);
  });
});

describe('sobra em cima da bancada', () => {
  const em = (L: number, W: number, x = 0, z = 0, tipo: any = 'tanque') => projetoCom(peca('b', 'bancada', { L, W, x, z, H: 60 }), peca('t1', tipo, { L: 150, W: 70, H: 33, vol: '', x: 20, z: 20, apoio: 'b' }));
  it('10 cm para cada lado passa; o limite é 20,7% de cada lado', () => {
    const s = sobraNoApoio(em(130, 70, 30, 20), em(130, 70, 30, 20).objs[1])!;
    expect([s.esq, s.dir, s.ok]).toEqual([10, 10, true]);
    expect(s.minimoX).toBeCloseTo(150 * 0.586, 1);
    const r = em(60, 70, 65, 20);
    expect(sobraNoApoio(r, r.objs[1])!.ok).toBe(false);
    expect(calcular(r).avisos.some(a => a.texto.includes('passa demais da borda'))).toBe(true);
  });
  it('5 m pedem uma bancada de quase 3 m; aquário de vidro não pode sobrar; no piso não há conta', () => {
    const g = projetoCom(peca('b', 'bancada', { L: 300, W: 70 }), t({ L: 500, apoio: 'b' }));
    expect(sobraNoApoio(g, g.objs[1])!.minimoX).toBeCloseTo(293, 0);
    const a = em(140, 70, 25, 20, 'aquario');
    expect(sobraNoApoio(a, a.objs[1])!.ok).toBe(false);
    expect(sobraNoApoio(projetoCom(t()), t())).toBeNull();
  });
  it('o botão cria a bancada embaixo, centralizada e sem passar do limite', () => {
    for (const rot of [0, 90]) {
      const p = projetoCom(t({ x: 40, z: 20, rot, pe: 'ferro', peh: 60 })), q = acaoDoEditor(p, 't1', 'embaixo').projeto, o = q.objs[0], b = q.objs[1];
      expect([o.apoio, o.pe, q.objs.length]).toEqual([b.id, '', 2]);
      expect(box(q, o).y0).toBe(60);
      expect(sobraNoApoio(q, o)!.ok).toBe(true);
    }
  });
});

describe('passo a passo da montagem', () => {
  const passos = (extra = {}, ...outras: any[]) => { const p = projetoCom(t(extra), ...outras); return passosDaMontagem(p, p.objs[0]); };
  it('ferrocimento com isopor: molde, tela, fundo, duas camadas, cura e impermeabilização', () => {
    const ps = passos({ molde: 'isopor' });
    expect(ps.map(x => x.id)).toEqual(['base', 'molde', 'tela', 'massa', 'fundo', 'parede1', 'parede2', 'cura', 'desmoldar', 'imper', 'agua']);
    expect(ps[1].titulo).toContain('isopor');
    expect(ps.every(x => x.fazer.length > 1 && x.materiais.length > 0)).toBe(true);
    expect(ps.at(-1)!.corte!.agua).toBe(true);
  });
  it('contramolde de tábuas: acabamento liso, massa mole com aditivo e calha no vão', () => {
    const t = passos({ metodo: 'contramolde', molde: '' }).flatMap(p => p.fazer).join(' ');
    for (const s of ['compensado plastificado', 'aditivo plastificante', 'tacos de massa', 'funil comum entope']) expect(t).toContain(s);
    expect(t).not.toContain('Forre tudo por dentro com a lona');
    expect(passos({ metodo: 'ferro', molde: '' }).flatMap(p => p.fazer).join(' ')).not.toContain('aditivo');
  });

  it('contramolde: o molde de dentro com o balde entra depois do fundo', () => {
    const ps = passos({ metodo: 'contramolde', massa: 'leve', ntq: 2, faixa: 20 });
    expect(ps.map(x => x.id)).toEqual(['base', 'molde', 'tela', 'massa', 'fundo', 'miolo', 'paredes', 'cura', 'desmoldar', 'imper', 'agua']);
    expect(ps[5].corte!.balde).toBe(true);
    expect(ps[3].fazer.join()).toContain('vermiculita');
  });
  it('a base muda com pés, bancada ou canteiro de molde', () => {
    expect(passos({ pe: 'ferro', peh: 60 })[0].vista!.novas.length).toBeGreaterThan(8);
    expect(passos({ pe: 'madeira', peh: 60 })[0].fazer[0]).toContain('parafuse');
    expect(passos({ apoio: 'b' }, peca('b', 'bancada', { name: 'Bancada A' }))[0].titulo).toBe('Prepare Bancada A');
    expect(passos({ molde: 'c', traco: 2.5 }, peca('c', 'caixa', { name: 'Canteiro A' }))[1].titulo).toContain('Canteiro A');
    expect(passos({ traco: 3 })[3].materiais.join()).toContain('1:3');
  });
});
