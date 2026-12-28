/**
 * Resistência de estruturas de madeira (Hortiva): vigas biapoiadas, chance de falha e tombamento. TypeScript puro, sem peça nem projeto.
 * Medidas em cm, cargas em kg, tensões em MPa e flechas em mm.
 */

/**
 * Madeira sem classificação, em lugar úmido: classe C14 da EN 338 (resistência à flexão que 95% das peças superam), variação
 * lognormal, e os fatores da NBR 7190-1:2022 para a classe de umidade 4, com água parada em cima: `parada` é carga permanente,
 * e `comTempo` é 1 mais a fluência.
 */
export const MADEIRA_FRACA = { resistencia: 14, variacao: 0.3, modulo: 6000, parada: 0.42, comTempo: 3, seguranca: 1.4, flecha: 200 };
/** Dispersão da carga e das medidas da madeira, somada à da resistência na conta da chance. */
const INCERTEZA_DA_CARGA = 0.1;
const G = 9.81;

export interface Secao { b: number; h: number; /** Peças iguais, lado a lado. */ n: number }
/** `centro` a partir do meio do vão; `largura` é o trecho apoiado (0 = num ponto só). */
export interface CargaNaViga { kg: number; centro: number; largura: number }
export interface EsforcoDaViga { /** N·mm */ momento: number; tensao: number; flecha: number; /** Maior apoio, em kg. */ apoio: number }

const FATIAS = 40, PONTOS = 200;

/** Viga apoiada nas duas pontas, por superposição de cargas pontuais. */
export function calcularViga(vao: number, s: Secao, cargas: CargaNaViga[]): EsforcoDaViga {
  if (!(vao > 0) || !(s.b > 0) || !(s.h > 0) || !(s.n > 0)) throw new RangeError('Vão e seção precisam ser maiores que zero.');
  const L = vao * 10, inercia = s.n * s.b * s.h ** 3 / 12 * 1e4, moduloResistente = s.n * s.b * s.h ** 2 / 6 * 1e3;
  const pontos = cargas.flatMap(c => {
    const q = c.largura > 0 ? FATIAS : 1;
    return Array.from({ length: q }, (_, i) => ({ P: c.kg * G / q, a: Math.min(L, Math.max(0, L / 2 + 10 * (c.centro - c.largura / 2 + (i + 0.5) * c.largura / q))) }));
  });
  let momento = 0, flecha = 0;
  for (let i = 1; i < PONTOS; i++) {
    const x = L * i / PONTOS;
    let m = 0, y = 0;
    for (const { P, a } of pontos) {
      const [u, b] = x <= a ? [x, L - a] : [L - x, a];
      m += P * b * u / L;
      y += P * b * u * (L ** 2 - b ** 2 - u ** 2) / (6 * MADEIRA_FRACA.modulo * inercia * L);
    }
    momento = Math.max(momento, m); flecha = Math.max(flecha, y);
  }
  const direita = pontos.reduce((t, p) => t + p.P * p.a / L, 0), total = pontos.reduce((t, p) => t + p.P, 0);
  return { momento, tensao: momento / moduloResistente, flecha, apoio: Math.max(direita, total - direita) / G };
}

/** Função de distribuição da normal padrão (Abramowitz e Stegun 26.2.17, erro abaixo de 1e-7). */
export function calcularNormal(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const cauda = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - cauda : cauda;
}

/** Desvio do logaritmo de uma lognormal com esse coeficiente de variação. */
const medirDispersao = (cv: number): number => Math.sqrt(Math.log(1 + cv ** 2));

export interface Seguranca { /** Resistência de 95% das peças dividida pela tensão. */ folga: number; /** Chance de falha no modelo, de 0 a 1. Serve para comparar opções, não como promessa: não vê nó, broca nem junta frouxa. */ chance: number }

/** Compara a tensão com a resistência da madeira fraca sob carga parada. */
export function compararResistencia(tensao: number): Seguranca {
  if (!(tensao > 0)) return { folga: Infinity, chance: 0 };
  const m = MADEIRA_FRACA, resistencia = m.resistencia * m.parada, s = medirDispersao(m.variacao);
  const mediana = resistencia * Math.exp(1.645 * s);
  return { folga: resistencia / tensao, chance: calcularNormal(Math.log(tensao / mediana) / Math.hypot(s, medirDispersao(INCERTEZA_DA_CARGA))) };
}

/**
 * Carga máxima, em kg, sobre um trecho no meio do vão, já descontado o peso próprio espalhado: pela resistência, com a
 * segurança da norma, e pela flecha depois de anos.
 */
export function calcularCargaMaxima(vao: number, s: Secao, largura: number, proprio = 0): number {
  const m = MADEIRA_FRACA, um = calcularViga(vao, s, [{ kg: 1, centro: 0, largura: Math.min(largura, vao) }]), peso = calcularViga(vao, s, [{ kg: proprio, centro: 0, largura: vao }]);
  return Math.max(0, Math.min((m.resistencia * m.parada / m.seguranca - peso.tensao) / um.tensao, (vao * 10 / m.flecha / m.comTempo - peso.flecha) / um.flecha));
}

export interface Tombamento { /** Empurrão horizontal no tampo, em kgf. */ empurrao: number; /** Inclinação em que cai sozinha, em graus. */ angulo: number }

/** Corpo rígido apoiado numa base: `meiaBase` vai do centro até a ponta do apoio, e `lado` é quanto o peso está fora do centro. Vale o lado mais fácil de tombar. */
export function calcularTombamento(meiaBase: number, altura: number, pesos: Array<{ kg: number; altura: number; lado?: number }>): Tombamento {
  const kg = pesos.reduce((t, p) => t + p.kg, 0);
  if (!(kg > 0) || !(altura > 0)) return { empurrao: 0, angulo: 0 };
  const centro = pesos.reduce((t, p) => t + p.kg * p.altura, 0) / kg;
  const braco = Math.max(0, meiaBase - Math.abs(pesos.reduce((t, p) => t + p.kg * (p.lado ?? 0), 0) / kg));
  return { empurrao: kg * braco / altura, angulo: Math.atan2(braco, centro) * 180 / Math.PI };
}
