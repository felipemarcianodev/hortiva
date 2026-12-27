/** Material bruto que a pessoa já tem ou quer usar numa peça (Hortiva): tipos, medidas de fábrica e o preparo de cada um. */
import type { Peca } from './tipos';

/** Um item da lista da peça: tipo, comprimento, largura e espessura em cm e quantos a pessoa tem (0 = vai comprar). */
export interface MaterialBruto { t: string; L: number; W: number; e: number; n: number }

export interface TipoDeMaterial {
  nome: string;
  /** Como se conta: "Tábua 1", "Placa 2". */
  un: string;
  classe: 'chapa' | 'caibro' | 'isopor';
  padrao: { L: number; W: number; e: number };
  /** A chapa e o isopor podem ser cortados nos dois sentidos; a tábua, só ao longo do veio. */
  gira?: boolean;
  preparo: string[];
  materiais: string[];
  ferramentas: string[];
}

export const MATERIAIS_BRUTOS: Record<string, TipoDeMaterial> = {
  tabua: { nome: 'Tábua de obra (bruta)', un: 'Tábua', classe: 'chapa', padrao: { L: 300, W: 30, e: 2.5 },
    preparo: ['Tire pregos, grampos e restos de cimento e escove a sujeira.', 'Lixe as duas faces: primeiro com grão 60, para tirar as farpas, depois com grão 120.', 'Veja se ela está reta, olhando de uma ponta à outra. Deixe a parte torta para os pedaços menores.'],
    materiais: ['Lixa para madeira grão 60 e grão 120'], ferramentas: ['Lixadeira ou taco de lixa', 'Escova de aço', 'Alicate ou pé de cabra'] },
  aplainada: { nome: 'Tábua aplainada', un: 'Tábua', classe: 'chapa', padrao: { L: 300, W: 30, e: 2.5 },
    preparo: ['Ela já vem lisa: passe só a lixa de grão 120 nas arestas e nos cortes.'], materiais: ['Lixa para madeira grão 120'], ferramentas: ['Taco de lixa'] },
  compensado: { nome: 'Chapa de compensado ou MDF', un: 'Chapa', classe: 'chapa', padrao: { L: 220, W: 110, e: 1.5 }, gira: true,
    preparo: ['Não lixe a face lisa, para não tirar a proteção: lixe só as beiradas cortadas, com grão 120.', 'Sele as beiradas com verniz ou tinta: é por elas que a chapa incha com a água.'], materiais: ['Lixa para madeira grão 120', 'Verniz ou tinta para as beiradas'], ferramentas: ['Taco de lixa', 'Pincel'] },
  caibro: { nome: 'Caibro ou sarrafo', un: 'Barra', classe: 'caibro', padrao: { L: 300, W: 5, e: 5 },
    preparo: ['Tire pregos e lixe com grão 80, com atenção às arestas.'], materiais: ['Lixa para madeira grão 80'], ferramentas: ['Taco de lixa', 'Alicate ou pé de cabra'] },
  isopor: { nome: 'Placa de isopor (EPS)', un: 'Placa', classe: 'isopor', padrao: { L: 100, W: 50, e: 2 }, gira: true,
    preparo: ['Não precisa lixar: só tire o pó com um pano seco.', 'Separe as placas quebradas ou com a beirada amassada.'], materiais: [], ferramentas: ['Pano seco'] },
};

const medida = (v: unknown): number => { const n = +(v as number); return Number.isFinite(n) && n > 0 ? n : 0; };

/** Itens válidos da lista da peça; o que tem tipo desconhecido ou medida vazia fica de fora. */
export function brutoDe(o: Peca): MaterialBruto[] {
  if (!Array.isArray(o.bruto)) return [];
  return (o.bruto as unknown[]).flatMap(x => {
    const b = (x ?? {}) as MaterialBruto, m = { t: String(b.t), L: medida(b.L), W: medida(b.W), e: medida(b.e), n: Math.min(99, Math.floor(medida(b.n))) };
    return MATERIAIS_BRUTOS[m.t] && Object.hasOwn(MATERIAIS_BRUTOS, m.t) && m.L >= 5 && m.W >= 1 && m.e ? [m] : [];
  });
}
export const classeDe = (b: MaterialBruto): TipoDeMaterial['classe'] => MATERIAIS_BRUTOS[b.t]?.classe;
/** O molde do tanque sai de chapas, tábuas ou isopor; caibro sozinho não faz molde. */
export const moldeDoBruto = (o: Peca): boolean => o.type === 'tanque' && brutoDe(o).some(b => classeDe(b) !== 'caibro');
