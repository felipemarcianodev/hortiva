/**
 * Tipos do domínio do simulador.
 *
 * O JSON do protótipo (`docs/referencia/simulador.html`) é o contrato de dados: as chaves
 * (cfg, objs, rw, rd, L, W, H...) são preservadas exatamente. Os campos das peças ficam com
 * tipo `any` de propósito: o protótipo aceita valores soltos ('' ou texto numérico vindos do
 * formulário) e as fórmulas dependem das coerções do JavaScript (`+o.x||padrão`).
 */

export type TipoPeca =
  | 'caixa' | 'bancada' | 'estante' | 'arco' | 'jardim' | 'aquario' | 'caixad' | 'tambor'
  | 'bomba' | 'cano' | 'luz' | 'janela' | 'suspenso' | 'chuveiro' | 'timer' | 'isopor' | 'vaso' | 'tanque' | 'sementeira'
  | 'mesa' | 'palete' | 'caixote' | 'tampo' | 'lajota' | 'churrasqueira' | 'bacia'
  | 'areia' | 'plantagua' | 'tronco' | 'toca' | 'aquecedor' | 'esponja' | 'sifao';

/** Ponto 3D [x, y, z] em centímetros. */
export type Ponto = number[];

export interface Config {
  rw: number; rd: number; rh: number;
  th: number; tw: number; tt: number; tp: number;
  ch: number; cs: number; cp: number;
  pb: number; pp: number; hp: number;
  kerf: number;
  ipw: number; iph: number; ipp: number;
  [campo: string]: unknown;
}

/** Campos comuns e específicos de todas as peças (todos opcionais, com semântica do protótipo). */
export interface PecaBase {
  id: string;
  type: TipoPeca;
  name: string;
  st: any;
  rot: any;
  x: any; y: any; z: any;
  apoio?: any; apoioN?: any;
  // dimensões
  L?: any; W?: any; H?: any; D?: any; A?: any; vol?: any;
  // caixa, bancada, estante
  fundo?: any; cantos?: any; tampa?: any; pes?: any; nprat?: any; prat?: any; andares?: any;
  dob?: any; hq?: any; hl?: any; hb?: any;
  // rodízios
  rod?: any; nrod?: any;
  // arco
  host?: any; mat?: any; alt?: any; dir?: any;
  // jardim vertical
  tipo?: any; n?: any; col?: any;
  // parede
  parede?: any; pos?: any; pos2?: any; grade?: any; e?: any;
  // vaso
  formato?: any;
  // bacia: o que há dentro e a largura do fundo
  conteudo?: any; fd?: any;
  // tanque de cimento (a espessura é `esp`)
  folga?: any; massa?: any; metodo?: any; molde?: any; traco?: any; espf?: any;
  // tanque em bloco único: tanques, faixa para vasos entre eles e mureta da faixa
  ntq?: any; faixa?: any; fborda?: any;
  // aquário e tanque: peixes na animação (vazio = automático)
  peixes?: any;
  // base de lajotas: a lajota escolhida (os andares usam `andares`)
  tijolo?: any;
  // churrasqueira: fiadas da base, das paredes e até a grelha, e se fica ao ar livre
  fbase?: any; fpar?: any; fgre?: any; ceu?: any;
  // sifão: lado do balde (vazio = automático; livre = onde foi arrastado, em cm a partir do centro do recipiente)
  lado?: any; baldex?: any; baldez?: any;
  // peças de dentro da água: tanque do bloco, posição em % do vão, giro em graus, planta, cobertura da lemna e termostato
  tq?: any; px?: any; pz?: any; giro?: any; especie?: any; cob?: any; temp?: any;
  // pés do tanque e do aquário (pes, no canteiro, são os caibros por baixo) e passos da montagem já feitos
  pe?: any; peh?: any; pesm?: any; pesf?: any; pen?: any; perec?: any; mont?: any;
  // mesa de cavalete, caixote e tampo pronto
  cav?: any; montantes?: any; maos?: any; boca?: any; cor?: any; ref?: any;
  // mesa: modelo ('pes' = quatro pés; vazio = cavalete), espessura e número de tábuas do tampo, e se a pessoa já tem as tábuas e os caibros
  modelo?: any; et?: any; ntab?: any; tenho?: any;
  // mesa de quatro pés: madeira do quadro, recuo dele em cada lado do tampo e ripa no chão, na largura, e par de pés no meio
  quadro?: any; recl?: any; recw?: any; pisa?: any; pmeio?: any;
  // mesa de quatro pés: madeira do suporte no chão ('5' = a mesma dos pés; vazio = ripa de 3 × 5) e quantos pés e tábuas a pessoa já tem
  pisam?: any; tenpes?: any; tentab?: any;
  // sementeira usada como filtro
  recheio?: any; camada?: any;
  // jardineira do filtro: ripas que a apoiam na borda do tanque
  ripas?: any;
  // bomba: abertura do registro em % (vazio = todo aberto)
  reg?: any;
  // andares de bancada no canteiro
  // material bruto que a pessoa tem para montar a peça
  bruto?: any;
  // plantas do canteiro, só no desenho
  horta?: any; fruta?: any;
  nband?: any; vao?: any; esa?: any; esb?: any; meio?: any; mea?: any; meb?: any;
  // arco e luz nos andares
  nivel?: any; afast?: any; estaca?: any;
  trava?: any;
  // tambor, bomba
  func?: any; em?: any; vz?: any;
  // cano
  de?: any; saida?: any; para?: any; dm?: any; ap?: any; bp?: any;
  ax?: any; az?: any; bx?: any; bz?: any; wx?: any; wz?: any; ry?: any;
  // luz, suspenso
  fix?: any; sobre?: any; dist?: any; corda?: any;
  // chuveiro, timer
  cano?: any; forma?: any; diam?: any; comp?: any; esp?: any; furo?: any; cada?: any; dura?: any;
  /** Campos desconhecidos são aceitos e preservados. */
  [campo: string]: unknown;
}

export interface PecaCaixa extends PecaBase { type: 'caixa' }
export interface PecaBancada extends PecaBase { type: 'bancada' }
export interface PecaEstante extends PecaBase { type: 'estante' }
export interface PecaArco extends PecaBase { type: 'arco' }
export interface PecaJardim extends PecaBase { type: 'jardim' }
export interface PecaAquario extends PecaBase { type: 'aquario' }
export interface PecaCaixaD extends PecaBase { type: 'caixad' }
export interface PecaTambor extends PecaBase { type: 'tambor' }
export interface PecaBomba extends PecaBase { type: 'bomba' }
export interface PecaCano extends PecaBase { type: 'cano' }
export interface PecaLuz extends PecaBase { type: 'luz' }
export interface PecaJanela extends PecaBase { type: 'janela' }
export interface PecaSuspenso extends PecaBase { type: 'suspenso' }
export interface PecaChuveiro extends PecaBase { type: 'chuveiro' }
export interface PecaTimer extends PecaBase { type: 'timer' }
export interface PecaIsopor extends PecaBase { type: 'isopor' }
export interface PecaVaso extends PecaBase { type: 'vaso' }

export interface PecaTanque extends PecaBase { type: 'tanque' }
export interface PecaBacia extends PecaBase { type: 'bacia' }
export interface PecaSementeira extends PecaBase { type: 'sementeira' }
export interface PecaMesa extends PecaBase { type: 'mesa' }
export interface PecaPalete extends PecaBase { type: 'palete' }
export interface PecaCaixote extends PecaBase { type: 'caixote' }
export interface PecaTampo extends PecaBase { type: 'tampo' }
export interface PecaLajota extends PecaBase { type: 'lajota' }
export interface PecaChurrasqueira extends PecaBase { type: 'churrasqueira' }
export interface PecaDentroDaAgua extends PecaBase { type: 'areia' | 'plantagua' | 'tronco' | 'toca' | 'aquecedor' | 'esponja' | 'sifao' }

/** União discriminada por `type`. */
export type Peca =
  | PecaCaixa | PecaBancada | PecaEstante | PecaArco | PecaJardim | PecaAquario | PecaCaixaD
  | PecaTambor | PecaBomba | PecaCano | PecaLuz | PecaJanela | PecaSuspenso | PecaChuveiro
  | PecaTimer | PecaIsopor | PecaVaso | PecaTanque | PecaBacia | PecaSementeira
  | PecaMesa | PecaPalete | PecaCaixote | PecaTampo | PecaLajota | PecaChurrasqueira | PecaDentroDaAgua;

/** Preços por chave: [loja 1, loja 2, loja 3] (texto vazio = sem preço). */
export type PrecosDaCotacao = Record<string, Array<number | string | null>>;

export interface Cotacao {
  stores: string[];
  prices: PrecosDaCotacao;
  filter: string;
  mode?: string;
  ids?: string[];
  [campo: string]: unknown;
}

export interface Projeto {
  cfg: Config;
  seq: number;
  objs: Peca[];
  quotes: Cotacao;
  sel?: string;
  [campo: string]: unknown;
}

/** O que as funções de geometria precisam do projeto. */
export type Contexto = Pick<Projeto, 'cfg' | 'objs'>;

export interface Aviso {
  pecaId: string | null;
  nivel: 'aviso';
  texto: string;
}

export interface Parte {
  k: string;
  name?: string;
  len?: number;
  wid?: number;
  size?: number[];
  pos?: Ponto;
  curve?: Ponto[];
  lines?: Ponto[][];
  w?: number;
  h?: number;
  col?: string;
  ax?: string;
  /** Seção própria [largura, espessura] da madeira (estacas dos andares); sem ela, é caibro do cômodo. */
  sec?: number[];
  /** Giro em volta do eixo Z, em radianos (travamentos e mãos-francesas). */
  rz?: number;
  o?: Peca;
  split?: number;
  b?: number;
  [campo: string]: unknown;
}

/** Carga de um andar de bancada do canteiro e a capacidade estimada dele, em kg; `vao` é o vão das tábuas em cm. */
export interface CargaDoAndar { andar: number; kg: number; capacidade: number; vao: number; ok: boolean }

export interface Corte {
  p?: Parte;
  o?: Peca;
  dm?: any;
  len: number;
  b?: number;
}

export interface Barra {
  rem: number;
  cuts: Corte[];
}

export interface Caixa3D {
  x0: number; z0: number; w: number; d: number; cx: number; cz: number; y0: number; y1: number;
}

export interface Rota {
  pts: Ponto[];
  segs: Ponto[][];
  needPump: boolean;
  pump: Peca | undefined;
  auto: number;
  ry: number;
  sh: Peca | undefined;
  ends: { a: Ponto; b: Ponto; w: Ponto };
  lift: number;
  len: number;
  elbows: number;
}

export interface InfoRodizio {
  r: any;
  kg: number;
  n: number;
  per: number;
  ok: boolean;
}

export interface Nivel {
  lab: string;
  em: string;
  y: number;
}

export interface Resultado {
  /** Projeto normalizado (posições resolvidas); a entrada de `calcular` nunca é mutada. */
  projeto: Projeto;
  objs: Peca[];
  elbD: Record<string, number>;
  luvD: Record<string, number>;
  all: Parte[];
  tabs: Parte[];
  cais: Parte[];
  tb: Barra[];
  cb: Barra[];
  /** Barras de madeira de outras seções (estacas dos andares), uma lista por seção. */
  cbs: Array<{ a: number; b: number; partes: Parte[]; bins: Barra[] }>;
  pipes: Array<{ o: Peca; r: Rota | null }>;
  pb: Array<{ dm: string; bins: Barra[] }>;
  elb: number;
  luvas: number;
  hinge: Parte[];
  lit: number;
  iso: Parte[];
  isoA: number;
  isoBy: Record<string, number>;
  lights: Peca[];
  pumps: Peca[];
  cable: number;
  kwh: number;
  ferro: number;
  fio: number;
  avisos: Aviso[];
  pets: number;
  potes: number;
}

export interface ItemDeCompra {
  key: string;
  name: string;
  qty: number;
  unit: string;
  detail: string;
}

export interface Resumo {
  objs: Array<{ id: string; x: number; y: number; z: number; rot: number; W?: number }>;
  avisos: Array<{ pecaId: string | null; texto: string }>;
  tabuas: number[][];
  caibros: number[][];
  /** Só existe com estacas de seção própria (Hortiva). */
  madeiras?: Record<string, number[][]>;
  canos: Record<string, number[][]>;
  rotas: Record<string, { pts: number[][]; needPump: boolean; lift: number; elbows: number; len: number } | null>;
  pesos: Record<string, number>;
  rodizios: Record<string, { kg: number; n: number; per: number; ok: boolean }>;
  compras: ItemDeCompra[];
  totais: { elb: number; luvas: number; lit: number; isoA: number; cable: number; kwh: number; ferro: number; fio: number; pets: number; potes: number };
}
