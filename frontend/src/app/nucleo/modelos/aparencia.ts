/** Paletas de cores (o número é o mesmo da API). O claro e o escuro seguem o aparelho. */
export type Paleta = 1 | 2;

export interface OpcaoDePaleta { valor: Paleta; nome: string; atributo: string; amostras: [string, string, string] }

export const PALETA_PADRAO: Paleta = 1;

/** `atributo` é o `data-paleta` do `html`, usado em `tema/_variaveis.scss`. */
export const PALETAS: readonly OpcaoDePaleta[] = [
  { valor: 1, nome: 'Sálvia', atributo: 'salvia', amostras: ['#e5f0e9', '#3a7657', '#22302a'] },
  { valor: 2, nome: 'Brisa', atributo: 'brisa', amostras: ['#e0eff3', '#28748a', '#1f2e35'] },
];

export const ehPaleta = (v: unknown): v is Paleta => PALETAS.some(p => p.valor === v);
