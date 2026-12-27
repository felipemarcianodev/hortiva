/** Catálogo das plantas que o canteiro mostra (Hortiva). Fica à parte para as constantes poderem usá-lo. */

/** Medidas de uma planta adulta, em cm. */
export interface PlantaDaHorta { nome: string; alt: number; larg: number }
export const PLANTAS_DA_HORTA: Record<string, PlantaDaHorta> = {
  alface: { nome: 'Alface', alt: 14, larg: 24 },
  roxa: { nome: 'Alface roxa', alt: 13, larg: 22 },
  cebolinha: { nome: 'Cebolinha', alt: 28, larg: 14 },
  couve: { nome: 'Couve', alt: 38, larg: 26 },
  tagete: { nome: 'Tagete', alt: 20, larg: 20 },
  margarida: { nome: 'Margarida', alt: 28, larg: 20 },
  lavanda: { nome: 'Lavanda', alt: 34, larg: 20 },
  zinia: { nome: 'Zínia', alt: 32, larg: 20 },
  morango: { nome: 'Morango', alt: 15, larg: 24 },
  pimenta: { nome: 'Pimenta', alt: 38, larg: 24 },
  tomate: { nome: 'Tomate-cereja', alt: 85, larg: 24 },
  limao: { nome: 'Limoeiro anão', alt: 110, larg: 60 },
};

const VERDURAS = ['alface', 'cebolinha', 'roxa', 'couve'], FLORES = ['tagete', 'margarida', 'lavanda', 'zinia'];
/** O que o canteiro mostra. Vazio, o padrão, é a mistura. */
export const HORTAS: Array<[string, string, string[]]> = [
  ['', 'Verduras e flores', VERDURAS.flatMap((v, i) => [v, FLORES[i]])], ['verduras', 'Só verduras', VERDURAS], ['flores', 'Só flores', FLORES], ['nada', 'Só terra', []],
];
export const FRUTAS: Array<[string, string]> = [['', 'Nenhuma'], ...['morango', 'tomate', 'pimenta', 'limao'].map((k): [string, string] => [k, PLANTAS_DA_HORTA[k].nome])];
