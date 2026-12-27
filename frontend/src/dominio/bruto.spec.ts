import { peca, projetoCom } from './auxiliar';
import { aceitaBruto, planoDoBruto, resumoDosCortes } from './bruto';
import { calcular } from './calcular';
import { itensDeCompra } from './compras';
import { acaoDoEditor, mudarBruto } from './edicao';
import { brutoDe, MATERIAIS_BRUTOS } from './materiais-brutos';
import { passosDaMontagem } from './montagem';

const tabua = (n = 1, extra = {}) => ({ t: 'tabua', L: 300, W: 30, e: 2.5, n, ...extra });
const isopor = (n = 0, extra = {}) => ({ t: 'isopor', L: 100, W: 50, e: 2, n, ...extra });
const tanque = (bruto: unknown[], extra = {}): any => peca('t', 'tanque', { L: 50, W: 50, H: 50, esp: 3, espf: 3, metodo: 'contramolde', bruto, ...extra });
const plano = (o: any, ...outros: any[]) => { const p = calcular(projetoCom(o, ...outros)).projeto; return planoDoBruto(p, p.objs[0])!; };
const faltam = (o: any) => plano(o).grupos.map(g => [g.material.t, g.placas.length, g.faltam]);

describe('montar a partir do material bruto', () => {
  it('tanque de 50 cm com uma tábua de 30 × 300: falta uma igual e duas placas de isopor', () => {
    const p = plano(tanque([tabua(1), isopor(0)]));
    expect(p.grupos.map(g => [g.material.t, g.placas.length, g.faltam])).toEqual([['tabua', 2, 1], ['isopor', 2, 2]]);
    const [a, b] = p.grupos[0].placas;
    expect(a.comprar).toBe(false);
    expect(a.pedacos.map(q => q.len)).toEqual([55, 55, 55, 55, 55]);
    expect(b.comprar).toBe(true);
    expect(b.pedacos.map(q => q.len)).toEqual([55, 50, 50, 50, 50]);
    expect(resumoDosCortes(b)).toMatch(/^1 de 55 × 20 cm \(A\); 2 de 50 × 30 cm \(B\); 2 de 50 × 20 cm \(B\)$/);
    expect(p.legenda.at(-1)!.nome).toContain('Caixa de dentro');
  });
  it('só madeira: a caixa de dentro também sai da tábua; só isopor: tudo sai dele; a grossura muda o corte', () => {
    expect(faltam(tanque([tabua(1)]))).toEqual([['tabua', 3, 2]]);
    expect(faltam(tanque([isopor(0, { L: 200, W: 100 })]))[0][0]).toBe('isopor');
    expect(Math.max(...plano(tanque([tabua(3, { e: 2 })])).grupos[0].placas.flatMap(x => x.pedacos.map(q => q.len)))).toBe(54);
  });
  it.each([[tanque([tabua(1), isopor(0)])], [tanque([tabua(1), isopor(2)], { L: 138, W: 48, H: 30, ntq: 2 })], [tanque([{ t: 'compensado', L: 220, W: 110, e: 1.5, n: 1 }], { ntq: 2, L: 150, faixa: 20 })],
    [peca('t', 'caixa', { L: 150, W: 40, H: 35, nband: 1, bruto: [tabua(2), { t: 'caibro', L: 300, W: 5, e: 5, n: 1 }] })], [peca('t', 'bancada', { L: 340, bruto: [tabua(1, { W: 14 }), tabua(1, { L: 90 })] })]])('nenhum pedaço sai do material nem fica em cima de outro (%#)', o => {
    for (const g of plano(o).grupos) for (const b of g.placas) b.pedacos.forEach((q, i) => {
      expect(q.x).toBeGreaterThanOrEqual(0);
      expect(q.x + q.len).toBeLessThanOrEqual(b.L + 1e-6);
      expect(q.y + q.wid).toBeLessThanOrEqual(b.W + 1e-6);
      for (const r of b.pedacos.slice(i + 1)) expect(q.x + q.len <= r.x + 1e-6 || r.x + r.len <= q.x + 1e-6 || q.y + q.wid <= r.y + 1e-6 || r.y + r.wid <= q.y + 1e-6).toBe(true);
    });
  });
  it('canteiro e bancada: os pedaços dividem as mesmas tábuas, e cada tábua que a pessoa tem conta uma vez só', () => {
    const area = (t: 'caixa' | 'bancada', bruto: unknown[]) => { const p = plano(peca('t', t, { L: 150, W: 40, H: 35, bruto })); expect(p.grupos).toHaveLength(1); return p.grupos[0]; };
    for (const t of ['caixa', 'bancada'] as const) {
      const g = area(t, [tabua(1)]);
      expect(g.placas.filter(b => !b.comprar)).toHaveLength(1);
      expect(g.faltam).toBe(g.placas.length - 1);
      expect(g.placas.flatMap(b => b.pedacos).reduce((s, q) => s + q.len * q.wid, 0)).toBeLessThanOrEqual(g.placas.length * 300 * 30);
      expect(area(t, [tabua(g.placas.length)]).faltam).toBe(0);
    }
    expect(area('caixa', [tabua(1)]).faltam).toBeGreaterThan(0);
  });
  it('a área cortada é a das faces e o canteiro que já é o molde dispensa a caixa de fora', () => {
    const area = plano(tanque([tabua(1), isopor(0)])).grupos.map(g => g.placas.flatMap(b => b.pedacos).reduce((s, q) => s + q.len * q.wid, 0));
    expect(area[0]).toBeCloseTo(2 * 55 * 50 + 2 * 50 * 50 + 55 * 55, 6);
    expect(area[1]).toBeCloseTo(2 * 44 * 47 + 2 * 40 * 47, 6);
    const p = plano(tanque([tabua(1)], { molde: 'c' }), peca('c', 'caixa', { x: 200 }));
    expect(p.legenda.every(l => l.nome.startsWith('Caixa de dentro'))).toBe(true);
  });
  it('sobra curta é aproveitada, peça comprida leva emenda e grossura diferente fica de fora', () => {
    const p = plano(tanque([tabua(1), tabua(1, { L: 60 }), tabua(1, { e: 4 }), isopor(9)]));
    expect(p.grupos[0].placas.map(x => [x.L, x.comprar])).toEqual([[300, false], [60, false], [300, true]]);
    expect(p.semUso).toHaveLength(1);
    expect(plano(tanque([tabua(1)], { L: 400 })).emendas).toContain('Caixa de fora, frente e fundo');
  });
  it('lista vazia, inválida ou só com caibro não vira plano', () => {
    const p = projetoCom(tanque([])), nada = (b: unknown): unknown => planoDoBruto(p, { ...p.objs[0], bruto: b } as any);
    expect([nada([]), nada('x'), nada([null, { t: 'ouro', L: 1 }, { t: 'constructor', L: 100, W: 30, e: 2 }, tabua(1, { L: 0 })]), nada([{ t: 'caibro', L: 300, W: 5, e: 5, n: 1 }])]).toEqual([null, null, null, null]);
    expect(brutoDe({ bruto: [tabua(-3)] } as any)[0].n).toBe(0);
    expect(planoDoBruto(p, peca('v', 'vaso', { bruto: [tabua()] }) as any)).toBeNull();
    expect([aceitaBruto(p, p.objs[0]), aceitaBruto(p, peca('v', 'vaso') as any), aceitaBruto(p, peca('b', 'bancada') as any)]).toEqual([true, false, true]);
  });
  it('etapas: a tábua de obra é lixada, o isopor não, e as seguintes usam os pedaços cortados', () => {
    const p = projetoCom(tanque([tabua(1), isopor(0)])), ps = passosDaMontagem(p, p.objs[0]), t = (id: string) => JSON.stringify(ps.find(x => x.id === id));
    expect(ps.slice(0, 4).map(x => x.id)).toEqual(['base', 'preparo', 'cortes', 'molde']);
    expect(t('preparo')).toContain('Tábua de obra (bruta): lixe as duas faces');
    expect(t('preparo')).toContain('Placa de isopor (EPS): não precisa lixar');
    expect(t('preparo')).toContain('Compre mais 1');
    expect(t('cortes')).toContain('Tábua 1: 3 de 55 × 30 cm (A, C); 1 de 55 × 25 cm (C); 1 de 55 × 20 cm (A)');
    expect(t('molde')).toContain('A tábua bruta marca o cimento');
    expect(t('miolo')).toContain('é só quebrar');
    const so = projetoCom(tanque([{ t: 'aplainada', L: 300, W: 30, e: 2.5, n: 4 }]));
    expect(JSON.stringify(passosDaMontagem(so, so.objs[0]))).toContain('cabeças viradas para o vão');
  });
  it('canteiro: preparo e corte entram no começo, e o que falta na lista é avisado', () => {
    const p = projetoCom(peca('c', 'caixa', { bruto: [tabua(9, { e: 2 })] })), ps = passosDaMontagem(p, p.objs[0]);
    expect(ps.slice(0, 3).map(x => x.titulo)).toEqual(['Prepare o material', 'Corte os pedaços', 'Proteja a madeira']);
    expect(ps[1].fazer.join(' ')).toMatch(/a sua tem 2 cm.*Falta na lista: madeira de 5 × 5 cm/);
  });
  it('lista de compras: só o que falta, sem repetir a madeira nas barras do projeto', () => {
    const chaves = (o: any) => itensDeCompra(calcular(projetoCom(o))).filter(i => /^(bruto|tabua|caibro|moldetabua|isopor)\|/.test(i.key)).map(i => `${i.key}=${i.qty}`);
    expect(chaves(tanque([tabua(1), isopor(0)]))).toEqual(['bruto|tabua|300x30x2.5=1', 'bruto|isopor|100x50x2=2']);
    expect(chaves(tanque([tabua(2), isopor(2)]))).toEqual([]);
    expect(chaves(peca('c', 'caixa', { bruto: [tabua(9)] })).map(k => k.split('|')[0])).toEqual(['caibro']);
    expect(chaves(peca('c', 'caixa')).map(k => k.split('|')[0])).toEqual(['tabua', 'caibro']);
  });
  it('mudar a lista mantém o andamento na mesma etapa, e a cópia não repete o material', () => {
    const p = projetoCom(tanque([], { mont: 2 })), q = mudarBruto(p, 't', [tabua(1)]), id = (x: any) => passosDaMontagem(x, x.objs[0])[x.objs[0].mont - 1].id;
    expect([id(p), id(q), q.objs[0].mont]).toEqual(['molde', 'molde', 4]);
    const r = mudarBruto(q, 't', []);
    expect([r.objs[0].mont, 'bruto' in r.objs[0]]).toEqual([2, false]);
    expect(mudarBruto(p, 'x', [])).toBe(p);
    expect(acaoDoEditor(q, 't', 'dup').projeto.objs.map(o => !!o.bruto)).toEqual([true, false]);
  });
  it('todo tipo de material tem preparo e medidas', () => {
    expect(Object.values(MATERIAIS_BRUTOS).every(t => t.preparo.length && t.padrao.L >= t.padrao.W && t.padrao.e > 0)).toBe(true);
  });
});
