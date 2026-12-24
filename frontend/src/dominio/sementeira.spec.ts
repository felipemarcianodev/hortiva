import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { peso, vazaoNaAltura, vol } from './calculos';
import { route } from './canos';
import { itensDeCompra } from './compras';
import { ALLOW } from './constantes';
import { acaoDoEditor, adicionarPeloBotao, colocarEm, kitDeFiltro, opcoesDoMenuDaPeca } from './edicao';
import { box } from './geometria';
import { parts } from './partes';
import { aguaRetida, capacidadeDeVazao, medidasDaSementeira, pesoDaSementeira, pingaEm, recebeAgua, temAguaLivre, temSaida } from './sementeira';

const s = (id: string, extra: Record<string, unknown> = {}): any => peca(id, 'sementeira', extra);
const textos = (...ps: any[]): string[] => calcular(projetoCom(...ps)).avisos.map(a => a.texto);

describe('sementeira: água, peso e vazão', () => {
  it('60 × 40 com 9 cm de lã: 19 L de água, peso molhado e 960 L/h', () => {
    expect(aguaRetida(s('a'))).toBeCloseTo(21.6 * 0.9, 9);
    expect(vol(s('a'))).toBeCloseTo(19.44, 9);
    expect(pesoDaSementeira(s('a'))).toBeCloseTo(43.2 * 0.04 + 21.6 * 0.03 + 19.44, 9);
    expect(capacidadeDeVazao(s('a'))).toBeCloseTo(960, 9);
  });

  it('vazia guarda só água e não limita a vazão; recheio desconhecido conta como vazia', () => {
    expect(aguaRetida(s('a', { recheio: 'vazia' }))).toBeCloseTo(21.6, 9);
    expect(capacidadeDeVazao(s('a', { recheio: 'vazia' }))).toBe(Infinity);
    expect(temAguaLivre(s('a', { recheio: 'xyz' }))).toBe(true);
    expect(temAguaLivre(s('a', { recheio: 'pedras' }))).toBe(false);
  });

  it('o recheio nunca passa da altura da bandeja e campo vazio usa o padrão', () => {
    expect(medidasDaSementeira(s('a', { H: 10, camada: 30 })).camada).toBe(10);
    expect(medidasDaSementeira(s('a', { L: '', W: null, H: undefined, camada: 'x' }))).toEqual({ L: 60, W: 40, H: 18, camada: 9 });
  });

  it('partes: a bandeja translúcida e o recheio, ou a água; sem recheio com altura zero', () => {
    const p = projetoCom(s('a'), s('b', { recheio: 'vazia' }), s('c', { camada: 0 }));
    expect(parts(p, p.objs[0]).map(x => x.k)).toEqual([...Array(5).fill('bandeja'), 'recheio']);
    expect(parts(p, p.objs[1]).at(-1)!.k).toBe('agua');
    expect(parts(p, p.objs[2])).toHaveLength(5);
  });

  it('a bomba perde vazão com a altura, em linha reta', () => {
    expect(vazaoNaAltura(1000, 0)).toBe(1000);
    expect(vazaoNaAltura(1000, 0.85)).toBeCloseTo(500, 9);
    expect(vazaoNaAltura(1000, 5)).toBe(0);
  });
});

describe('sementeira: de onde vem e para onde vai a água', () => {
  it('sem cano, pinga na peça de baixo; com cano, a água sai por ele', () => {
    const p = projetoCom(peca('t', 'tanque'), s('a', { apoio: 't' }), s('b', { apoio: 'a' }), peca('m', 'bancada'), s('c', { apoio: 'm' }));
    const [t, a, b, , c] = p.objs;
    expect(pingaEm(p, a)).toBe(t);
    expect(pingaEm(p, b)).toBe(a);
    expect(pingaEm(p, c)).toBeUndefined();
    expect(pingaEm(p, t)).toBeUndefined();
    expect([recebeAgua(p, a), recebeAgua(p, b), temSaida(p, b), temSaida(p, c)]).toEqual([true, false, true, false]);
    const q = projetoCom(s('a'), s('b', { apoio: 'a' }), peca('k', 'cano', { de: 'b', para: 'a' }));
    expect(pingaEm(q, q.objs[1])).toBeUndefined();
    expect(temSaida(q, q.objs[1])).toBe(true);
  });

  it('avisos: sem saída, recheio até a borda, bomba no recheio e bancada sobrecarregada', () => {
    const cano = peca('k', 'cano', { de: 't', para: 'a', saida: 'topo' }), alto = peca('t', 'aquario', { y: 100 });
    expect(textos(alto, s('a', { x: 100, z: 60 }), cano).some(x => x.includes('vai transbordar'))).toBe(true);
    expect(textos(s('a'))).toEqual([]);
    expect(textos(s('a', { camada: 17 }))).toEqual([expect.stringContaining('3 cm livres')]);
    expect(textos(s('a'), peca('q', 'bomba', { em: 'a' }))).toEqual([expect.stringContaining('a bomba entope')]);
    expect(textos(s('a', { recheio: 'vazia' }), peca('q', 'bomba', { em: 'a' }))).toEqual([]);
    expect(textos(peca('m', 'bancada', { L: 290, W: 40 }), s('a', { apoio: 'm', L: 280, H: 40, camada: 30, recheio: 'pedras' })).some(x => x.includes('a madeira aguenta'))).toBe(true);
  });
});

describe('sementeira: edição e compras', () => {
  it('empilha uma na outra, com a altura e o peso somados', () => {
    let p = colocarEm(projetoCom(s('a')), 'sementeira', 'a').projeto;
    p = calcular(colocarEm(p, 'sementeira', p.objs[1].id).projeto).projeto;
    expect(p.objs.map(o => o.y)).toEqual([0, 18, 36]);
    expect(peso(p, p.objs[0])).toBeCloseTo(3 * pesoDaSementeira(p.objs[0]), 9);
    expect(ALLOW.bancada.recebe).toContain('sementeira');
    expect(opcoesDoMenuDaPeca(p, 'a')!.itens.map(i => i.rotulo)).toEqual(expect.arrayContaining(['Recheio', 'Altura do recheio']));
  });

  it('a pilha de cinco níveis se acerta quando a peça de baixo sobe', () => {
    const p = projetoCom(s('e', { apoio: 'd' }), s('d', { apoio: 'c' }), s('c', { apoio: 'b' }), s('b', { apoio: 'a' }), s('a', { apoio: 'm' }), peca('m', 'bancada', { H: 50 }));
    expect(calcular(p).projeto.objs.map(o => o.y)).toEqual([122, 104, 86, 68, 50, 0]);
  });

  it('a bomba nova vai para a bandeja vazia, nunca para a que tem recheio', () => {
    expect(adicionarPeloBotao(projetoCom(s('a')), 'bomba', 'a').aviso).toContain('Adicione antes');
    expect(adicionarPeloBotao(projetoCom(s('a'), s('b', { recheio: 'vazia' })), 'bomba', 'a').projeto.objs[2]).toMatchObject({ em: 'b' });
  });

  it('compras: bandejas por medida e os recheios somados', () => {
    const it = itensDeCompra(calcular(projetoCom(s('a'), s('b'), s('c', { recheio: 'argila' }), s('d', { recheio: 'pedras', H: 20 }))));
    const q = (k: string) => it.find(i => i.key === k)?.qty;
    expect(q('sementeira|60x40x18')).toBe(3);
    expect(q('sementeira|60x40x20')).toBe(1);
    expect([q('lafiltro'), q('argila'), q('pedras')]).toEqual([2, 1, 3]);
  });
});

describe('montagem pronta do filtro', () => {
  it.each(['vertical', 'horizontal'] as const)('%s no projeto vazio: tanque novo, quatro bandejas e uma bomba, sem avisos', arranjo => {
    const r = calcular(kitDeFiltro(projetoCom(), arranjo)), objs = r.projeto.objs;
    expect(r.avisos.map(a => a.texto)).toEqual([]);
    expect(objs.filter(o => o.type === 'tanque')).toHaveLength(1);
    expect(objs.filter(o => o.type === 'sementeira')).toHaveLength(4);
    expect(objs.filter(o => o.type === 'bomba')).toHaveLength(1);
    expect(r.pipes.filter(p => p.r!.needPump)).toHaveLength(1);
  });

  it.each(['vertical', 'horizontal'] as const)('%s com o tanque baixo: filtro na bancada, bomba no tanque e a volta desce sozinha', arranjo => {
    const r = calcular(kitDeFiltro(projetoCom(peca('t', 'tanque', { x: 10, z: 20, H: 20, folga: 2 })), arranjo)), objs = r.projeto.objs;
    expect(r.avisos.map(a => a.texto)).toEqual([expect.stringContaining('de profundidade')]);
    expect(objs.filter(o => o.type === 'sementeira').map(o => o.recheio)).toEqual(['vazia', 'argila', 'la', 'la']);
    expect(objs.filter(o => o.type === 'bancada')).toHaveLength(arranjo === 'vertical' ? 1 : 2);
    expect(objs.find(o => o.type === 'bomba')!.em).toBe(objs.find(o => o.type === 'tanque')!.id);
    expect(r.projeto.sel).toBe(objs.find(o => o.type === 'tanque')!.id);
    const comBomba = r.pipes.filter(p => p.r!.needPump).map(p => p.o.name);
    expect(comBomba).toEqual(['Tanque para o filtro']);
  });

  it.each(['vertical', 'horizontal'] as const)('%s com o tanque alto: a água desce até o filtro e a bomba fica no reservatório', arranjo => {
    const p0 = projetoCom(peca('m', 'bancada', { L: 150, H: 100, x: 10, z: 10 }), peca('t', 'tanque', { apoio: 'm', x: 16, z: 11, y: 100, H: 33 }));
    const r = calcular(kitDeFiltro(p0, arranjo, 't')), objs = r.projeto.objs;
    expect(r.avisos.map(a => a.texto)).toEqual([]);
    expect(objs.filter(o => o.type === 'bancada')).toHaveLength(1);
    expect(objs.find(o => o.type === 'bomba')!.em).toBe(objs.find(o => o.name === 'Reservatório do filtro')!.id);
    expect(r.pipes.filter(p => p.r!.needPump).map(p => p.o.name)).toEqual(['Volta ao tanque']);
  });

  it('escolhe o lado livre do tanque e reforça a bomba que já existe em vez de pôr outra', () => {
    const p0 = projetoCom(peca('t', 'tanque', { x: 150, z: 20, H: 40 }), peca('q', 'bomba', { em: 't', vz: 300 }), peca('b', 'tambor', { x: 200, z: 90 }));
    const p = calcular(kitDeFiltro(p0, 'vertical')).projeto, t = box(p, p.objs[0]), m = box(p, p.objs.find(o => o.type === 'bancada')!);
    expect(m.x0 + m.w).toBeLessThanOrEqual(t.x0);
    expect(p.objs.filter(o => o.type === 'bomba')).toHaveLength(1);
    expect(p.objs[1].vz).toBeGreaterThan(300);
    const h = calcular(kitDeFiltro(projetoCom(peca('t', 'tanque', { x: 150, z: 20, H: 40, L: 60 })), 'horizontal')).projeto;
    expect(h.objs.filter(o => o.type === 'cano').every(o => route(h, o))).toBe(true);
  });

  it('sem lugar em volta do tanque, põe à direita e o aviso de limites aparece', () => {
    const r = calcular(kitDeFiltro(projetoCom(peca('t', 'tanque', { L: 280, W: 180, x: 10, z: 10, H: 40 })), 'vertical'));
    expect(r.avisos.some(a => a.texto.includes('passa dos limites'))).toBe(true);
    expect(acaoDoEditor(r.projeto, 't', 'del').projeto.objs.some(o => o.type === 'bomba')).toBe(false);
  });
});
