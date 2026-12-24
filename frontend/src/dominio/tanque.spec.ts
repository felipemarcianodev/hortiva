import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { cargasDosNiveis, minFlow, peso, pesoProprio, vol } from './calculos';
import { itensDeCompra } from './compras';
import { ALLOW } from './constantes';
import { acaoDoEditor, adicionarPeloBotao, alterarCampo, kitDeAquaponia, opcoesDoMenuDaPeca } from './edicao';
import { parts } from './partes';
import { espessuraMinima, litrosAteABorda, litrosDeMassa, litrosUteis, materiaisDoTanque, medidasDoTanque, pesoDoTanqueVazio, tabuasDoMolde } from './tanque';

const t = (extra: Record<string, unknown> = {}): any => peca('t1', 'tanque', extra);
const textos = (...ps: any[]): string[] => calcular(projetoCom(...ps)).avisos.map(a => a.texto);

describe('tanque de cimento: medidas, litros e peso', () => {
  it('138 × 48 × 30 cm por fora, com 3 cm de parede: 150 L até a borda e 122 L com a folga', () => {
    expect(medidasDoTanque(t())).toEqual({ L: 138, W: 48, H: 30, e: 3, li: 132, wi: 42, hi: 27, agua: 22 });
    expect(litrosAteABorda(t())).toBeCloseTo(149.688, 6);
    expect(litrosUteis(t())).toBeCloseTo(121.968, 6);
    expect(vol(t())).toBeCloseTo(121.968, 6);
    expect(minFlow(t())).toBe(122);
  });

  it('campo vazio usa o padrão; medida impossível não dá volume negativo', () => {
    expect(medidasDoTanque(t({ L: '', W: undefined, H: null, esp: '', folga: 'x' }))).toEqual(medidasDoTanque(t()));
    expect(litrosUteis(t({ esp: 40 }))).toBe(0);
  });

  it('peso vazio pela massa; o peso próprio soma a água', () => {
    expect(litrosDeMassa(t())).toBeCloseTo(198.72 - 149.688, 6);
    expect(pesoDoTanqueVazio(t())).toBeCloseTo(49.032 * 2.1, 6);
    expect(pesoDoTanqueVazio(t({ massa: 'leve' }))).toBeCloseTo(49.032 * 1.3, 6);
    expect(pesoDoTanqueVazio(t({ massa: 'xyz' }))).toBeCloseTo(49.032 * 2.1, 6);
    const p = projetoCom(t());
    expect(pesoProprio(p, p.objs[0])).toBeCloseTo(121.968 + 49.032 * 2.1, 6);
  });

  it('partes: fundo, quatro paredes e a água; sem água quando não há vão', () => {
    const p = projetoCom(t());
    expect(parts(p, p.objs[0]).map(x => x.k)).toEqual(['concreto', 'concreto', 'concreto', 'concreto', 'concreto', 'agua']);
    const q = projetoCom(t({ folga: 50 }));
    expect(parts(q, q.objs[0]).some(x => x.k === 'agua')).toBe(false);
  });
});

describe('tanque de cimento: materiais e molde', () => {
  it('massa comum não leva agregado leve; o contramolde usa uma camada de tela', () => {
    const m = materiaisDoTanque(t()), l = 49.032 * 1.1;
    expect(m.cimento).toBeCloseTo(l * 0.45, 6);
    expect(m.areia).toBeCloseTo(l * 1.05, 6);
    expect(m.leve).toBe(0);
    expect(materiaisDoTanque(t({ metodo: 'contramolde' })).tela).toBeCloseTo(m.tela / 2, 9);
    expect(materiaisDoTanque(t({ massa: 'leve' })).leve).toBeCloseTo(l * 0.6, 6);
  });

  it('lista de compras: materiais somados e tábuas do molde', () => {
    const it = itensDeCompra(calcular(projetoCom(t({ massa: 'leve' }))));
    const q = (k: string) => it.find(i => i.key.startsWith(k))?.qty;
    expect(q('cimento')).toBe(1);
    expect(q('areia')).toBe(2);
    expect(q('leve')).toBe(1);
    expect(q('telatanque')).toBe(4);
    expect(q('impermeabilizante')).toBe(5);
    expect(q('lonamolde')).toBe(2);
    expect(q('moldetabua')).toBe(2);
    expect(it.some(i => i.key.startsWith('tabua|'))).toBe(false);
  });

  it('molde de tábuas: fiadas pela altura e o contramolde por dentro; tábua maior que a barra é dividida', () => {
    const p = projetoCom(t());
    expect(tabuasDoMolde(p, p.objs[0])).toEqual([143, 143, 48, 48]);
    const q = projetoCom(t({ H: 40, metodo: 'contramolde' }));
    expect(tabuasDoMolde(q, q.objs[0])).toHaveLength(16);
    const g = projetoCom(t({ L: 400 }));
    expect(itensDeCompra(calcular(g)).find(i => i.key.startsWith('moldetabua'))!.qty).toBeGreaterThanOrEqual(3);
  });

  it('usar um canteiro como molde copia o vão interno dele e não cobra tábuas do molde', () => {
    const p = alterarCampo(projetoCom(peca('c1', 'caixa', { L: 143, W: 53, H: 32.5 }), t({ L: 10 })), 't1', 'molde', 'c1');
    expect(p.objs[1]).toMatchObject({ molde: 'c1', L: 138, W: 48, H: 30 });
    const r = calcular(p);
    expect(itensDeCompra(r).some(i => i.key.startsWith('moldetabua'))).toBe(false);
    expect(r.avisos.some(a => a.texto.includes('não batem'))).toBe(false);
    expect(calcular(alterarCampo(p, 't1', 'L', '100', 'number')).avisos.some(a => a.texto.includes('não batem'))).toBe(true);
    expect((acaoDoEditor(p, 'c1', 'del').projeto.objs[0] as any).molde).toBe('');
    expect((alterarCampo(p, 't1', 'molde', '').objs[1] as any).L).toBe(138);
  });
});

describe('tanque de cimento: avisos', () => {
  it('água rasa, parede fina, sem espaço, molde sumido e cura conforme o status', () => {
    expect(textos(t())).toEqual([expect.stringContaining('22 cm de profundidade')]);
    expect(textos(t({ H: 50 }))).toEqual([]);
    expect(textos(t({ H: 50, esp: 2 }))).toEqual([expect.stringContaining('pelo menos 2,5 cm')]);
    expect(textos(t({ H: 50, esp: 2.5, massa: 'leve' }))).toEqual([expect.stringContaining('pelo menos 3 cm')]);
    expect(espessuraMinima(t({ metodo: 'contramolde' }))).toBe(3);
    expect(textos(t({ esp: 40 }))).toEqual([expect.stringContaining('não sobra espaço')]);
    expect(textos(t({ H: 50, molde: 'zz' }))).toEqual([expect.stringContaining('não existe mais')]);
    expect(textos(t({ H: 50, st: 5 }))).toEqual([expect.stringContaining('28 dias')]);
    expect(textos(t({ H: 50, st: 8 }))).toEqual([]);
  });

  it('bancada: o tanque padrão passa numa de 150 cm e é demais para um vão comprido ou uma estante', () => {
    const p = calcular(projetoCom(peca('b1', 'bancada', { L: 150 }), t({ apoio: 'b1' }))).projeto;
    const n = cargasDosNiveis(p, p.objs[0]).at(-1)!;
    expect(n.kg).toBeCloseTo(peso(p, p.objs[1]), 9);
    expect(n.ok).toBe(true);
    expect(textos(peca('b1', 'bancada', { L: 280 }), t({ apoio: 'b1', H: 50 })).some(x => x.startsWith('Bancada: o peso no tampo'))).toBe(true);
    expect(textos(peca('e1', 'estante', { L: 140, W: 50 }), t({ apoio: 'e1' })).some(x => x.startsWith('Estante: o peso no andar 3'))).toBe(true);
    // Sem peça nova em cima, a bancada continua só com os avisos do protótipo.
    expect(textos(peca('b1', 'bancada', { L: 280 }), peca('q1', 'tambor', { apoio: 'b1', x: 20, z: 20 })).some(x => x.includes('a madeira aguenta'))).toBe(false);
    expect(cargasDosNiveis(p, p.objs[1])).toEqual([]);
  });
});

describe('tanque de cimento: encaixe e edição', () => {
  it('recebe bomba e luz, fica na bancada e tem menu de massa e molde', () => {
    expect(ALLOW.tanque.recebe).toEqual(['bomba', 'sementeira', 'luz']);
    expect(ALLOW.bancada.recebe).toContain('tanque');
    const m = opcoesDoMenuDaPeca(projetoCom(t()), 't1')!.itens.map(i => i.rotulo);
    expect(m).toEqual(expect.arrayContaining(['Massa', 'Como moldar', 'Rodízios', 'Ligar um cano daqui']));
    const b = adicionarPeloBotao(projetoCom(t()), 'bomba', 't1').projeto;
    expect(b.objs[1]).toMatchObject({ type: 'bomba', em: 't1', vz: 300 });
  });

  it('serve como tanque dos peixes no sistema de recirculação', () => {
    const p = kitDeAquaponia(projetoCom(t({ x: 10, z: 20 })), 't1');
    expect(p.objs.some(o => o.type === 'caixad')).toBe(false);
    expect(p.objs.filter(o => o.type === 'cano' && (o.de === 't1' || o.para === 't1'))).toHaveLength(2);
  });
});
