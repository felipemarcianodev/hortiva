import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { peso, vazaoDaBomba } from './calculos';
import { circuitoDaAgua } from './circuito';
import { itensDeCompra } from './compras';
import { kitDeFiltro } from './edicao';
import { aguasDe, box } from './geometria';
import { passosDaMontagem } from './montagem';
import { parts } from './partes';
import { fatorDoFormato, litrosDaSementeira } from './sementeira';

const j = (id: string, extra: Record<string, unknown> = {}): any => peca(id, 'sementeira', { L: 47.5, W: 17.5, H: 15.5, forma: 'jardineira', recheio: 'partes', camada: 9, ...extra });

describe('jardineira', () => {
  it('cabem os 8,5 L do anúncio; a bandeja continua reta', () => {
    expect(Math.abs(litrosDaSementeira(j('a')) - 8.5)).toBeLessThan(0.1);
    expect(fatorDoFormato(peca('b', 'sementeira') as any)).toBe(1);
  });
  it('partes: fundo, pés, 4 degraus, divisórias e os três recheios até a altura da camada', () => {
    const p = projetoCom(j('a'), j('b', { recheio: 'vazia', camada: 2 }), j('c', { recheio: 'argila' })), a = parts(p, p.objs[0]);
    expect(a.filter(x => x.k === 'bandeja')).toHaveLength(20);
    expect(a.filter(x => x.k === 'divisoria')).toHaveLength(2);
    expect(new Set(a.filter(x => x.k === 'recheio').map(x => x['recheio']))).toEqual(new Set(['la', 'argila', 'midia']));
    expect(a.filter(x => x['recheio'] === 'argila').reduce((t, x) => t + x.size![1], 0)).toBeCloseTo(9 - 0.6, 9);
    expect(parts(p, p.objs[1]).filter(x => x.k === 'agua')).toHaveLength(1);
    expect(parts(p, p.objs[2]).some(x => x.k === 'divisoria')).toBe(false);
  });
  it('as ripas levantam a jardineira; em tanque comprido, atravessam o lado menor', () => {
    const p = calcular(projetoCom(peca('t', 'tanque', { L: 50, W: 50, H: 50 }), j('a', { apoio: 't', ripas: true }), peca('u', 'tanque', { L: 138, W: 48, H: 30, x: 60, z: 100 }), j('b', { apoio: 'u', ripas: true }), j('c', { ripas: true, rot: 90 }))).projeto;
    const r = (i: number) => parts(p, p.objs[i]).filter(x => x.name === 'Ripa de apoio').map(x => x.len);
    expect(box(p, p.objs[1]).y1).toBeCloseTo(50 + 2.5 + 15.5, 9);
    expect([r(1), r(3), r(4)]).toEqual([[50, 50], [48, 48], [47.5, 47.5]]);
  });
});

describe('registro da bomba', () => {
  it('fecha a vazão em %, e vazio vale aberto', () => {
    const b = (reg: unknown): any => ({ vz: 1000, reg });
    expect([vazaoDaBomba(b(''), 0), vazaoDaBomba(b(undefined), 0), vazaoDaBomba(b(25), 0), vazaoDaBomba(b(500), 0)]).toEqual([1000, 1000, 250, 1000]);
  });
});

describe('kit do filtro de jardineira em 3 partes', () => {
  const tanque = (extra = {}) => peca('t', 'tanque', { L: 50, W: 50, H: 50, x: 100, z: 60, ...extra });
  it.each([['sem tanque', []], ['quadrado', [tanque()]], ['comprido', [tanque({ L: 138, W: 48, H: 30 })]], ['girado', [tanque({ L: 138, W: 48, H: 30, rot: 90, z: 10 })]],
    ['aquário', [peca('t', 'aquario', { vol: 100, L: 80, W: 35, H: 36, x: 50, z: 50 })]], ['bloco de 2', [tanque({ L: 120, W: 50, ntq: 2 })]]])('%s: água correndo, sem avisos, saindo e voltando dentro do tanque', (_, ps) => {
    const r = calcular(kitDeFiltro(projetoCom(...ps as any), 'jardineira', 't')), S = r.projeto, c = circuitoDaAgua(S), t = S.objs[0], v = aguasDe(S, t)[0];
    // O kit não acrescenta aviso: só sobra o que o tanque sozinho já tinha (água rasa no de 30 cm).
    expect(r.avisos.map(a => a.texto)).toEqual(ps.length ? calcular(projetoCom(...ps as any)).avisos.map(a => a.texto) : []);
    expect(c.trechos).toHaveLength(2);
    expect(c.trechos.every(x => x.vazao > 150 && x.vazao < 250)).toBe(true);
    const dentro = (q: number[]): boolean => Math.abs(q[0] - v.cx) <= v.mx && Math.abs(q[2] - v.cz) <= v.mz;
    expect(dentro(r.pipes[0].r!.ends.a) && dentro(r.pipes[1].r!.ends.b)).toBe(true);
    // A subida não atravessa a jardineira e a volta desce reta.
    const J = box(S, S.objs.find(o => o.type === 'sementeira')!), a = r.pipes[0].r!.ends.a;
    expect(a[0] > J.x0 && a[0] < J.x0 + J.w && a[2] > J.z0 && a[2] < J.z0 + J.d).toBe(false);
    expect(r.pipes[1].r!.segs).toHaveLength(1);
    expect(peso(S, S.objs.find(o => o.type === 'sementeira')!)).toBeLessThan(10);
  });
  it('aproveita a bomba que já está no tanque', () => {
    const S = kitDeFiltro(projetoCom(tanque(), peca('b', 'bomba', { em: 't', vz: 2000 })), 'jardineira', 't');
    expect(S.objs.filter(o => o.type === 'bomba')).toHaveLength(1);
    expect(S.objs[1].reg).toBeGreaterThan(0);
  });
  it('lista de compras e passo a passo', () => {
    const r = calcular(kitDeFiltro(projetoCom(tanque()), 'jardineira', 't')), it = itensDeCompra(r), q = (k: string) => it.find(i => i.key.startsWith(k))?.qty;
    expect(['jardineira|', 'divisoria', 'tampao', 'siliconeaq', 'midiabio', 'argila', 'lafiltro', 'madeira|'].map(q)).toEqual([1, 2, 1, 1, 2, 1, 1, 1]);
    const t = JSON.stringify(passosDaMontagem(r.projeto, r.projeto.objs.find(o => o.type === 'sementeira')!));
    ['duas ripas', 'flange de 25 mm', '24 horas', 'Primeira, a 16 cm', 'polipropileno', 'manta, argila e mídia'].forEach(x => expect(t).toContain(x));
  });
  it('jardineira de um recheio só: furos que pingam, ou tampados quando há cano', () => {
    const p = projetoCom(j('a', { recheio: 'midia' }), j('b', { recheio: 'argila' }), peca('t', 'tanque'), peca('c', 'cano', { de: 'b', para: 't', dm: 32 })), t = (i: number) => JSON.stringify(passosDaMontagem(p, p.objs[i]));
    expect(t(0)).toContain('Abra os furos de drenagem');
    expect(t(1)).toContain('tampão de borracha');
  });
});
