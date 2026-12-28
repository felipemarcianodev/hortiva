/** Descrição pura do fogo da churrasqueira (sem three.js): carvões, chamas, faíscas e fumaça num instante. É só visual, não cálculo de calor. */
import { box, MALHA, medirChurrasqueira } from '../../../../dominio';
import type { Contexto } from '../../../../dominio';
import type { Vet } from './descricao';
import { transformacaoDoGrupo } from './descricao';
import { semente } from './descricao-aquario';

/** Braseiro de uma churrasqueira: centro, giro, meia-medida do leito e as alturas do carvão, da grelha e do fim da fumaça, em cm. */
export interface Fogo { id: string; cx: number; cz: number; rotY: number; mx: number; mz: number; leito: number; grelha: number; topo: number; carvoes: number; chamas: number }

/** Uma peça da animação: onde está, o tamanho em cada eixo e o calor de 0 (apagado) a 1. */
export interface Particula { pos: Vet; escala: Vet; calor: number }

const ALTURA_DO_CARVAO = 4;
const SUBIDA_DA_FUMACA = 70;
export const FAISCAS = 8;
export const BAFORADAS = 36;

export function listarFogos(ctx: Contexto): Fogo[] {
  return ctx.objs.filter(o => o.type === 'churrasqueira').map(o => {
    const m = medirChurrasqueira(o), B = box(ctx, o), mx = m.L / 2 - MALHA - 5, mz = m.W / 2 - MALHA - 4, area = 4 * mx * mz;
    return {
      id: o.id, cx: B.cx, cz: B.cz, rotY: transformacaoDoGrupo(ctx, o)?.rotY ?? 0, mx, mz, leito: B.y0 + m.piso + ALTURA_DO_CARVAO, grelha: B.y0 + m.grelha,
      topo: Math.max(B.y0 + m.grelha + 5, Math.min(ctx.cfg.rh, B.y0 + m.grelha + SUBIDA_DA_FUMACA)),
      carvoes: Math.min(90, Math.max(12, Math.round(area / 25))), chamas: Math.min(40, Math.max(6, Math.round(area / 60))),
    };
  });
}

/** Leva um ponto do braseiro (x e z a partir do centro da peça) para o cômodo, com o giro dela. */
function situarPonto(f: Fogo, x: number, y: number, z: number): Vet {
  const c = Math.cos(f.rotY), s = Math.sin(f.rotY);
  return [f.cx + x * c + z * s, y, f.cz - x * s + z * c];
}

const espalhar = (i: number, k: number, meia: number): number => (2 * semente(i * 5 + k) - 1) * meia;

/** Carvão parado, que clareia e escurece como brasa. */
export function animarCarvao(f: Fogo, i: number, t: number): Particula {
  const r = 1.8 + 1.4 * semente(i + 0.3);
  return {
    pos: situarPonto(f, espalhar(i, 1, f.mx), f.leito + 0.3, espalhar(i, 2, f.mz)), escala: [r, r * 0.7, r * 0.85],
    calor: 0.5 + 0.3 * Math.sin(t * (0.8 + semente(i)) + i * 1.7) + 0.2 * Math.sin(t * 2.3 + i),
  };
}

/** Chama que treme e nunca passa da grelha. `pos` é o pé dela; a escala é o raio e a altura. */
export function animarChama(f: Fogo, i: number, t: number): Particula {
  const vao = f.grelha - f.leito - 1, treme = 0.62 + 0.24 * Math.sin(t * (6 + 4 * semente(i)) + i * 2.1) + 0.14 * Math.sin(t * 13 + i * 3.7);
  const h = vao * (0.45 + 0.55 * semente(i + 0.6)) * treme, r = Math.min(3, 1.6 + vao * 0.07);
  return { pos: situarPonto(f, espalhar(i, 3, f.mx * 0.9), f.leito, espalhar(i, 4, f.mz * 0.85)), escala: [r, h, r], calor: treme };
}

/** Faísca que sobe depressa, encolhe e recomeça na brasa. */
export function animarFaisca(f: Fogo, i: number, t: number): Particula {
  const v = (semente(i + 0.15) + t * (0.35 + 0.3 * semente(i + 0.45))) % 1, r = 0.45 * (1 - v);
  return {
    pos: situarPonto(f, espalhar(i, 6, f.mx * 0.7) + 3 * Math.sin(t * 3 + i), f.leito + (f.topo - f.leito) * 0.6 * v, espalhar(i, 7, f.mz * 0.7)),
    escala: [r, r, r], calor: 1 - v,
  };
}

/** Fumaça que sai da grelha, sobe com um balanço, cresce e some lá em cima. */
export function animarFumaca(f: Fogo, i: number, t: number): Particula {
  const v = (i / BAFORADAS + t * 0.16) % 1, r = (4 + 8 * v) * Math.min(1, v * 6, (1 - v) * 2), abre = 0.5 + 0.35 * v;
  return {
    pos: situarPonto(f, espalhar(i, 8, f.mx * abre) + 5 * v * Math.sin(t * 0.9 + i), f.grelha + (f.topo - f.grelha) * v, espalhar(i, 9, f.mz * abre) + 4 * v * Math.cos(t * 0.7 + i)),
    escala: [r, r, r], calor: 0,
  };
}
