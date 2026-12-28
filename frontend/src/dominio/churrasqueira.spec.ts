import { peca, projetoCom } from './auxiliar';
import {
  box, calcular, calcularMateriaisChurrasqueira, calcularPesoChurrasqueira, itensDeCompra, LONGE_DO_FOGO, medirChurrasqueira, medirGrelha,
  montarFiadaBase, montarFiadaParede, parts, executarAcaoDoMenuDaPeca, passosDaMontagem, peso, type Peca, type Projeto, type TijoloNaMalha,
} from './index';

const nova = (x = {}): Peca => peca('f', 'churrasqueira', { x: 100, z: 60, L: 80, W: 60, fbase: 12, fpar: 7, fgre: 3, ceu: true, ...x }) as unknown as Peca;
const cena = (x = {}, ...ps: any[]): Projeto => calcular(projetoCom(nova(x) as any, ...ps)).projeto;
const textos = (p: Projeto): string => calcular(p).avisos.map(a => a.texto).join('\n');
/** Quadrados da malha que a fiada ocupa; repetido quer dizer tijolo em cima de tijolo. */
const casas = (bs: TijoloNaMalha[]): string[] => bs.flatMap(b => Array.from({ length: b.w * b.d }, (_, i) => `${b.x + i % b.w},${b.z + Math.floor(i / b.w)}`));
const montarFiadas = (m: ReturnType<typeof medirChurrasqueira>): TijoloNaMalha[] => Array.from({ length: m.fbase - 1 }, (_, j) => montarFiadaBase(m, j)).flat();
const TAMANHOS = [{}, { L: 60, W: 40 }, { L: 90, W: 50 }, { L: 110, W: 70, fgre: 4 }, { L: 200, W: 120, fgre: 2 }];

describe('churrasqueira de tijolos', () => {
  it('mede pela malha de tijolos e respeita os limites', () => {
    expect(medirChurrasqueira(nova())).toMatchObject({ L: 80, W: 60, H: 114, piso: 72, grelha: 90 });
    expect(medirChurrasqueira(nova({ L: 1, W: 1, fbase: -3, fpar: 1, fgre: 99 }))).toMatchObject({ L: 60, W: 40, fbase: 1, fpar: 3, fgre: 3 });
    expect(medirChurrasqueira(nova({ L: 999, W: 999, fbase: 99, fpar: 99, fgre: 1 }))).toMatchObject({ L: 200, W: 120, fbase: 15, fpar: 20, fgre: 2 });
    expect(medirChurrasqueira(nova({ L: '', W: '', fbase: '', fpar: '', fgre: '' }))).toMatchObject({ L: 100, W: 50, fbase: 7, fpar: 5, fgre: 3 });
  });

  it.each(TAMANHOS)('as fiadas da base enchem a planta, sem sobrepor: %o', x => {
    const m = medirChurrasqueira(nova(x));
    for (const j of [0, 1]) {
      const c = casas(montarFiadaBase(m, j));
      expect(c).toHaveLength(m.cx * m.cz);
      expect(new Set(c).size).toBe(m.cx * m.cz);
    }
  });

  it.each(TAMANHOS)('as paredes fecham os três lados, sem sobrepor, e só os pilaretes entram no vão: %o', x => {
    const m = medirChurrasqueira(nova(x)), contorno = m.cx + 2 * (m.cz - 1);
    for (let j = 0; j < m.fpar; j++) {
      const c = casas(montarFiadaParede(m, j));
      expect(new Set(c).size).toBe(c.length);
      expect(c).toHaveLength(contorno + (j === 0 ? m.cx - 2 : 0) + (j >= m.fgre ? 0 : j === 0 ? 2 : 4));
      expect(c.every(k => { const [a, b] = k.split(',').map(Number); return a >= 0 && b >= 0 && a < m.cx && b < m.cz; })).toBe(true);
    }
  });

  it.each([...TAMANHOS, { fgre: 7 }, { L: 60, W: 40, fgre: 7 }, { W: 70, fpar: 12, fgre: 12 }])('junta dos lados nunca sobe alinhada por mais de três fiadas: %o', x => {
    const m = medirChurrasqueira(nova(x));
    const juntas = Array.from({ length: m.fpar }, (_, j) => new Set(montarFiadaParede(m, j).filter(b => b.x === 0).flatMap(b => [b.z, b.z + b.d]).filter(z => z > 0 && z < m.cz)));
    for (let z = 1; z < m.cz; z++) for (let j = 0; j + 3 < m.fpar; j++) expect([z, j, [0, 1, 2, 3].every(k => juntas[j + k].has(z))]).toEqual([z, j, false]);
    for (let j = m.fgre; j + 1 < m.fpar; j++) expect([...juntas[j]].filter(z => juntas[j + 1].has(z))).toEqual([]);
  });

  it.each(TAMANHOS)('os pilaretes da grelha têm tijolo embaixo em todas as fiadas: %o', x => {
    const m = medirChurrasqueira(nova(x));
    for (let j = 0; j < m.fgre; j++) for (const c of [`1,1`, `${m.cx - 2},1`, `1,${m.cz - 1}`, `${m.cx - 2},${m.cz - 1}`]) expect(casas(montarFiadaParede(m, j))).toContain(c);
  });

  it('nasce com 100 × 50 cm e 72 cm de altura, com a grelha a 60 cm', () => {
    const o = peca('f', 'churrasqueira') as unknown as Peca, q = calcularMateriaisChurrasqueira(o);
    expect(medirChurrasqueira(o)).toMatchObject({ L: 100, W: 50, H: 72, piso: 42, grelha: 60 });
    // Base 50 × 7; paredes 18 × 5, mais 8 da frente e 10 dos pilaretes.
    expect(q.inteiros * 2 + q.meios).toBe(350 + 90 + 8 + 10);
  });

  it('conta tijolos, massa e peso pelo que foi assentado', () => {
    const o = nova(), q = calcularMateriaisChurrasqueira(o), p = calcularPesoChurrasqueira(o);
    // Área das fiadas em meios tijolos: base 48 × 12; paredes 18 × 7, mais 6 da frente e 10 dos pilaretes.
    expect(q.inteiros * 2 + q.meios).toBe(576 + 126 + 6 + 10);
    expect(q.tijolos).toBe(Math.ceil(359 * 1.1));
    expect(p.kg).toBeCloseTo(359 * 1.6 + (q.comum + q.quente) * 2, 6);
    expect(p.porM2).toBeCloseTo(p.kg / 0.48, 6);
    const c = cena();
    expect(peso(c, c.objs[0])).toBeCloseTo(p.kg, 6);
  });

  it('base de uma fiada só leva argamassa refratária', () => {
    expect(calcularMateriaisChurrasqueira(nova({ fbase: 1 }))).toMatchObject({ comum: 0, cimento: 0, cal: 0, areia: 0 });
  });

  it('põe tijolos, massa e a grelha que cabe no vão na lista de compras', () => {
    const itens = itensDeCompra(calcular(cena({}, { ...nova({ x: 0, z: 0 }), id: 'g' }))), q = calcularMateriaisChurrasqueira(nova());
    const um = itensDeCompra(calcular(cena())), achar = (l: typeof um, k: string) => l.find(i => i.key === k)!;
    expect(achar(um, 'tijolo|macico').qty).toBe(q.tijolos);
    expect(achar(um, 'refrataria').qty).toBe(Math.ceil(q.refrataria));
    expect(achar(um, 'grelha|59x49').qty).toBe(1);
    expect(medirGrelha(nova())).toEqual({ L: 59, W: 49 });
    expect(new Set(um.map(i => i.key)).size).toBe(um.length);
    expect(achar(itens, 'tijolo|macico').qty).toBe(2 * q.tijolos);
    expect(achar(itens, 'grelha|59x49').qty).toBe(2);
    expect([achar(um, 'cimento').qty, achar(um, 'cal').qty, achar(um, 'areia').qty]).toEqual([1, 1, Math.ceil(q.areia / 20)]);
  });

  it('soma cimento e areia com os do tanque numa linha só', () => {
    const tanque = peca('t', 'tanque', { name: 'Tanque', x: 0, z: 0 }), so = itensDeCompra(calcular(projetoCom(tanque))), junto = itensDeCompra(calcular(cena({}, tanque)));
    const linhas = junto.filter(i => /cimento|areia/i.test(i.name) && !/tanque/i.test(i.name));
    expect(linhas.map(i => i.key)).toEqual(['cimento', 'areia']);
    expect(linhas[0].detail).toContain('Tanque, Churrasqueira');
    expect(linhas[1].qty).toBeGreaterThan(so.find(i => i.key === 'areia')!.qty);
  });

  it('a massa preenche o que sobra entre os tijolos', () => {
    const m = medirChurrasqueira(nova()), q = calcularMateriaisChurrasqueira(nova());
    // Malha ocupada: 718 quadrados de 10 × 10 × 6 cm; dela saem os tijolos inteiros (19 × 9 × 5) e os meios (9 × 9 × 5).
    expect(q.comum + q.quente).toBeCloseTo((718 * 600 - q.inteiros * 855 - q.meios * 405) / 1000, 6);
    expect(q.comum).toBeCloseTo((m.cx * m.cz * (m.fbase - 1) * 600 - montarFiadas(m).reduce((s, b) => s + (b.w * b.d === 1 ? 405 : 855), 0)) / 1000, 6);
  });

  it('soma os tijolos com os da base de lajotas do mesmo tipo', () => {
    const lajota = peca('b', 'lajota', { tijolo: 'macico', L: 57, W: 57, andares: 1, x: 0, z: 0 }), q = calcularMateriaisChurrasqueira(nova());
    expect(itensDeCompra(calcular(cena({}, lajota))).filter(i => i.key === 'tijolo|macico').map(i => i.qty)).toEqual([q.tijolos + 18]);
  });

  it('desenha tudo dentro da medida e gira com a peça', () => {
    const p = cena(), o = p.objs[0], m = medirChurrasqueira(o);
    for (const x of parts(p, o)) {
      [m.L, 0, m.W].forEach((lim, i) => { if (lim) expect(Math.abs(x.pos![i]) + x.size![i] / 2).toBeLessThanOrEqual(lim / 2 + 1e-6); });
      expect(x.pos![1] + x.size![1] / 2).toBeLessThanOrEqual(m.H);
    }
    expect(box(p, o)).toMatchObject({ w: 80, d: 60, y1: 114 });
    expect(box(p, { ...o, rot: 90 } as Peca)).toMatchObject({ w: 60, d: 80 });
  });

  it('avisa lugar fechado e material que queima por perto', () => {
    expect(textos(cena())).toBe('');
    expect(textos(cena({ ceu: false }))).toContain('monóxido de carbono');
    const caixote = (x: number) => peca('k', 'caixote', { name: 'Caixote', x, z: 60, L: 20 });
    expect(textos(cena({ x: 0 }, caixote(80 + LONGE_DO_FOGO - 5)))).toContain('Caixote a menos de');
    expect(textos(cena({ x: 0 }, caixote(80 + LONGE_DO_FOGO + 5)))).toBe('');
  });

  it('tem passo a passo, e cada parte do desenho entra em um passo só', () => {
    const p = cena(), o = p.objs[0], ps = passosDaMontagem(p, o);
    expect(ps.map(s => s.id)).toEqual(['lugar', 'base', 'piso', 'paredes', 'alto', 'cura', 'grelha']);
    expect(ps.flatMap(s => s.vista!.novas)).toHaveLength(parts(p, o).length);
    const ate = ps.findIndex(s => s.id === 'paredes'), grelha = medirChurrasqueira(o).grelha;
    for (const x of ps[ate].vista!.novas) expect(x.pos![1] + x.size![1] / 2).toBeLessThanOrEqual(grelha);
    const baixa = cena({ fpar: 3, fgre: 3 });
    expect(passosDaMontagem(baixa, baixa.objs[0]).map(s => s.id)).not.toContain('alto');
  });

  it('com base de uma fiada, o passo a passo começa pelo piso da brasa', () => {
    const p = cena({ fbase: 1 }), o = p.objs[0], ps = passosDaMontagem(p, o);
    expect(ps.map(s => s.id)).toEqual(['lugar', 'piso', 'paredes', 'alto', 'cura', 'grelha']);
    expect(ps[1].materiais.join()).toContain('Tijolo maciço');
    expect(ps.flatMap(s => s.vista!.novas)).toHaveLength(parts(p, o).length);
  });

  it('gira pelos quatro lados, para a boca não ficar contra a parede', () => {
    let p = cena(); const voltas: number[] = [];
    for (let i = 0; i < 4; i++) { p = executarAcaoDoMenuDaPeca(p, 'f', 'm:rot').projeto; voltas.push(+p.objs[0].rot); }
    expect(voltas).toEqual([90, 180, 270, 0]);
  });

  it('avisa plástico por perto, mas não cerâmica nem cimento', () => {
    const tambor = peca('k', 'tambor', { name: 'Tambor', x: 180, z: 60 }), vaso = (mat: string) => peca('v', 'vaso', { name: 'Vaso', mat, x: 190, z: 60 });
    expect(textos(cena({}, tambor))).toContain('Tambor a menos de');
    expect(textos(cena({}, vaso('plastico')))).toContain('Vaso a menos de');
    expect(textos(cena({}, vaso('ceramica')))).toBe('');
  });

  it('muda a grelha e o lugar pelo menu', () => {
    const p = executarAcaoDoMenuDaPeca(cena({ ceu: false }), 'f', 'tog:ceu').projeto;
    expect(p.objs[0].ceu).toBe(true);
    expect(medirChurrasqueira(executarAcaoDoMenuDaPeca(p, 'f', 'set:fgre:5').projeto.objs[0]).grelha).toBe(102);
  });
});
