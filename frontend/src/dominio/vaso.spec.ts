import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { litrosDoVaso, peso, pesoDoVasoVazio, pesoProprio, rodInfo } from './calculos';
import { itensDeCompra } from './compras';
import { ALLOW, FIELDS, TYPES } from './constantes';
import { acaoDoEditor, adicionarPeloBotao, colocarEm, opcoesDoMenuDaPeca } from './edicao';
import { box, fp, height, medidasDoVaso } from './geometria';
import { parts } from './partes';

const v = (extra: Record<string, unknown> = {}): any => peca('v1', 'vaso', extra);

describe('vaso: medidas, terra e peso', () => {
  it('redondo usa o diâmetro e a altura; a garrafa PET tem medidas fixas', () => {
    expect(medidasDoVaso(v({ D: 40, A: 30 }))).toEqual([40, 30]);
    expect(medidasDoVaso(v({ formato: 'pet', D: 80, A: 80 }))).toEqual([10, 18]);
    expect(medidasDoVaso(v({ D: '', A: 0 }))).toEqual([30, 25]);
    expect(medidasDoVaso(v({ D: 2, A: 3 }))).toEqual([5, 5]);
  });

  it('litros de terra: 85% do volume, redondo pela área do círculo e quadrado pelo lado ao quadrado', () => {
    expect(litrosDoVaso(v({ D: 30, A: 25 }))).toBeCloseTo(Math.PI * 15 ** 2 * 25 * 0.85 / 1000, 9);
    expect(litrosDoVaso(v({ formato: 'quadrado', D: 30, A: 25 }))).toBeCloseTo(30 * 30 * 25 * 0.85 / 1000, 9);
    expect(litrosDoVaso(v({ formato: 'pet' }))).toBe(1.2);
  });

  it('vaso vazio pesa conforme o material; material desconhecido conta como plástico', () => {
    const vol = Math.PI * 15 ** 2 * 25 / 1000;
    expect(pesoDoVasoVazio(v({ mat: 'ceramica' }))).toBeCloseTo(vol * 0.5, 9);
    expect(pesoDoVasoVazio(v({ mat: 'cimento' }))).toBeCloseTo(vol * 1.2, 9);
    expect(pesoDoVasoVazio(v({ mat: 'xyz' }))).toBeCloseTo(vol * 0.03, 9);
    expect(pesoDoVasoVazio(v({ formato: 'pet' }))).toBe(0.05);
  });

  it('peso próprio = terra molhada (1,3 kg/L) + vaso vazio, sem madeira', () => {
    const p = projetoCom(v({ mat: 'ceramica' }));
    const o = p.objs[0];
    expect(pesoProprio(p, o)).toBeCloseTo(litrosDoVaso(o) * 1.3 + pesoDoVasoVazio(o), 9);
  });
});

describe('vaso: geometria e partes', () => {
  it('pegada e altura vêm das medidas do vaso', () => {
    const p = projetoCom(v({ D: 40, A: 30, x: 10, z: 20 }));
    expect(fp(p, p.objs[0])).toEqual([40, 40]);
    expect(height(p, p.objs[0])).toBe(30);
    expect(box(p, p.objs[0])).toMatchObject({ cx: 30, cz: 40, y1: 30 });
  });

  it('partes: o vaso e a terra, sem tábua nem caibro', () => {
    const p = projetoCom(v({ formato: 'quadrado', mat: 'cimento' }));
    const ps = parts(p, p.objs[0]);
    expect(ps.map(x => x.k)).toEqual(['vaso', 'terra']);
    expect(ps[0]).toMatchObject({ formato: 'quadrado', mat: 'cimento', size: [30, 25, 30] });
  });

  it('não tem rodízios nem campo de rodízios', () => {
    expect(FIELDS.vaso.some(f => f[0] === 'rod')).toBe(false);
    expect(TYPES.vaso.label).toBe('Vaso');
    expect(TYPES.caixa.label).toBe('Canteiro');
  });
});

describe('vaso: cálculo e compras', () => {
  it('a terra do vaso soma no total de terra e o vaso entra na lista agrupado', () => {
    const p = projetoCom(
      v({ id: 'v1', D: 30, mat: 'plastico' }), peca('v2', 'vaso', { D: 30, mat: 'plastico', name: 'Manjericão' }),
      peca('v3', 'vaso', { formato: 'quadrado', D: 40, mat: 'ceramica' }), peca('v4', 'vaso', { formato: 'pet' }),
    );
    const r = calcular(p);
    expect(r.lit).toBeCloseTo(p.objs.reduce((s, o) => s + litrosDoVaso(o), 0), 9);
    const it = itensDeCompra(r);
    expect(it.find(i => i.key === 'vaso|redondo|30|plastico')).toMatchObject({ name: 'Vaso redondo de plástico de 30 cm', qty: 2, detail: 'Vaso, Manjericão' });
    expect(it.find(i => i.key === 'vaso|quadrado|40|ceramica')).toMatchObject({ name: 'Vaso quadrado de cerâmica de 40 cm', qty: 1 });
    expect(it.find(i => i.key === 'vaso|pet')).toMatchObject({ name: 'Garrafa PET de 2 L para vaso', qty: 1 });
    expect(it.find(i => i.key === 'terra')).toBeDefined();
    expect(r.tb).toHaveLength(0);
    expect(r.cb).toHaveLength(0);
  });

  it('apoiado numa bancada com rodízios, o peso do vaso entra na carga dos rodízios', () => {
    const p = projetoCom(peca('b1', 'bancada', { rod: 'gel50', nrod: 4 }), v({ apoio: 'b1', mat: 'cimento', D: 50, A: 50 }));
    const r = calcular(p), b = r.projeto.objs[0], o = r.projeto.objs[1];
    expect(o.y).toBe(b.H + 6.5);
    expect(peso(r.projeto, b)).toBeCloseTo(pesoProprio(r.projeto, b) + pesoProprio(r.projeto, o), 9);
    expect(rodInfo(r.projeto, b)!.kg).toBeCloseTo(peso(r.projeto, b), 9);
  });

  it('vaso fora do cômodo gera o aviso de limites', () => {
    const r = calcular(projetoCom(v({ x: 290 })));
    expect(r.avisos.map(a => a.texto)).toContain('Vaso passa dos limites do cômodo.');
  });
});

describe('vaso: encaixe e edição', () => {
  it('fica no piso ou sobre outra peça; canteiro, bancada e estante recebem vaso', () => {
    expect(ALLOW.vaso).toEqual({ fica: ['piso', 'sobre'], recebe: ['luz'] });
    for (const t of ['caixa', 'bancada', 'estante'] as const) expect(ALLOW[t].recebe).toContain('vaso');
  });

  it('botão Vaso acrescenta o vaso com os padrões e "Vaso em cima" apoia no nível de cima', () => {
    const a = adicionarPeloBotao(projetoCom(), 'vaso').projeto;
    expect(a.objs[0]).toMatchObject({ type: 'vaso', formato: 'redondo', D: 30, A: 25, mat: 'plastico' });
    const e = colocarEm(projetoCom(peca('e1', 'estante', { andares: 3 })), 'vaso', 'e1').projeto;
    expect(e.objs[1]).toMatchObject({ type: 'vaso', apoio: 'e1', apoioN: 2 });
  });

  it('menu do vaso: formato, tamanho e material; a garrafa PET esconde tamanho e material', () => {
    const rot = (extra: Record<string, unknown>) => opcoesDoMenuDaPeca(projetoCom(v(extra)), 'v1')!.itens.map(i => i.rotulo);
    expect(rot({})).toEqual(expect.arrayContaining(['Formato', 'Diâmetro ou lado', 'Material']));
    expect(rot({ formato: 'pet' })).not.toContain('Material');
    expect(rot({ formato: 'pet' })).not.toContain('Diâmetro ou lado');
  });

  it('"Transformar em vaso" troca o canteiro pelo vaso, com o menor lado, a altura, o apoio e o status', () => {
    const p = projetoCom(
      peca('b1', 'bancada'), peca('c1', 'caixa', { name: 'Vaso da varanda', L: 40, W: 35, H: 30, apoio: 'b1', apoioN: 0, st: 3 }),
      peca('a1', 'arco', { host: 'c1' }), peca('l1', 'luz', { sobre: 'c1' }),
    );
    const r = acaoDoEditor(p, 'c1', 'vaso').projeto;
    const o: any = r.objs.find(x => x.id === 'c1');
    expect(o).toMatchObject({ type: 'vaso', name: 'Vaso da varanda', D: 35, A: 30, apoio: 'b1', apoioN: 0, st: 3, formato: 'redondo', mat: 'plastico' });
    expect(o.L).toBeUndefined();
    expect(r.objs.some(x => x.id === 'a1')).toBe(false);
    expect(r.objs.find(x => x.id === 'l1')).toMatchObject({ sobre: 'c1' });
    expect(r.sel).toBe('c1');
    expect(acaoDoEditor(r, 'c1', 'vaso').projeto).toBe(r);
  });
});
