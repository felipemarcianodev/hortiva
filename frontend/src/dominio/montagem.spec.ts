import { peca, projetoCom } from './auxiliar';
import { TYPES } from './constantes';
import { kitDeAquaponia } from './edicao';
import { ferramentasDoProjeto, ordemDeMontagem, passosDaMontagem } from './montagem';
import type { Peca, Projeto, TipoPeca } from './tipos';

const passos = (p: Projeto, id: string) => passosDaMontagem(p, p.objs.find(o => o.id === id) as Peca);

describe('passo a passo de todas as peças', () => {
  const VARIACOES: Array<[TipoPeca, Record<string, unknown>]> = [
    ...(Object.keys(TYPES) as TipoPeca[]).map((t): [TipoPeca, Record<string, unknown>] => [t, {}]),
    ['caixa', { nband: 2, meio: true, trava: true, furo: true, rod: 'gel50', dob: true, hq: 2, tampa: false }], ['caixa', { tampa: true, cantos: false, pes: 0 }], ['bancada', { nprat: 0, dob: true, hq: 2 }],
    ['jardim', { tipo: 'ripasc' }], ['jardim', { tipo: 'pvc' }], ['jardim', { tipo: 'pet' }], ['arco', { host: 'b', mat: 'ferro' }], ['arco', { host: 'b' }],
    ['tambor', { func: 'decant', rod: 'tart' }], ['tambor', { func: 'filtro' }], ['aquario', { pe: 'ferro', peh: 60 }], ['aquario', { pe: 'madeira', peh: 60, apoio: '' }],
    ['janela', { grade: 'sim' }], ['suspenso', { fix: 'parede' }], ['isopor', { parede: 'teto' }], ['vaso', { formato: 'pet' }], ['sementeira', { recheio: 'argila' }], ['sementeira', { recheio: 'pedras' }], ['sementeira', { recheio: '' }],
    ['luz', { fix: 'parede' }], ['luz', { fix: 'andar', sobre: 'b' }], ['luz', { fix: 'estaca', sobre: 'b' }],
  ];
  it.each(VARIACOES)('%s %j tem passos com o que fazer', (tipo, extra) => {
    const p = projetoCom(peca('b', 'bancada'), peca('x', tipo, extra)), ps = passos(p, 'x');
    expect(ps.length).toBeGreaterThan(0);
    for (const s of ps) {
      expect(s.titulo).toBeTruthy();
      expect(s.fazer.length).toBeGreaterThan(0);
      expect([...s.fazer, ...s.materiais, ...s.ferramentas].join(' ')).not.toMatch(/undefined|NaN|null/);
    }
    expect(new Set(ps.map(s => s.id)).size).toBe(ps.length);
  });

  it('bancada: cortes e parafusos por etapa, com todas as partes no desenho do fim', () => {
    const p = projetoCom(peca('x', 'bancada')), ps = passos(p, 'x');
    expect(ps.map(s => s.id)).toEqual(['cortar', 'quadro', 'prateleiras', 'tampo', 'conferir']);
    expect(ps[1].materiais).toContain('4 × Pé: 5 × 5 × 87,5 cm');
    expect(ps[1].materiais.join()).toContain('5 × 80 mm: 32');
    expect(ps.at(-1)!.vista!.antes).toHaveLength(16);
  });

  it('kit da Embrapa: ordem, flanges, cortes de cano e joelhos', () => {
    const p = kitDeAquaponia(projetoCom()) as any, S: Projeto = p.projeto ?? p, nomes = ordemDeMontagem(S).map(o => o.type);
    expect(nomes.indexOf('caixad')).toBeLessThan(nomes.indexOf('cano'));
    expect(nomes.indexOf('cano')).toBeLessThan(nomes.indexOf('bomba'));
    const cano = S.objs.find(o => o.type === 'cano')!, dec = S.objs.find(o => o['func'] === 'decant')!;
    expect(passos(S, cano.id)[1].materiais.join()).toContain('Joelho de 90° de 40 mm: 2');
    expect(passos(S, dec.id).map(s => s.id)).toEqual(['posicionar', 'furar', 'decantador', 'testar']);
    expect(ferramentasDoProjeto(S)).toContain('Arco de serra ou tesoura para PVC');
  });

  it('chuveiros, timer, cano longo e a ordem de quem apoia', () => {
    const p = projetoCom(peca('a', 'aquario', { apoio: 'b' }), peca('b', 'bancada'), peca('t', 'tambor', { x: 200 }), peca('c', 'cano', { de: 't', para: 'b' }),
      peca('s', 'chuveiro', { cano: 'c', forma: 'furado' }), peca('r', 'chuveiro', { cano: 'c' }), peca('m', 'timer', { cano: 'c' }));
    p.cfg.pb = 50;
    expect(ordemDeMontagem(p).map(o => o.id).slice(0, 2)).toEqual(['b', 't']);
    expect(passos(p, 'c')[1].materiais.join()).toContain('Luva');
    expect(passos(p, 's')[0].id).toBe('furar');
    expect(passos(p, 'r')[0].id).toBe('crivo');
  });
});
