/** Tanque de cimento para peixes (Hortiva, não existe no protótipo): medidas, volumes, peso e materiais. */
import { MASSAS, MAX_TANQUES, MOLDE_ISOPOR, TANQUE, TRACO_ANTIGO, TRACOS } from './constantes';
import { moldeDoBruto } from './materiais-brutos';
import type { Contexto, Peca } from './tipos';

export interface MedidasDoTanque {
  /** Medidas externas do bloco, espessura das paredes e do fundo, em cm. */
  L: number; W: number; H: number; e: number; ef: number;
  /** Tanques no bloco, comprimento externo de cada um, faixa entre eles (0 = só a divisória) e mureta da faixa. */
  n: number; lt: number; faixa: number; mureta: number;
  /** Vão interno de cada tanque: comprimento, largura e altura. */
  li: number; wi: number; hi: number;
  /** Altura da água, já sem a folga do topo. */
  agua: number;
}

const num = (v: unknown, padrao: number): number => { const n = +(v as number); return v === '' || v === null || v === undefined || !isFinite(n) ? padrao : n; };

/**
 * Um tanque ou um bloco único com vários tanques iguais, ao longo do comprimento. Sem faixa, os vizinhos dividem uma parede;
 * com faixa, cada tanque tem as quatro paredes e o fundo continua por baixo dela.
 */
export function medidasDoTanque(o: Peca): MedidasDoTanque {
  const L = Math.max(1, num(o.L, 138)), W = Math.max(1, num(o.W, 48)), H = Math.max(1, num(o.H, 30));
  const e = Math.max(0.5, num(o.esp, TANQUE.esp)), ef = Math.max(0.5, num(o.espf, e)), folga = Math.max(0, num(o.folga, TANQUE.folga));
  const n = Math.min(MAX_TANQUES, Math.max(1, Math.round(num(o.ntq, 1))));
  const faixa = n > 1 ? Math.min(L / (n - 1), Math.max(0, num(o.faixa, 0))) : 0;
  const li = Math.max(0, faixa ? (L - (n - 1) * faixa) / n - 2 * e : (L - (n + 1) * e) / n);
  const lt = faixa ? (L - (n - 1) * faixa) / n : li + 2 * e;
  const wi = Math.max(0, W - 2 * e), hi = Math.max(0, H - ef);
  const mureta = faixa ? Math.min(hi, Math.max(0, num(o.fborda, 0))) : 0;
  return { L, W, H, e, ef, n, lt, faixa, mureta, li, wi, hi, agua: Math.max(0, hi - folga) };
}

/** Centros, no comprimento e a partir do meio do bloco, dos tanques e das faixas entre eles. */
export function centrosDoBloco(m: MedidasDoTanque): { tanques: number[]; faixas: number[] } {
  const passo = m.faixa ? m.lt + m.faixa : m.li + m.e;
  const tanques = Array.from({ length: m.n }, (_, i) => (i - (m.n - 1) / 2) * passo);
  return { tanques, faixas: m.faixa ? tanques.slice(1).map(x => x - passo / 2) : [] };
}

/** Litros de cada tanque com a folga no topo. */
export function litrosDeCadaTanque(o: Peca): number { const m = medidasDoTanque(o); return m.li * m.wi * m.agua / 1000; }

/** Litros com o tanque cheio até a borda. */
export function litrosAteABorda(o: Peca): number { const m = medidasDoTanque(o); return m.n * m.li * m.wi * m.hi / 1000; }

/** Litros com a folga no topo: é o volume que vale para o peso e para a bomba. */
export function litrosUteis(o: Peca): number { return medidasDoTanque(o).n * litrosDeCadaTanque(o); }

const massaDe = (o: Peca) => o.massa === 'leve' ? MASSAS['leve'] : { ...MASSAS['comum'], ...(TRACOS[String(o.traco)] ?? TRACOS[TRACO_ANTIGO]) };

/** Litros de massa: paredes, divisórias, fundo e, no bloco com faixa, o piso e as muretas dela. */
export function litrosDeMassa(o: Peca): number {
  const m = medidasDoTanque(o), arDaFaixa = (m.n - 1) * m.faixa * (m.W * m.hi - 2 * m.e * m.mureta);
  return (m.L * m.W * m.H - arDaFaixa) / 1000 - litrosAteABorda(o);
}

export const pesoDoTanqueVazio = (o: Peca): number => litrosDeMassa(o) * massaDe(o).kgPorLitro;

/** Espessura mínima recomendada: a massa leve e o contramolde (sem tela dupla) pedem parede mais grossa. */
export const espessuraMinima = (o: Peca): number => o.metodo === 'contramolde' || o.massa === 'leve' ? 3 : 2.5;

/** Materiais de um tanque, já com a perda. Áreas em m², cimento e impermeabilizante em kg, areia e agregado em litros. */
export interface MateriaisDoTanque { cimento: number; areia: number; leve: number; tela: number; imper: number; lona: number }

export function materiaisDoTanque(o: Peca): MateriaisDoTanque {
  const m = medidasDoTanque(o), t = massaDe(o), l = litrosDeMassa(o) * TANQUE.perda;
  const area = (a: number, b: number, h: number): number => (a * b + 2 * (a + b) * h) / 1e4;
  // Superfície por fora: com faixa, cada tanque inteiro, mais o piso e as muretas dela.
  const fora = m.faixa ? m.n * area(m.lt, m.W, m.H) + (m.n - 1) * m.faixa * (m.W + 2 * (m.ef + m.mureta)) / 1e4 : area(m.L, m.W, m.H);
  const divisorias = m.faixa ? 0 : (m.n - 1) * m.wi * m.hi / 1e4;
  return {
    cimento: l * t.cimento, areia: l * t.areia, leve: l * t.leve,
    tela: (fora + divisorias) * (o.metodo === 'contramolde' ? 1 : 2) * TANQUE.perda,
    imper: m.n * area(m.li, m.wi, m.hi) * TANQUE.imper,
    lona: fora * TANQUE.perda,
  };
}

export const moldeDeIsopor = (o: Peca): boolean => o.molde === MOLDE_ISOPOR.valor;

/** Canteiro que serve de molde, ou undefined quando o molde é de tábuas novas. */
export const canteiroDoMolde = (ctx: Contexto, o: Peca): Peca | undefined => o.molde ? ctx.objs.find(x => x.id === o.molde && x.type === 'caixa') : undefined;

/** Vão interno de um canteiro, que vira a medida externa do tanque moldado nele. */
export function vaoDoCanteiro(ctx: Contexto, h: Peca): { L: number; W: number; H: number } {
  const T = ctx.cfg.tt, r = (v: number): number => Math.max(1, Math.round(v * 10) / 10);
  return { L: r(h.L - 2 * T), W: r(h.W - 2 * T), H: r(h.H - (h.fundo ? T : 0)) };
}

export interface FaceDoMolde { a: number; h: number; dentro: boolean; nome: string }
/** Faces do molde e do contramolde, comprimento `a` por altura `h`, com material de espessura `T` por fora e `Td` por dentro. */
export function facesDoMolde(o: Peca, T: number, Td = T): FaceDoMolde[] {
  const m = medidasDoTanque(o), out: FaceDoMolde[] = [];
  const face = (a: number, h: number, nome: string, dentro = false): void => { out.push({ a, h, nome, dentro }, { a, h, nome, dentro }); };
  const fora = (a: number): void => { face(a, m.H, 'Caixa de fora, frente e fundo'); face(m.W, m.H, 'Caixa de fora, lados'); };
  if (m.faixa) {
    for (let i = 0; i < m.n; i++) fora(m.lt + 2 * T);
    for (let i = 1; i < m.n; i++) face(m.faixa, m.ef + m.mureta, 'Molde da faixa');
  } else fora(m.L + 2 * T);
  if (o.metodo === 'contramolde') for (let i = 0; i < m.n; i++) { face(m.li, m.hi, 'Caixa de dentro, frente e fundo', true); face(Math.max(0, m.wi - 2 * Td), m.hi, 'Caixa de dentro, lados', true); }
  // Ferrocimento à mão: a divisória precisa de um apoio de um lado só.
  else if (!m.faixa) for (let i = 1; i < m.n; i++) out.push({ a: m.wi, h: m.hi, nome: 'Apoio da divisória', dentro: false });
  return out.filter(f => f.a > 0 && f.h > 0);
}

/** Comprimentos das tábuas do molde, em fiadas da largura da tábua; vazio quando o molde é um canteiro ou de isopor. */
export function tabuasDoMolde(ctx: Contexto, o: Peca): number[] {
  if (moldeDeIsopor(o) || moldeDoBruto(o) || canteiroDoMolde(ctx, o)) return [];
  return facesDoMolde(o, ctx.cfg.tt).flatMap(({ a, h }) => Array<number>(Math.ceil(h / ctx.cfg.tw - 1e-9)).fill(a));
}

/** Área de isopor do molde em cm², com a base e a perda dos cortes; zero quando o molde não é de isopor. */
export function isoporDoMolde(o: Peca): number {
  if (!moldeDeIsopor(o) || moldeDoBruto(o)) return 0;
  const m = medidasDoTanque(o);
  return (m.L * m.W + facesDoMolde(o, MOLDE_ISOPOR.e).reduce((s, { a, h }) => s + a * h, 0)) * MOLDE_ISOPOR.perda;
}

/** Cenário da estimativa de aquecimento: 6 horas de tarde quente, com o ar 10 °C acima da água. Trocas em W/m²·K e sol em W/m². */
export const TARDE = { horas: 6, ar: 10, sol: 400, sombrite: 0.3, isopor: 2, naAgua: 12, noAr: 10, cimento: 1.2, kIsopor: 0.04, calorDoCimento: 900, calorDaAgua: 4186 };

/** Quantos °C a água sobe na tarde do cenário. `sol` é a fração do sol direto que chega à água; `isopor`, a placa por fora, em cm. */
export function aquecimento(o: Peca, extra: { sol?: number; isopor?: number } = {}): number {
  const m = medidasDoTanque(o), T = TARDE, superficie = m.n * m.li * m.wi / 1e4;
  if (!(litrosUteis(o) > 0)) return 0;
  // O fundo só troca calor com o ar quando o tanque tem pés.
  const volta = m.faixa ? m.n * 2 * (m.lt + m.W) : 2 * (m.L + m.W), lado = (volta * m.H + (o.pe ? m.L * m.W : 0)) / 1e4;
  const u = 1 / (1 / T.noAr + m.e / 100 / T.cimento + (extra.isopor ?? 0) / 100 / T.kIsopor);
  const troca = superficie * T.naAgua + lado * u;
  const massa = litrosUteis(o) * T.calorDaAgua + pesoDoTanqueVazio(o) * T.calorDoCimento;
  return (T.ar + (extra.sol ?? 0) * T.sol * superficie / troca) * (1 - Math.exp(-troca * T.horas * 3600 / massa));
}
