/** Geometria pura da cena: superfície tocada pelo raio (surfAt) e vistas da câmera (view). Sem three.js. */
import type { Caixa3D, Config } from '../../../../dominio';
import type { Superficie } from './eventos';
import type { Vet } from './descricao';

/**
 * Onde o raio encontra o piso ou uma das paredes (fundo, esquerda, direita) dentro do cômodo.
 * Devolve a interseção mais próxima da câmera, como o `surfAt` do protótipo.
 */
export function superficieNoRaio(cfg: Pick<Config, 'rw' | 'rd' | 'rh'>, origem: Vet, dir: Vet): Superficie | null {
  const o = origem, d = dir;
  const cand: Array<{ t: number; s: Superficie }> = [];
  const tst = (t: number, kind: 'piso' | 'parede', wall?: 'fundo' | 'esq' | 'dir') => {
    if (!(t > 0)) return;
    const p: Vet = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    if (p[0] >= -0.5 && p[0] <= cfg.rw + 0.5 && p[1] >= -0.5 && p[1] <= cfg.rh + 0.5 && p[2] >= -0.5 && p[2] <= cfg.rd + 0.5) {
      cand.push({ t, s: wall ? { kind, wall, p } : { kind, p } });
    }
  };
  if (d[1] < 0) tst(-o[1] / d[1], 'piso');
  if (d[2] < 0) tst(-o[2] / d[2], 'parede', 'fundo');
  if (d[0] < 0) tst(-o[0] / d[0], 'parede', 'esq');
  if (d[0] > 0) tst((cfg.rw - o[0]) / d[0], 'parede', 'dir');
  cand.sort((a, b) => a.t - b.t);
  return cand[0]?.s ?? null;
}

/**
 * Quanto multiplicar o arraste da vista para o ponto tocado acompanhar o dedo. A câmera mede o arraste pela distância até o
 * alvo dela; com o alvo perto e o objeto longe, a tela quase não andava. `ponto` e `alvo` são as distâncias à frente da câmera.
 */
export const calcularForcaArraste = (ponto: number, alvo: number): number =>
  ponto > 0 && alvo > 0 ? Math.min(40, Math.max(0.1, ponto / alvo)) : 1;

export type NomeDaVista = 'iso' | 'top' | 'front' | 'sel';

/** Alvo e posição da câmera de cada vista (função `view` do protótipo). */
export function calcularVista(
  v: NomeDaVista, cfg: Pick<Config, 'rw' | 'rd' | 'rh'>, aspecto: number, caixaSel: Caixa3D | null,
): { alvo: Vet; posicao: Vet } {
  let cx = cfg.rw / 2, cz = cfg.rd / 2, cy = 60, b = Math.max(cfg.rw, cfg.rd, cfg.rh);
  if (v === 'sel' && caixaSel) {
    const B = caixaSel;
    cx = B.cx; cz = B.cz; cy = (B.y0 + B.y1) / 2;
    b = Math.max(B.w, B.d, B.y1 - B.y0, 40) * 1.3;
  }
  if (v !== 'sel' && aspecto >= 1.25) { cy = Math.min(cfg.rh * 0.35, 90); b *= 0.84; }
  const alvo: Vet = [cx, cy, cz];
  let posicao: Vet;
  if (v === 'top') posicao = [cx + 0.01, cy + b * 1.9, cz + 0.01];
  else if (v === 'front') posicao = [cx, cy + b * 0.15, cz + b * 1.8];
  else posicao = [cx + b * 0.9, cy + b * 0.85, cz + b * 1.35];
  return { alvo, posicao };
}
