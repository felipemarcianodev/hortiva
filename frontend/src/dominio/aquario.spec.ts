import { peca, projetoCom } from './auxiliar';
import {
  acaoDoEditor, adicionarPeloBotao, aguasDe, alterarCampo, areiaDe, box, calcular, colocarEm, DENTRO_DA_AGUA, itensDeCompra, litrosDeAreia,
  medidasNaAgua, opcoesDoMenuDaPeca, passosDaMontagem, peso, potenciaSugerida, subconjuntoDaCotacao, ESPECIES, TOCAS, type Peca, type Projeto, type TipoPeca,
} from './index';

const aq = (...ps: any[]): Projeto => calcular(projetoCom(peca('q', 'aquario', { L: 60, W: 30, H: 30, x: 50, z: 40 }), ...ps)).projeto;
const tq = (x: Record<string, unknown> = {}, ...ps: any[]): Projeto => calcular(projetoCom(peca('q', 'tanque', { L: 50, W: 50, H: 50, esp: 3, folga: 4, x: 10, z: 10, ...x }), ...ps)).projeto;
const de = (p: Projeto, id: string): Peca => p.objs.find(o => o.id === id)!;
const avisos = (p: Projeto, id = 'a'): string => calcular(p).avisos.filter(a => a.pecaId === id).map(a => a.texto).join(' | ');

describe('peças de dentro da água', () => {
  it('a areia cobre o fundo e as outras peças ficam em cima dela', () => {
    const p = tq({}, peca('a', 'areia', { em: 'q', alt: 3 }), peca('t', 'toca', { em: 'q' })), [v] = aguasDe(p, de(p, 'q'));
    expect(box(p, de(p, 'a')).w).toBeCloseTo(44);
    expect(de(p, 'a').y).toBeCloseTo(v.fundo);
    expect(de(p, 't').y).toBeCloseTo(v.fundo + 3);
    expect(litrosDeAreia(p, de(p, 'a'))).toBeCloseTo(44 * 44 * 3 / 1000);
    expect(areiaDe(p, 'q')).toBe(3);
  });

  it.each(DENTRO_DA_AGUA.flatMap(t => [0, 90].flatMap(rot => [0, 50, 100].map((k): [TipoPeca, number, number] => [t, rot, k]))))('%s fica dentro da água, recipiente a %i° e posição %i%%', (t, rot, k) => {
    for (const h of ['aquario', 'tanque'] as TipoPeca[]) {
      const p = calcular(projetoCom(peca('q', h, { L: 80, W: 45, H: 45, rot, x: 20, z: 30 }), peca('a', t, { em: 'q', px: k, pz: k, giro: 45 }))).projeto;
      const [v] = aguasDe(p, de(p, 'q')), B = box(p, de(p, 'a'));
      expect(B.x0).toBeGreaterThanOrEqual(v.cx - v.mx - 0.01);
      expect(B.x0 + B.w).toBeLessThanOrEqual(v.cx + v.mx + 0.01);
      expect(B.z0).toBeGreaterThanOrEqual(v.cz - v.mz - 0.01);
      expect(B.z0 + B.d).toBeLessThanOrEqual(v.cz + v.mz + 0.01);
      expect(B.y0).toBeGreaterThanOrEqual(v.fundo - 0.01);
      expect(B.y1).toBeLessThanOrEqual(v.fundo + v.agua + 0.5);
    }
  });

  it('no bloco de dois tanques, a areia vai nos dois e a planta no escolhido', () => {
    const p = calcular(projetoCom(peca('q', 'tanque', { L: 116, W: 40, H: 40, ntq: 2, faixa: 16 }), peca('a', 'areia', { em: 'q' }), peca('b', 'plantagua', { em: 'q', tq: 2 })));
    const vs = aguasDe(p.projeto, de(p.projeto, 'q'));
    expect(p.all.filter(x => x.k === 'areia')).toHaveLength(2);
    expect(box(p.projeto, de(p.projeto, 'b')).cx).toBeCloseTo(vs[1].cx);
  });

  it('planta alta para na superfície e aquecedor sem altura vai deitado', () => {
    const raso = tq({ H: 25 }, peca('a', 'aquecedor', { em: 'q', W: 100 }), peca('b', 'plantagua', { em: 'q', especie: 'rabo' })), fundo = tq({}, peca('a', 'aquecedor', { em: 'q', W: 100 }));
    expect(medidasNaAgua(raso, de(raso, 'a'))).toMatchObject({ deitado: true, L: 25, h: 3 });
    expect(medidasNaAgua(fundo, de(fundo, 'a'))).toMatchObject({ deitado: false, h: 25 });
    expect(medidasNaAgua(raso, de(raso, 'b')).h).toBeCloseTo(aguasDe(raso, de(raso, 'q'))[0].agua);
  });

  it('areia e pedras somam no peso do recipiente', () => {
    const sem = tq(), com = tq({}, peca('a', 'areia', { em: 'q', alt: 2 }));
    expect(peso(com, de(com, 'a'))).toBeCloseTo(44 * 44 * 2 / 1000 * 1.5);
    expect(peso(com, de(com, 'q')) - peso(sem, de(sem, 'q'))).toBeCloseTo(0.6 * peso(com, de(com, 'a')));
  });

  it('avisos: sem recipiente, areia alta, lemna demais, peça grande e aquecedor fora da medida', () => {
    expect(avisos(aq(peca('a', 'tronco')))).toContain('escolha em qual aquário');
    expect(avisos(tq({}, peca('a', 'areia', { em: 'q' })))).toBe('');
    expect(avisos(tq({}, peca('a', 'areia', { em: 'q', alt: 7 })))).toContain('sem oxigênio');
    expect(avisos(tq({}, peca('a', 'areia', { em: 'q', alt: 30 })))).toContain('mais da metade');
    expect(avisos(tq({}, peca('a', 'plantagua', { em: 'q', especie: 'lemna', cob: 80 })))).toContain('mais da metade da superfície');
    expect(avisos(tq({}, peca('a', 'plantagua', { em: 'q', especie: 'lemna', cob: 40 })))).toBe('');
    expect(avisos(aq(peca('a', 'tronco', { em: 'q', L: 90 })))).toContain('não cabe');
    expect(avisos(tq({ H: 20 }, peca('a', 'tronco', { em: 'q', L: 40 })))).toContain('para fora da água');
    expect(avisos(tq({}, peca('a', 'aquecedor', { em: 'q', W: 25 })))).toContain('é pouco');
    expect(avisos(aq(peca('a', 'aquecedor', { em: 'q', W: 300, temp: 30 })))).toMatch(/é muito.*acima de 28/);
    expect(avisos(tq({}, peca('a', 'aquecedor', { em: 'q', W: 100 })))).toBe('');
    expect(avisos(tq({ esp: 25 }, peca('a', 'esponja', { em: 'q' })))).toContain('sem espaço');
  });

  it('adicionar escolhe o recipiente, a potência e um lugar livre', () => {
    expect(adicionarPeloBotao(projetoCom(), 'tronco').aviso).toContain('Adicione antes um aquário');
    let p = projetoCom(peca('q', 'aquario'), peca('t', 'tanque', { L: 50, W: 50, H: 50, x: 100 }));
    p = colocarEm(p, 'aquecedor', 't').projeto;
    expect(p.objs.at(-1)).toMatchObject({ type: 'aquecedor', em: 't', W: potenciaSugerida(75) });
    p = adicionarPeloBotao(p, 'plantagua', p.sel as string).projeto;
    p = adicionarPeloBotao(p, 'tronco', p.sel as string).projeto;
    const [a, b] = p.objs.slice(-2);
    expect([a.em, b.em]).toEqual(['t', 't']);
    expect(Math.hypot(a.px - b.px, a.pz - b.pz)).toBeGreaterThan(30);
    p = colocarEm(p, 'areia', 'q').projeto;
    expect(colocarEm(p, 'areia', 'q').aviso).toContain('já tem areia');
  });

  it('move em cm, duplica ao lado, troca de recipiente e some junto com ele', () => {
    const p = tq({}, peca('a', 'toca', { em: 'q', px: 50, pz: 50 }), peca('s', 'areia', { em: 'q' })), x0 = box(p, de(p, 'a')).x0;
    const q = calcular(acaoDoEditor(p, 'a', '+x', 5).projeto).projeto;
    expect(box(q, de(q, 'a')).x0 - x0).toBeCloseTo(5, 0);
    expect(de(acaoDoEditor(p, 'a', '-z', 500).projeto, 'a').pz).toBe(0);
    expect(acaoDoEditor(p, 'a', '+y').projeto).toEqual(p);
    expect(acaoDoEditor(p, 's', '+x').projeto).toEqual(p);
    expect(acaoDoEditor(p, 'a', 'dup').projeto.objs.at(-1)!.px).toBe(70);
    expect(alterarCampo(p, 'a', 'em', '').objs.find(o => o.id === 'a')!.vz).toBeUndefined();
    expect(acaoDoEditor(p, 'q', 'del').projeto.objs).toEqual([]);
  });

  it('compras, cotação e energia', () => {
    const p = tq({}, peca('a', 'areia', { em: 'q' }), peca('b', 'plantagua', { em: 'q', n: 3 }), peca('l', 'plantagua', { em: 'q', especie: 'lemna' }), peca('t', 'tronco', { em: 'q' }),
      peca('c', 'toca', { em: 'q', tipo: 'coco' }), peca('w', 'aquecedor', { em: 'q' }), peca('e', 'esponja', { em: 'q' }));
    const r = calcular(p), it = Object.fromEntries(itensDeCompra(r).map(i => [i.key, i.qty]));
    expect(it).toMatchObject({ 'areiaaq|clara': 6, 'plantaaq|anubia': 3, 'plantaaq|lemna': 1, 'tronco|25': 1, 'toca|coco|15': 1, 'aquecedor|100': 1, esponjafiltro: 1, compressorar: 1, mangueiraar: 2 });
    expect(r.kwh).toBeCloseTo((100 * 0.3 + 3) * 24 * 30 / 1000);
    const S = structuredClone(p); S.quotes = { ...S.quotes, mode: 'custom', ids: ['q'] } as any;
    expect(JSON.stringify(subconjuntoDaCotacao(S))).toContain('esponja');
  });

  it.each([...Object.keys(ESPECIES).map(e => ['plantagua', { especie: e }]), ...Object.keys(TOCAS).map(t => ['toca', { tipo: t }]), ['tronco', {}], ['areia', {}], ['aquecedor', {}], ['esponja', {}], ['sifao', {}]] as Array<[TipoPeca, object]>)('%s %j tem passo de montagem e menu', (t, x) => {
    const p = tq({}, peca('a', t, { em: 'q', ...x })), [s] = passosDaMontagem(p, de(p, 'a'));
    expect(s.fazer.length).toBeGreaterThan(2);
    expect(s.vista!.novas).toHaveLength(1);
    expect(opcoesDoMenuDaPeca(p, 'a')!.itens.length).toBeGreaterThan(3);
  });
});
