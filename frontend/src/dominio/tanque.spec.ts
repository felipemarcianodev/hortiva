import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { cargasDosNiveis, minFlow, peso, pesoProprio, vol } from './calculos';
import { itensDeCompra } from './compras';
import { ALLOW } from './constantes';
import { acaoDoEditor, adicionarPeloBotao, alterarCampo, kitDeAquaponia, opcoesDoMenuDaPeca } from './edicao';
import { parts } from './partes';
import { carregarProjeto } from './carga';
import { colocarEm } from './edicao';
import { box, oQueRecebe, vaosDoBloco } from './geometria';
import { aquecimento, espessuraMinima, isoporDoMolde, litrosAteABorda, litrosDeCadaTanque, litrosDeMassa, litrosUteis, materiaisDoTanque, medidasDoTanque, pesoDoTanqueVazio, tabuasDoMolde } from './tanque';

const t = (extra: Record<string, unknown> = {}): any => peca('t1', 'tanque', extra);
const textos = (...ps: any[]): string[] => calcular(projetoCom(...ps)).avisos.map(a => a.texto);

describe('tanque de cimento: medidas, litros e peso', () => {
  it('138 × 48 × 30 cm por fora, com 3 cm de parede: 150 L até a borda e 122 L com a folga', () => {
    expect(medidasDoTanque(t())).toEqual({ L: 138, W: 48, H: 30, e: 3, ef: 3, n: 1, lt: 138, faixa: 0, mureta: 0, li: 132, wi: 42, hi: 27, agua: 22 });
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
    const m = materiaisDoTanque(t({ traco: 3 })), l = 49.032 * 1.1;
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
    expect(ALLOW.tanque.recebe).toEqual(['bomba', 'areia', 'plantagua', 'tronco', 'toca', 'aquecedor', 'esponja', 'sifao', 'sementeira', 'luz']);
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

describe('tanque de cimento: traço, fundo e molde de isopor', () => {
  it('mais cimento e menos areia no traço forte; a massa leve não usa o traço', () => {
    const [a, b, c] = ['2', '2.5', '3'].map(traco => materiaisDoTanque(t({ traco })));
    expect(a.cimento).toBeGreaterThan(b.cimento);
    expect(b.cimento).toBeGreaterThan(c.cimento);
    expect(a.areia).toBeLessThan(b.areia);
    expect(b.areia).toBeLessThan(c.areia);
    expect(materiaisDoTanque(t({ massa: 'leve', traco: 2 }))).toEqual(materiaisDoTanque(t({ massa: 'leve', traco: 3 })));
  });

  it('peça nova sai em 1:2; tanque salvo sem o campo continua em 1:3, com os mesmos materiais', () => {
    expect(adicionarPeloBotao(projetoCom(), 'tanque').projeto.objs[0]['traco']).toBe(2);
    const salvo = { id: 't1', type: 'tanque', name: 'Antigo', st: 1, rot: 0, x: 0, y: 0, z: 0, L: 138, W: 48, H: 30, esp: 3, folga: 5, massa: 'comum', metodo: 'ferro', molde: '' };
    const o = carregarProjeto({ cfg: {}, seq: 1, objs: [salvo] }).objs[0];
    expect(o['traco']).toBe(3);
    expect(materiaisDoTanque(o).cimento).toBeCloseTo(49.032 * 1.1 * 0.45, 6);
    expect(medidasDoTanque(o)).toEqual(medidasDoTanque(t()));
    expect(materiaisDoTanque({ ...o, traco: undefined })).toEqual(materiaisDoTanque(o));
  });

  it('fundo próprio muda a água, o peso e o aviso; vazio, vale o das paredes', () => {
    expect(medidasDoTanque(t({ espf: 5 }))).toMatchObject({ e: 3, ef: 5, hi: 25, agua: 20 });
    expect(pesoDoTanqueVazio(t({ espf: 5 }))).toBeGreaterThan(pesoDoTanqueVazio(t()));
    expect(medidasDoTanque(alterarCampo(projetoCom(t({ espf: 5 })), 't1', 'espf', '', 'number').objs[0]).ef).toBe(3);
    expect(textos(t({ H: 50, espf: 2 }))).toEqual([expect.stringContaining('o fundo de 2 cm é fino')]);
  });

  it('molde de isopor: placas na lista, sem tábuas nem aviso de molde sumido, somadas às da parede', () => {
    const o = t({ H: 50, molde: 'isopor' }), area = (138 * 48 + 2 * (148 + 48) * 50) * 1.1;
    expect(isoporDoMolde(o)).toBeCloseTo(area, 6);
    expect(isoporDoMolde(t())).toBe(0);
    const so = itensDeCompra(calcular(projetoCom(o))), r = calcular(projetoCom(o, peca('i1', 'isopor', { e: 5 })));
    const iso = (l: typeof so) => l.filter(i => i.key.startsWith('isopor|5|'));
    expect(iso(so)[0].qty).toBe(Math.ceil(area / (r.projeto.cfg.ipw * r.projeto.cfg.iph)));
    expect(iso(itensDeCompra(r))).toHaveLength(1);
    expect(iso(itensDeCompra(r))[0].qty).toBe(iso(so)[0].qty + r.isoBy['5']);
    expect(so.some(i => i.key.startsWith('moldetabua'))).toBe(false);
    expect(textos(o)).toEqual([]);
  });
});

describe('tanque de cimento: bloco único', () => {
  const bloco = (x: Record<string, unknown> = {}): any => t({ L: 116, W: 40, H: 40, ntq: 2, faixa: 16, fborda: 0, x: 50, z: 50, ...x });
  const separado = (x: Record<string, unknown> = {}): any => t({ L: 50, W: 40, H: 40, ...x });

  it('dois tanques com faixa: a água de dois separados, mais a massa do piso e das muretas da faixa', () => {
    const p = projetoCom(separado(), separado({ x: 66 }));
    expect(medidasDoTanque(bloco())).toMatchObject({ n: 2, lt: 50, li: 44, wi: 34 });
    expect(litrosDeCadaTanque(bloco())).toBeCloseTo(litrosUteis(separado()), 9);
    expect(vol(bloco())).toBeCloseTo(p.objs.reduce((s, o) => s + vol(o), 0), 9);
    expect(litrosDeMassa(bloco())).toBeCloseTo(2 * litrosDeMassa(separado()) + 16 * 40 * 3 / 1000, 9);
    expect(litrosDeMassa(bloco({ fborda: 5 })) - litrosDeMassa(bloco())).toBeCloseTo(2 * 16 * 5 * 3 / 1000, 9);
    expect(materiaisDoTanque(bloco()).imper).toBeCloseTo(2 * materiaisDoTanque(separado()).imper, 9);
    expect(materiaisDoTanque(bloco()).tela).toBeGreaterThan(2 * materiaisDoTanque(separado()).tela);
  });

  it.each([{ faixa: 0 }, { faixa: 16, fborda: 5 }, { ntq: 3, faixa: 10, fborda: 40 }, { ntq: 4, faixa: 0, espf: 5 }, { ntq: 1 }])(
    'o desenho tem exatamente a massa e a água da conta: %o', x => {
      const p = projetoCom(bloco(x)), o = p.objs[0], soma = (k: string) => parts(p, o).filter(q => q.k === k).reduce((s, q) => s + q.size![0] * q.size![1] * q.size![2], 0) / 1000;
      expect(soma('concreto')).toBeCloseTo(litrosDeMassa(o), 6);
      expect(soma('agua')).toBeCloseTo(litrosUteis(o), 6);
    });

  it('molde: a divisória pede uma face a mais; com faixa, cada tanque tem a sua caixa', () => {
    const n = (o: any) => { const p = projetoCom(o); return tabuasDoMolde(p, p.objs[0]).length; };
    const um = n(bloco({ ntq: 1 }));
    expect(n(bloco({ faixa: 0 }))).toBeGreaterThan(um);
    expect(n(bloco())).toBe(2 * um + 2);
    expect(n(bloco({ metodo: 'contramolde' }))).toBeGreaterThan(n(bloco()));
  });

  it.each([0, 90, 270])('vaso cai na faixa e a bomba num dos tanques, com o bloco girado em %i°', rot => {
    const comVaso = colocarEm(projetoCom(bloco({ rot })), 'vaso', 't1').projeto, id = comVaso.sel as string;
    const p = alterarCampo(alterarCampo(comVaso, id, 'D', '15', 'number'), id, 'x', String(box(comVaso, comVaso.objs[0]).cx - 7.5), 'number');
    const r = calcular(alterarCampo(p, id, 'z', String(box(p, p.objs[0]).cz - 7.5), 'number')), v = r.projeto.objs[1];
    expect([v.apoioN, v.y]).toEqual([1, 3]);
    expect(r.avisos.filter(a => a.texto.includes('faixa'))).toEqual([]);
    expect(calcular(comVaso).avisos.some(a => a.texto.includes('não cabe na faixa'))).toBe(true);
    const b = calcular(adicionarPeloBotao(projetoCom(bloco({ rot })), 'bomba', 't1').projeto).projeto, q = box(b, b.objs[1]), a = vaosDoBloco(b, b.objs[0]).tanques[0];
    expect([q.cx, q.cz]).toEqual([a.cx, a.cz]);
  });

  it('cano que cai na faixa avisa; arrastado para um dos tanques, não', () => {
    const c = (bx: number) => textos(bloco(), peca('q', 'caixad', { x: 200, z: 50 }), peca('k', 'cano', { de: 'q', para: 't1', bx })).filter(x => x.includes('a ponta fica em cima'));
    expect(c(0)).toHaveLength(1);
    expect(c(33)).toEqual([]);
  });

  it('sem faixa, o tanque não oferece vaso nem tem segundo nível', () => {
    expect(colocarEm(projetoCom(bloco({ faixa: 0 })), 'sementeira', 't1').projeto.objs[1].apoioN).toBe(0);
    expect(colocarEm(projetoCom(bloco()), 'sementeira', 't1').projeto.objs[1].apoioN).toBe(0);
    const recebe = (o: any) => { const p = projetoCom(o); return oQueRecebe(p, p.objs[0]); };
    expect(recebe(bloco())).toContain('vaso');
    expect(recebe(bloco({ faixa: 0 }))).not.toContain('vaso');
  });
});

describe('aquecimento da água numa tarde quente', () => {
  const g = (extra: Record<string, unknown> = {}): any => t({ L: 150, W: 60, H: 40, traco: 2, pe: 'madeira', ...extra });

  it('mais água sobe menos; isopor por fora segura e o sol direto pesa mais que a profundidade', () => {
    const raso = aquecimento(g({ W: 70, H: 30 })), fundo = aquecimento(g());
    expect(fundo).toBeLessThan(raso);
    expect(fundo).toBeGreaterThan(3);
    expect(raso).toBeLessThan(6);
    expect(aquecimento(g(), { isopor: 2 })).toBeLessThan(fundo * 0.7);
    expect(aquecimento(g(), { sol: 1 }) - fundo).toBeGreaterThan(raso - fundo);
    expect(aquecimento(g(), { sol: 0.3 })).toBeLessThan(aquecimento(g(), { sol: 1 }));
  });

  it('no chão troca menos calor que nos pés; na sombra nunca passa do ar; bloco com faixa e tanque sem água não quebram', () => {
    expect(aquecimento(g({ pe: '' }))).toBeLessThan(aquecimento(g()));
    expect(aquecimento(t({ L: 20, W: 15, H: 12 }))).toBeLessThanOrEqual(10);
    expect(aquecimento(g({ ntq: 2, faixa: 20 }))).toBeGreaterThan(aquecimento(g()));
    expect(aquecimento(t({ H: 5 }))).toBe(0);
  });
});
