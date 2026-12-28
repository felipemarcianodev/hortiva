/** Churrasqueira de tijolo maciço (Hortiva, não existe no protótipo): fiadas, quantidades, peso e partes do desenho. */
import type { Parte, Peca } from './tipos';
import { TIJOLOS } from './tijolos';

/** Meio tijolo com a junta: a planta é uma malha de quadrados de 10 cm, e cada fiada sobe 6 cm. */
export const MALHA = 10;
export const FIADA = 6;
const JUNTA = 1;
/** De quantas em quantas fiadas o pilarete é amarrado na parede: toda fiada alinharia as juntas ao lado dele. */
const AMARRA = 4;
/** Limites em meios tijolos (largura e profundidade) e em fiadas. */
const LIMITES = { cx: [6, 20], cz: [4, 12], fbase: [1, 15], fpar: [3, 20] } as const;

/** Um tijolo na malha: canto e tamanho em meios tijolos. Um lado de 2 é tijolo inteiro; 1 × 1 é meio tijolo. */
export interface TijoloNaMalha { x: number; z: number; w: number; d: number }

export interface MedidasDaChurrasqueira {
  L: number; W: number; H: number;
  cx: number; cz: number;
  /** Fiadas da base maciça, das paredes e, dentro delas, a que segura a grelha. */
  fbase: number; fpar: number; fgre: number;
  /** Altura do piso do braseiro e da grelha, a partir do chão, em cm. */
  piso: number; grelha: number;
}

const limitar = (v: unknown, padrao: number, [min, max]: readonly [number, number]): number =>
  Math.min(max, Math.max(min, Math.round(Number(v) || padrao)));

export function medirChurrasqueira(o: Peca): MedidasDaChurrasqueira {
  const cx = limitar((+o.L || 0) / MALHA, 10, LIMITES.cx), cz = limitar((+o.W || 0) / MALHA, 5, LIMITES.cz);
  const fbase = limitar(o.fbase, 7, LIMITES.fbase), fpar = limitar(o.fpar, 5, LIMITES.fpar), fgre = limitar(o.fgre, 3, [2, fpar]);
  return { L: cx * MALHA, W: cz * MALHA, H: (fbase + fpar) * FIADA, cx, cz, fbase, fpar, fgre, piso: fbase * FIADA, grelha: (fbase + fgre) * FIADA };
}

/** Corta um trecho de `n` meios tijolos em inteiros; `desloca` começa com meio, para desencontrar as juntas. */
function cortarTrecho(n: number, desloca = false): number[] {
  const out: number[] = [];
  for (let falta = n; falta > 0;) { const t = falta === 1 || (desloca && !out.length) ? 1 : 2; out.push(t); falta -= t; }
  return out;
}

function assentarTrecho(eixo: 'x' | 'z', de: number, ate: number, outro: number, desloca = false): TijoloNaMalha[] {
  let p = de;
  return cortarTrecho(Math.max(0, ate - de), desloca).map(t => {
    const b = eixo === 'x' ? { x: p, z: outro, w: t, d: 1 } : { x: outro, z: p, w: 1, d: t };
    p += t;
    return b;
  });
}

/** Fiada cheia da base: uma no comprimento e a seguinte atravessada, com as juntas desencontradas. */
export function montarFiadaBase(m: MedidasDaChurrasqueira, j: number): TijoloNaMalha[] {
  const [eixo, n, faixas] = j % 2 ? ['z', m.cz, m.cx] as const : ['x', m.cx, m.cz] as const;
  return Array.from({ length: faixas }, (_, i) => assentarTrecho(eixo, 0, n, i, i % 2 === 1)).flat();
}

/**
 * Fiada das paredes: fundo e dois lados, amarrados nos cantos. A primeira também fecha a frente, para segurar a brasa.
 * Do piso da brasa até a grelha sobem quatro pilaretes de meio tijolo encostados nos lados. A cada quatro fiadas, um tijolo
 * atravessado amarra o pilarete na parede. Eles descem até o piso porque tijolo saindo da parede não pode levar carga.
 */
export function montarFiadaParede(m: MedidasDaChurrasqueira, j: number): TijoloNaMalha[] {
  const impar = j % 2, fundo = impar ? assentarTrecho('x', 0, m.cx, 0) : assentarTrecho('x', 1, m.cx - 1, 0);
  const frente = j === 0 ? assentarTrecho('x', 1, m.cx - 1, m.cz - 1) : [];
  // Na primeira fiada, a frente já ocupa o lugar dos dois pilaretes de lá.
  const pilaretes = j >= m.fgre ? [] : j === 0 ? [1] : [1, m.cz - 1];
  const assentarLado = (x: number, dentro: number): TijoloNaMalha[] => {
    if (j % AMARRA !== 1 || !pilaretes.length) return [...assentarTrecho('z', impar, m.cz, x), ...pilaretes.map(z => ({ x: dentro, z, w: 1, d: 1 }))];
    return [...pilaretes.map(z => ({ x: Math.min(x, dentro), z, w: 2, d: 1 })), ...assentarTrecho('z', 2, m.cz - 1, x, true)];
  };
  return [...fundo, ...frente, ...assentarLado(0, 1), ...assentarLado(m.cx - 1, m.cx - 2)];
}

/** Distância mínima, em cm, de madeira e isopor até o fogo: a de um manual de churrasqueira a carvão (Weber). */
export const LONGE_DO_FOGO = 150;
/**
 * Por litro de massa assentada: cimento e cal em kg e areia em L, no traço 1:2:8 em volume. A refratária, em kg de pó, já
 * vem com a perda (40 kg/m² de parede nas fichas de fabricante). O peso da massa seca é estimativa.
 */
export const ARGAMASSA = { cimento: 0.195, cal: 0.175, areia: 1.17, refrataria: 1.8, kgPorL: 2 };
/** Tijolo quebrado no corte e no transporte. */
export const PERDA_DE_TIJOLO = 0.1;

export interface MateriaisDaChurrasqueira {
  inteiros: number; meios: number;
  /** Tijolos para comprar, com a perda. */
  tijolos: number;
  /** Litros de argamassa assentada fora do fogo e em contato com o calor. */
  comum: number; quente: number;
  /** Cimento e cal (kg), areia (L) e argamassa refratária (kg) para comprar, com a perda. */
  cimento: number; cal: number; areia: number; refrataria: number;
}

/** Litros de massa em volta de um tijolo: o espaço na malha menos o próprio tijolo. */
function calcularMassa(b: TijoloNaMalha): number {
  const t = TIJOLOS['macico'], medirLado = (n: number): number => n * MALHA - JUNTA;
  return (b.w * b.d * MALHA * MALHA * FIADA - medirLado(b.w) * medirLado(b.d) * t.h) / 1000;
}

/** A última fiada da base (o piso do braseiro) e as paredes pegam calor; o resto da base, não. */
export function calcularMateriaisChurrasqueira(o: Peca): MateriaisDaChurrasqueira {
  const m = medirChurrasqueira(o), perda = 1 + PERDA_DE_TIJOLO;
  const fria = Array.from({ length: m.fbase - 1 }, (_, j) => montarFiadaBase(m, j)).flat();
  const quente = [...montarFiadaBase(m, m.fbase - 1), ...Array.from({ length: m.fpar }, (_, j) => montarFiadaParede(m, j)).flat()];
  const todos = [...fria, ...quente], meios = todos.filter(b => b.w * b.d === 1).length, inteiros = todos.length - meios;
  const somar = (bs: TijoloNaMalha[]): number => bs.reduce((s, b) => s + calcularMassa(b), 0), lc = somar(fria), lq = somar(quente);
  return {
    inteiros, meios, tijolos: Math.ceil((inteiros + meios / 2) * perda), comum: lc, quente: lq,
    cimento: lc * perda * ARGAMASSA.cimento, cal: lc * perda * ARGAMASSA.cal, areia: lc * perda * ARGAMASSA.areia, refrataria: lq * ARGAMASSA.refrataria,
  };
}

/** Peso montado, sem a perda, e quanto ele carrega o piso, em kg por m². */
export function calcularPesoChurrasqueira(o: Peca): { kg: number; porM2: number } {
  const m = medirChurrasqueira(o), q = calcularMateriaisChurrasqueira(o);
  const kg = (q.inteiros + q.meios / 2) * TIJOLOS['macico'].kg + (q.comum + q.quente) * ARGAMASSA.kgPorL;
  return { kg, porM2: kg / (m.L * m.W / 1e4) };
}

/** Medida da grelha: 1 cm de folga de cada lado do vão, apoiada nos quatro pilaretes. */
export function medirGrelha(o: Peca): { L: number; W: number } {
  const m = medirChurrasqueira(o);
  return { L: m.L - 2 * MALHA - 1, W: m.W - MALHA - 1 };
}

const verificarBorda = (m: MedidasDaChurrasqueira, b: TijoloNaMalha): boolean => b.x === 0 || b.z === 0 || b.x + b.w === m.cx || b.z + b.d === m.cz;

function desenharMassa(m: MedidasDaChurrasqueira, P: (p: Parte) => void): void {
  const r = 0.9, e = MALHA - 2 * r;
  P({ k: 'argamassa', name: 'Massa da base', size: [m.L - 2 * r, m.piso - 0.4, m.W - 2 * r], pos: [0, (m.piso - 0.4) / 2, 0] });
  const subirMassa = (name: string, de: number, ate: number): void => {
    if (ate <= de) return;
    const h = ate - de - r, y = de + h / 2;
    P({ k: 'argamassa', name, size: [m.L - 2 * r, h, e], pos: [0, y, -m.W / 2 + MALHA / 2] });
    for (const s of [-1, 1]) P({ k: 'argamassa', name, size: [e, h, m.W - 2 * r], pos: [s * (m.L / 2 - MALHA / 2), y, 0] });
  };
  subirMassa('Massa da parede', m.piso, m.grelha);
  subirMassa('Massa acima da grelha', m.grelha, m.H);
}

function desenharGrelha(o: Peca, m: MedidasDaChurrasqueira, P: (p: Parte) => void): void {
  const g = medirGrelha(o), y = m.grelha + 0.4, cz = MALHA / 2, n = Math.max(4, Math.round(g.L / 5));
  P({ k: 'brasa', name: 'Brasa', size: [m.L - 2 * MALHA - 4, 4, m.W - 2 * MALHA - 4], pos: [0, m.piso + 2, 0] });
  for (const s of [-1, 1]) P({ k: 'grelha', name: 'Grelha', size: [g.L, 0.8, 0.8], pos: [0, y, cz + s * (g.W / 2 - 0.4)] });
  for (let i = 0; i <= n; i++) P({ k: 'grelha', name: 'Grelha', size: [0.6, 0.6, g.W], pos: [(i / n - 0.5) * (g.L - 0.6), y, cz] });
}

/** Tijolos, massa, brasa e grelha. Dentro da base, os tijolos escondidos contam no material, mas não são desenhados. */
export function desenharChurrasqueira(o: Peca, P: (p: Parte) => void): void {
  const m = medirChurrasqueira(o), t = TIJOLOS['macico'];
  const assentar = (bs: TijoloNaMalha[], fiada: number, name: string): void => bs.forEach(b => P({
    k: 'tijolo', name, size: [b.w * MALHA - JUNTA, t.h, b.d * MALHA - JUNTA], col: t.cor,
    pos: [(b.x + b.w / 2) * MALHA - m.L / 2, fiada * FIADA + t.h / 2 + 0.5, (b.z + b.d / 2) * MALHA - m.W / 2],
  }));
  for (let j = 0; j < m.fbase; j++) {
    const piso = j === m.fbase - 1, bs = montarFiadaBase(m, j);
    assentar(piso ? bs : bs.filter(b => verificarBorda(m, b)), j, piso ? 'Piso do braseiro' : 'Tijolo da base');
  }
  for (let j = 0; j < m.fpar; j++) assentar(montarFiadaParede(m, j), m.fbase + j, j < m.fgre ? 'Parede até a grelha' : 'Parede acima da grelha');
  desenharMassa(m, P);
  desenharGrelha(o, m, P);
}
