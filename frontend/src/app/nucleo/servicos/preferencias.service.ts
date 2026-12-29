import { Injectable, signal, untracked } from '@angular/core';
import { normalizarSelecao, SELECAO_PADRAO, type PreferenciasDeSelecao } from '../../paginas/simulador/cena/estados';
import type { OpcoesDaCena, VistaDaCamera } from '../../paginas/simulador/cena/eventos';

/** Chave das preferências da interface no navegador. Ficam fora do projeto: não entram no desfazer nem no servidor. */
export const CHAVE_DAS_PREFERENCIAS = 'hortiva-preferencias';
/** De quantos projetos o navegador lembra a câmera e a peça selecionada (os mais recentes). */
const PROJETOS_LEMBRADOS = 50;
const ABAS = ['pecas', 'comodo', 'mat', 'montar'] as const;

/** Como a pessoa deixou a tela neste aparelho. */
export interface PreferenciasDaTela {
  opcoes: OpcoesDaCena;
  aba: (typeof ABAS)[number];
  /** Grupos abertos nos botões de adicionar peça. */
  grupos: string[];
  /** Passo dos botões de mover, em cm. */
  passo: number;
  /** Filtro da lista de projetos (0 = todas as situações) e dos registros do caderno (0 = todos). */
  situacao: number;
  registros: number;
  /** Por projeto. */
  vistas: Record<string, VistaDaCamera>;
  selecionadas: Record<string, string>;
}

const PADRAO: PreferenciasDaTela = {
  opcoes: { guias: true, soEmCotacao: false, animar: true, girarComUmDedo: false },
  aba: 'pecas', grupos: ['Madeira'], passo: 5, situacao: 0, registros: 0, vistas: {}, selecionadas: {},
};

const ponto = (p: unknown): p is [number, number, number] => Array.isArray(p) && p.length === 3 && p.every(n => Number.isFinite(n));
const mapa = <T>(v: unknown, vale: (x: any) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([, x]) => vale(x))) as Record<string, T>;
/** Regrava a chave no fim, para as mais antigas saírem primeiro. */
const comRecente = <T>(m: Record<string, T>, k: string, v: T): Record<string, T> =>
  Object.fromEntries([...Object.entries(m).filter(([x]) => x !== k), [k, v] as [string, T]].slice(-PROJETOS_LEMBRADOS));

/** Aceita só o que tem o formato certo; o resto fica no padrão. */
function normalizarTela(v: any): PreferenciasDaTela {
  const t = v && typeof v === 'object' ? v : {}, inteiro = (n: unknown, d: number): number => Number.isInteger(n) && (n as number) >= 0 ? n as number : d;
  const opcoes = { ...PADRAO.opcoes };
  // "Girar vista" não é lembrado: ligado sem querer, a tela deixaria de ser arrastada em toda abertura.
  for (const k of ['guias', 'soEmCotacao', 'animar'] as const) if (typeof t.opcoes?.[k] === 'boolean') opcoes[k] = t.opcoes[k];
  return {
    opcoes, aba: ABAS.includes(t.aba) ? t.aba : PADRAO.aba,
    grupos: Array.isArray(t.grupos) ? t.grupos.filter((g: unknown) => typeof g === 'string') : PADRAO.grupos,
    passo: [1, 5, 10, 25].includes(t.passo) ? t.passo : PADRAO.passo, situacao: inteiro(t.situacao, 0), registros: inteiro(t.registros, 0),
    vistas: mapa(t.vistas, x => ponto(x?.pos) && ponto(x?.alvo)), selecionadas: mapa(t.selecionadas, x => typeof x === 'string'),
  };
}

/** Preferências da interface neste aparelho: a aparência da seleção e como a pessoa deixou a tela. */
@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  private readonly lidas = this.ler();
  readonly selecao = signal<PreferenciasDeSelecao>(normalizarSelecao(this.lidas?.selecao));
  readonly tela = signal<PreferenciasDaTela>(normalizarTela(this.lidas?.tela));

  alterarSelecao(parcial: Partial<PreferenciasDeSelecao>): void {
    this.selecao.set(normalizarSelecao({ ...this.selecao(), ...parcial }));
    this.gravar();
  }

  restaurarPadrao(): void {
    this.selecao.set({ ...SELECAO_PADRAO });
    this.gravar();
  }

  /** Guarda o que mudou na tela. Pode ser chamada de um `effect`: não cria dependência e ignora valor repetido. */
  lembrar(parcial: Partial<PreferenciasDaTela>): void {
    untracked(() => {
      const nova = { ...this.tela(), ...parcial };
      if (JSON.stringify(nova) === JSON.stringify(this.tela())) return;
      this.tela.set(nova);
      this.gravar();
    });
  }

  lembrarVista(projeto: string, vista: VistaDaCamera): void { untracked(() => this.lembrar({ vistas: comRecente(this.tela().vistas, projeto, vista) })); }
  esquecerVista(projeto: string): void {
    untracked(() => { const { [projeto]: _, ...vistas } = this.tela().vistas; this.lembrar({ vistas }); });
  }
  lembrarSelecionada(projeto: string, id: string): void { untracked(() => this.lembrar({ selecionadas: comRecente(this.tela().selecionadas, projeto, id) })); }

  private ler(): { selecao?: PreferenciasDeSelecao; tela?: unknown } | null {
    try { return JSON.parse(globalThis.localStorage?.getItem(CHAVE_DAS_PREFERENCIAS) ?? 'null'); } catch { return null; }
  }

  private gravar(): void {
    try { globalThis.localStorage?.setItem(CHAVE_DAS_PREFERENCIAS, JSON.stringify({ selecao: this.selecao(), tela: this.tela() })); } catch { /* sem armazenamento: vale só nesta sessão */ }
  }
}
