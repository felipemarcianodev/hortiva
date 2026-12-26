import type { PreferenciasDeSelecao } from './estados';
// Contrato entre a cena 3D e o resto do app (ADR-004): a cena recebe o Resultado e devolve eventos.

export interface OpcoesDaCena {
  guias: boolean;
  soEmCotacao: boolean;
  /** Peixes e água em movimento; desligado, a cena só redesenha quando algo muda. */
  animar?: boolean;
  /** Arrastar com um dedo (ou o botão esquerdo) leva a vista para o lado, em vez de girar ou mover peças. */
  moverVista?: boolean;
  /** Aparência da seleção (preferência do usuário); sem ela, vale o padrão. */
  selecao?: PreferenciasDeSelecao;
}

/** Modo de escolha (startPick do protótipo): a cena aceita só as peças elegíveis. */
export interface ModoEscolha {
  pecaId: string;
  campo: string;
  elegiveis: string[];
}

export interface Superficie {
  kind: 'piso' | 'parede';
  wall?: 'fundo' | 'esq' | 'dir';
  p: [number, number, number];
  iso?: string;
}

export type EventoCena =
  | { tipo: 'selecionar'; pecaId: string | null }
  /** Fim do arraste: campos novos da peça, como o drop() do protótipo grava. */
  | { tipo: 'alterar'; pecaId: string; patch: Record<string, unknown>; /** Peça em que a arrastada foi empilhada ('' = chão). */ sobre?: string }
  | { tipo: 'menuPeca'; pecaId: string; clienteX: number; clienteY: number }
  | { tipo: 'menuSuperficie'; superficie: Superficie; clienteX: number; clienteY: number; vista?: 'conf' | 'confteto' }
  | { tipo: 'escolhida'; pecaId: string };
