/**
 * Gancho de teste para o Playwright (Fase 8). A cena é WebGL: o teste não enxerga as peças como elementos da página,
 * então precisa saber em que ponto da tela clicar. Quando `localStorage['hortiva-e2e']` vale '1', a cena publica
 * `window.__hortivaE2E` com funções que convertem peças e pontos do cômodo em coordenadas de tela e que devolvem o estado.
 * Sem a chave nada é publicado e o comportamento do app não muda. Só leitura: o gancho nunca altera o projeto.
 */
import { Box3, Vector3 } from 'three';
import type { Camera, Object3D } from 'three';
import { box, levels, porId } from '../../../../dominio';
import type { Projeto, Resultado } from '../../../../dominio';
import type { Vet } from './descricao';

export const CHAVE_E2E = 'hortiva-e2e';

export interface PontoDeTela { x: number; y: number }
type Retangulo = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

export interface GanchoE2E {
  pronto: true;
  /** Projeto normalizado que a cena está mostrando (cópia: mexer nela não muda o app). */
  projeto(): Projeto | null;
  /** Textos dos avisos do projeto. */
  avisos(): string[];
  /** Ponto da tela de um ponto do cômodo (cm), ou null se estiver atrás da câmera. */
  pontoNaTela(p: Vet): PontoDeTela | null;
  /** Ponto da tela de uma peça: o topo ou o centro da caixa que envolve as malhas dela. */
  pecaNaTela(id: string, onde?: 'topo' | 'centro'): PontoDeTela | null;
  /** Ponto da tela do centro de um andar (prateleira, tampo, andar) da peça que os tem. */
  nivelNaTela(id: string, indice: number): PontoDeTela | null;
  /** Ponto da tela de uma bolinha do cano selecionado: 'a' (saída), 'w' (curva) ou 'b' (chegada). */
  alcaNaTela(id: string, alca: 'a' | 'w' | 'b' | 'y'): PontoDeTela | null;
}

export interface DependenciasDoGancho {
  camera: Camera;
  tela: HTMLElement;
  raiz: Object3D;
  resultado: () => Resultado | null;
}

/** Converte um ponto do mundo em coordenadas do cliente (as mesmas de `clientX` e `clientY`). */
export function projetarNaTela(p: Vet, camera: Camera, ret: Retangulo): PontoDeTela | null {
  camera.updateMatrixWorld();
  const v = new Vector3(p[0], p[1], p[2]).project(camera);
  if (!Number.isFinite(v.x) || v.z > 1) return null;
  return { x: ret.left + (v.x + 1) / 2 * ret.width, y: ret.top + (1 - v.y) / 2 * ret.height };
}

/** Caixa que envolve as malhas visíveis de uma peça (ou só a bolinha `alca`), sem os fantasmas. */
export function caixaDasMalhas(raiz: Object3D, id: string, alca?: string): Box3 | null {
  const caixa = new Box3();
  raiz.updateMatrixWorld(true);
  raiz.traverse(o => {
    const d = o.userData;
    if (d['id'] !== id || d['ghost'] || !o.visible) return;
    if (alca ? d['h'] !== alca : d['h']) return;
    caixa.union(new Box3().setFromObject(o));
  });
  return caixa.isEmpty() ? null : caixa;
}

export function criarGancho(dep: DependenciasDoGancho): GanchoE2E {
  const ponto = (p: Vet): PontoDeTela | null => projetarNaTela(p, dep.camera, dep.tela.getBoundingClientRect());
  const projeto = (): Projeto | null => dep.resultado()?.projeto ?? null;
  return {
    pronto: true,
    projeto: () => { const p = projeto(); return p ? structuredClone(p) : null; },
    avisos: () => dep.resultado()?.avisos.map(a => a.texto) ?? [],
    pontoNaTela: ponto,
    pecaNaTela: (id, onde = 'topo') => {
      const c = caixaDasMalhas(dep.raiz, id);
      if (!c) return null;
      const m = c.getCenter(new Vector3());
      return ponto([m.x, onde === 'topo' ? c.max.y : m.y, m.z]);
    },
    nivelNaTela: (id, indice) => {
      const p = projeto(), t = p && porId(p, id);
      if (!p || !t) return null;
      const n = levels(p, t)[indice];
      if (!n) return null;
      const B = box(p, t);
      return ponto([B.cx, +t.y + n.y, B.cz]);
    },
    alcaNaTela: (id, alca) => {
      const c = caixaDasMalhas(dep.raiz, id, alca);
      if (!c) return null;
      const m = c.getCenter(new Vector3());
      return ponto([m.x, m.y, m.z]);
    },
  };
}

interface JanelaComGancho {
  localStorage?: Pick<Storage, 'getItem'>;
  __hortivaE2E?: GanchoE2E;
}

/** Publica o gancho na janela se a chave de teste estiver ligada. Devolve a função que o retira, ou null se nada foi publicado. */
export function instalarGanchoSeAtivo(janela: JanelaComGancho, dep: DependenciasDoGancho): (() => void) | null {
  let ligado = false;
  try { ligado = janela.localStorage?.getItem(CHAVE_E2E) === '1'; } catch { /* armazenamento bloqueado: segue sem o gancho */ }
  if (!ligado) return null;
  const gancho = criarGancho(dep);
  janela.__hortivaE2E = gancho;
  return () => { if (janela.__hortivaE2E === gancho) delete janela.__hortivaE2E; };
}
