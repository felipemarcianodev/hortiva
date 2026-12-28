/** Análise de resistência da mesa de quatro pés: cada viga, o ponto mais fraco, o tombamento e as mudanças que ajudam (Hortiva). */
import { descreverVigas, medirBase, medirDesmontavel, pesarDesmontavel } from './mesa-desmontavel';
import { calcularTombamento, calcularViga, compararResistencia, MADEIRA_FRACA, type Tombamento } from './resistencia';
import type { Peca } from './tipos';

/** O que vai em cima: `centro` a partir do meio da mesa; `apoio` e `fundo` são o tamanho do fundo do recipiente, em cm. */
export interface CargaNaMesa { kg: number; centro: number; apoio: number; fundo: number; /** Do tampo até o centro do peso. */ altura: number }
export interface VigaAnalisada { nome: string; tensao: number; folga: number; chance: number; /** Quanto desce no começo e depois de anos, em mm. */ flecha: number; flechaFinal: number; /** `flechaFinal` dividida pelo limite: acima de 1, passa dele. */ usoDaFlecha: number }
export interface AnaliseDaMesa { vigas: VigaAnalisada[]; /** A viga com menos folga. */ fraca: VigaAnalisada; tombamento: Tombamento; vazia: Tombamento }

export function analisarMesa(o: Peca, c: CargaNaMesa): AnaliseDaMesa {
  if (!(c.kg > 0)) throw new RangeError('A carga precisa ser maior que zero.');
  const m = medirDesmontavel(o), proprio = pesarDesmontavel(o);
  const vigas = descreverVigas(o, c.apoio, c.fundo).map((v): VigaAnalisada => {
    // Só as peças compridas sentem a posição e o peso da própria mesa; as outras são conferidas embaixo do recipiente.
    const e = calcularViga(v.vao, v.secao, [{ kg: c.kg * v.parte, centro: v.proprio ? c.centro : 0, largura: Math.min(v.largura, v.vao) }, { kg: v.proprio, centro: 0, largura: v.vao }]);
    const flechaFinal = e.flecha * MADEIRA_FRACA.comTempo;
    return { nome: v.nome, tensao: e.tensao, ...compararResistencia(e.tensao), flecha: e.flecha, flechaFinal, usoDaFlecha: flechaFinal * MADEIRA_FRACA.flecha / (v.vao * 10) };
  });
  const meiaBase = medirBase(m) / 2, mesa = { kg: proprio, altura: m.H * 0.7 };
  return {
    vigas, fraca: vigas.reduce((a, b) => b.folga < a.folga ? b : a),
    tombamento: calcularTombamento(meiaBase, m.H, [mesa, { kg: c.kg, altura: m.H + c.altura }]), vazia: calcularTombamento(meiaBase, m.H, [mesa]),
  };
}

export interface MudancaTestada { titulo: string; analise: AnaliseDaMesa; /** Quantas vezes a menor folga e o empurrão que tomba ficam maiores. */ ganhoDeFolga: number; ganhoDeFirmeza: number }

/**
 * Refaz a conta com uma mudança por vez e devolve, da melhor para a pior, as que melhoram a folga ou a firmeza em 5% ou mais
 * sem piorar a outra em mais de 10%.
 */
export function compararMudancas(o: Peca, c: CargaNaMesa): MudancaTestada[] {
  const m = medirDesmontavel(o), hoje = analisarMesa(o, c), perto = -Math.max(0, m.px - c.apoio / 2);
  const casos: Array<[string, Partial<Peca>, Partial<CargaNaMesa>]> = [
    ['Pôr o peso perto de uma ponta', {}, { centro: perto }],
    ['Quadro de ripa de 2,5 × 10 cm, em pé', { quadro: '' }, {}],
    ['Quadro de perna de 3, de 7,5 × 7,5 cm', { quadro: '7.5' }, {}],
    ['Tábua 1 cm mais grossa no tampo', { et: m.e + 1 }, {}],
    ['Ripa no chão, 15 cm mais larga que a mesa', { pisa: m.W + 15 }, {}],
    ['Baixar a mesa 15 cm', { H: m.H - 15 }, {}],
  ];
  return casos.map(([titulo, mesa, carga]): MudancaTestada => {
    const analise = analisarMesa({ ...o, ...mesa } as Peca, { ...c, ...carga });
    return { titulo, analise, ganhoDeFolga: analise.fraca.folga / hoje.fraca.folga, ganhoDeFirmeza: analise.tombamento.empurrao / hoje.tombamento.empurrao };
  }).filter(x => Math.max(x.ganhoDeFolga, x.ganhoDeFirmeza) >= 1.05 && Math.min(x.ganhoDeFolga, x.ganhoDeFirmeza) >= 0.9)
    .sort((a, b) => Math.max(b.ganhoDeFolga, b.ganhoDeFirmeza) - Math.max(a.ganhoDeFolga, a.ganhoDeFirmeza));
}
