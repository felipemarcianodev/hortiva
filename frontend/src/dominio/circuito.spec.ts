import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { circuitoDaAgua, resumoDoCircuito, textoDoMotivo } from './circuito';
import { example } from './constantes';
import { carregarProjeto } from './carga';
import { acaoDoEditor, kitDeAquaponia, kitDeFiltro } from './edicao';
import type { Projeto } from './tipos';

const rodar = (p: Projeto) => { const ctx = calcular(p).projeto; return { ctx, c: circuitoDaAgua(ctx) }; };
const motivos = (p: Projeto) => Object.fromEntries(rodar(p).c.trechos.map(t => [t.pecaId, t.motivo ?? 'corre']));
const sem = (p: Projeto, tipo: string): Projeto => acaoDoEditor(p, p.objs.find(o => o.type === tipo)!.id, 'del').projeto;

describe('circuito da água', () => {
  it('o exemplo corre do tambor ao jardim e volta com a mesma vazão', () => {
    const { ctx, c } = rodar(carregarProjeto(example()));
    expect(c.trechos.map(t => [t.pecaId, t.motivo])).toEqual([['o5', undefined], ['o6', undefined]]);
    expect(c.trechos[0].vazao).toBeCloseTo(c.trechos[1].vazao, 6);
    expect(c.trechos[1].vazao).toBeLessThan(3000);
    expect(resumoDoCircuito(ctx, c)).toMatch(/^Água correndo, com até [\d.]+ L\/h\.$/);
  });

  it('a recirculação da Embrapa corre inteira', () => {
    const { c } = rodar(kitDeAquaponia(projetoCom()));
    expect(c.trechos).toHaveLength(4);
    expect(c.trechos.every(t => t.vazao > 0)).toBe(true);
  });

  it.each(['vertical', 'horizontal'] as const)('filtro %s: todos os trechos correm com a mesma vazão; sem a bomba, tudo para', arranjo => {
    const p = calcular(kitDeFiltro(projetoCom(), arranjo)).projeto, { c } = rodar(p);
    expect(c.trechos).toHaveLength(5);
    const q = c.trechos[0].vazao;
    expect(q).toBeGreaterThan(100);
    c.trechos.forEach(t => expect(t.vazao).toBeCloseTo(q, 6));
    expect(c.trechos.filter(t => t.tipo === 'pingo')).toHaveLength(arranjo === 'vertical' ? 3 : 0);
    const { ctx, c: parado } = rodar(sem(p, 'bomba'));
    expect(parado.trechos.every(t => t.vazao === 0)).toBe(true);
    expect(resumoDoCircuito(ctx, parado)).toMatch(/^Água parada\. .* precisa de uma bomba dentro de /);
  });

  it('o pingo desce da bandeja até o recheio ou a água da peça de baixo', () => {
    const { c } = rodar(projetoCom(peca('t', 'tanque'), peca('a', 'sementeira', { apoio: 't' }), peca('b', 'sementeira', { apoio: 'a' })));
    expect(c.trechos.map(t => t.pts.map(p => p[1]))).toEqual([[30, 24], [48, 39]]);
    expect(c.trechos.every(t => t.motivo === 'sem-agua')).toBe(true);
  });
});

describe('circuito da água: trechos parados', () => {
  const T = peca('t', 'tanque', { H: 40, x: 10, z: 10 }), A = peca('a', 'aquario', { x: 200, z: 20, y: 60 });
  const ida = peca('k', 'cano', { de: 't', para: 'a', dm: 20, name: 'Ida' }), B = (vz = 1500) => peca('q', 'bomba', { em: 't', vz });

  it('sem ligação, sem bomba, bomba fraca e circuito aberto', () => {
    expect(motivos(projetoCom(T, peca('k', 'cano', { de: 't' })))).toEqual({ k: 'sem-ligacao' });
    expect(motivos(projetoCom(T, A, ida))).toEqual({ k: 'sem-bomba' });
    expect(motivos(projetoCom(T, A, ida, B(300)))).toEqual({ k: 'bomba-fraca' });
    expect(motivos(projetoCom(T, A, ida, B()))).toEqual({ k: 'aberto' });
    expect(motivos(projetoCom(T, A, ida, B(), peca('v', 'cano', { de: 'a', para: 't', saida: 'topo' })))).toEqual({ k: 'corre', v: 'corre' });
  });

  it('regar um canteiro não precisa voltar: a terra consome a água', () => {
    expect(motivos(projetoCom(T, peca('c', 'caixa', { x: 10, z: 100 }), peca('k', 'cano', { de: 't', para: 'c' }), B()))).toEqual({ k: 'corre' });
  });

  it('a bomba divide a vazão entre os canos dela e a bandeja divide entre as saídas', () => {
    const c1 = peca('c1', 'caixa', { x: 10, z: 100 }), um = rodar(projetoCom(T, c1, peca('k', 'cano', { de: 't', para: 'c1' }), B())).c.trechos[0].vazao;
    const dois = rodar(projetoCom(T, c1, peca('k', 'cano', { de: 't', para: 'c1' }), peca('k2', 'cano', { de: 't', para: 'c1' }), B())).c;
    expect(dois.trechos.map(t => t.vazao)).toEqual([um / 2, um / 2]);
    expect(dois.chega['c1']).toBeCloseTo(um, 9);
  });

  it('textos dos motivos e do resumo', () => {
    const texto = (p: Projeto): string => { const { ctx, c } = rodar(p); return textoDoMotivo(ctx, c.trechos[0]); };
    expect(texto(projetoCom(T, peca('k', 'cano', { de: 't', name: 'Ida' })))).toBe('Ida está sem saída ou sem chegada.');
    expect(texto(projetoCom(T, A, ida, B(300)))).toBe('Ida: a bomba de 300 L/h não vence a altura.');
    expect(texto(projetoCom(T, A, ida, B()))).toContain('Feche o circuito');
    expect(texto(projetoCom(peca('t', 'tanque'), peca('a', 'sementeira', { apoio: 't', name: 'Lã' })))).toBe('Lã: não chega água em Lã.');
    const vazio = rodar(projetoCom());
    expect(resumoDoCircuito(vazio.ctx, vazio.c)).toContain('Ainda não há canos');
    const parte = rodar(projetoCom(T, peca('c', 'caixa', { x: 10, z: 100 }), peca('k', 'cano', { de: 't', para: 'c' }), B(), peca('z', 'cano', { name: 'Solto' })));
    expect(resumoDoCircuito(parte.ctx, parte.c)).toBe('Uma parte da água está parada. Solto está sem saída ou sem chegada.');
    expect(textoDoMotivo(parte.ctx, parte.c.trechos[0])).toBe('');
  });

  it('avisos: circuito aberto e vazão acima do filtro só com as peças novas', () => {
    const textos = (p: Projeto): string[] => calcular(p).avisos.map(a => a.texto);
    expect(textos(projetoCom(T, A, ida, B())).some(x => x.includes('não volta'))).toBe(true);
    expect(textos(projetoCom(peca('t', 'aquario', { x: 10, z: 10 }), A, ida, B())).some(x => x.includes('não volta'))).toBe(false);
    const filtro = projetoCom(T, peca('a', 'sementeira', { apoio: 't', L: 30, W: 20 }), ida, B(4000));
    expect(textos(filtro).some(x => x.includes('deixa passar uns 240 L/h'))).toBe(true);
  });
});
