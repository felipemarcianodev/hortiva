/**
 * Cores dos estados das peças no 3D (Hortiva), num lugar só: selecionada, passando o mouse, elegível no modo
 * de escolha e alvo do empilhar. O protótipo usava uma caixa de 1 px em laranja (0xf08a5d), que some contra a
 * madeira; a seleção agora tem contorno grosso e cor escolhida pelo usuário (plano de UX de 18/12/2026).
 */

export type EspessuraDoContorno = 'fino' | 'medio' | 'forte';

export interface PreferenciasDeSelecao {
  /** Cor da seleção em hexadecimal (#rrggbb). */
  cor: string;
  contorno: EspessuraDoContorno;
}

/** Cores prontas: todas contrastam com a madeira laranja, a água azul e o piso cinza-esverdeado. */
export const CORES_DE_SELECAO: ReadonlyArray<{ cor: string; nome: string }> = [
  { cor: '#ff2bd6', nome: 'Magenta' },
  { cor: '#00c2ff', nome: 'Ciano' },
  { cor: '#ffe600', nome: 'Amarelo' },
  { cor: '#ff3b30', nome: 'Vermelho' },
  { cor: '#7c4dff', nome: 'Roxo' },
  { cor: '#ffffff', nome: 'Branco' },
];

/** Magenta: o único tom que se destaca ao mesmo tempo da madeira, da água azul, do vidro e do piso (o ciano some no tambor). */
export const SELECAO_PADRAO: PreferenciasDeSelecao = { cor: '#ff2bd6', contorno: 'medio' };

/** Espessura do contorno em cm, somada de cada lado da peça. */
export const ESPESSURAS: Record<EspessuraDoContorno, number> = { fino: 0.8, medio: 1.6, forte: 2.8 };

/** Opacidade do véu da cor de seleção sobre a peça, por espessura do contorno. */
export const VEU: Record<EspessuraDoContorno, number> = { fino: 0.12, medio: 0.2, forte: 0.3 };

export const ESTADOS = {
  /** Peça que pode ser escolhida no modo de escolha. */
  elegivel: 0x2ecc71,
  /** Peça que vai receber a outra ao soltar (empilhar). */
  alvo: 0xb6ff5c,
} as const;

/** `#rrggbb` válido? */
export const corValida = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** `#rrggbb` para o número que o three.js usa. */
export const corEmNumero = (hex: string): number => parseInt(hex.slice(1), 16);

/** Lê preferências gravadas, trocando o que estiver inválido pelo padrão. */
export function normalizarSelecao(v: unknown): PreferenciasDeSelecao {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const contorno = o['contorno'] === 'fino' || o['contorno'] === 'forte' || o['contorno'] === 'medio' ? o['contorno'] : SELECAO_PADRAO.contorno;
  return { cor: corValida(o['cor']) ? (o['cor'] as string).toLowerCase() : SELECAO_PADRAO.cor, contorno };
}
