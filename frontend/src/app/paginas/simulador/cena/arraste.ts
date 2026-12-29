/**
 * Lógica pura do arraste (o `pointermove` e o `drop()` do protótipo), sem three.js.
 * A cena traduz o ponteiro em um `Raio` (interseções com planos e peças) e chama `moverPeca`/`moverCano`,
 * que mutam a cópia de trabalho da peça (o rascunho) e dizem o que flutua e onde cai.
 * No fim do arraste, `patchDoArraste`/`patchDoCano` devolvem os campos que o `drop()` gravaria.
 */
import { aguasDe, areiaDe, AX, box, cobreTudo, verificarAguaVista, ficaNaAgua, conjuntoEncostado, porBalde, sifaoDe, tocouNoBalde, EMPILHAVEIS, fp, furInfo, giroAtual, height, jw, levels, PLACE, placeOn, porId, proximoGiro, route } from '../../../../dominio';
import type { Contexto, Peca } from '../../../../dominio';
import type { VisualArraste, Vet } from './descricao';

/** O que o ponteiro enxerga neste instante. A cena implementa com o raycaster. */
export interface Raio {
  /** Interseção do raio com o plano `eixo = valor` (x, y ou z); null se paralelo ou atrás da câmera. */
  plano(eixo: 'x' | 'y' | 'z', valor: number): Vet | null;
  /** Todas as peças acertadas, da mais próxima para a mais distante (sem as bolinhas). */
  acertos(): Array<{ id?: string; fantasma: boolean; ponto: Vet }>;
  /** Primeiro ponto e normal (em coordenadas do mundo) em que o raio toca a peça `id`. */
  faceDe(id: string): { ponto: Vet; normal: Vet } | null;
  /** Interseção com o plano vertical que passa por `ponto` e fica de frente para a câmera. */
  vertical(ponto: Vet): Vet | null;
  /** Coordenada Y na tela (em pixels do cliente) de um ponto do mundo. */
  telaY(ponto: Vet): number;
  /** Y do ponteiro na tela. */
  clienteY: number;
}

export interface EstadoArraste {
  /** Alça do cano: 'a' saída, 'w' curva, 'b' chegada, 'y' altura da curva. */
  cano?: 'a' | 'w' | 'b' | 'y';
  /** Trecho reto do cano pego pelo corpo: só a profundidade (`wz`) ou só o lado (`wx`) muda. */
  trecho?: 'wx' | 'wz';
  /** Alça de altura: diferença entre a altura da curva e o ponto tocado. */
  dy?: number;
  hy?: number;
  py: number;
  wasOn: boolean;
  gy: number;
  dx: number;
  dz: number;
  /** Balde do sifão: só ele anda, pelo chão; o tubo fica onde está. */
  balde?: boolean;
  /** Deslocamento do ponteiro em relação à peça de parede (definido no primeiro movimento). */
  jo?: [number, number];
  moved: boolean;
  /** Anel de giro: centro e altura do anel, ângulo do ponteiro no início e a rotação de partida. */
  giro?: { cx: number; cz: number; y: number; a0: number; rot0: number };
  /** Grade do arraste em cm: 5 por padrão, 1 com Alt e 10 com Shift (o controlador atualiza a cada movimento). */
  grade?: number;
}

export const snap5 = (v: number): number => Math.round(v / 5) * 5;
/** Arredonda para a grade do arraste atual. */
export const naGrade = (v: number, grade = 5): number => Math.round(v / grade) * grade;
/** Grade conforme as teclas: Alt = 1 cm (ajuste fino), Shift = 10 cm, senão 5 cm. */
export const gradeDasTeclas = (e: { altKey: boolean; shiftKey: boolean }): number => e.altKey ? 1 : e.shiftKey ? 10 : 5;
export const limitar = (v: number, mn: number, mx: number): number => Math.min(Math.max(mn, v), mx);

/** Peças que o usuário pode arrastar pelo 3D. */
export const ehMovivel = (o: Peca): boolean => (PLACE as string[]).includes(o.type) || (ficaNaAgua(o) && !cobreTudo(o)) || ['isopor', 'luz', 'suspenso', 'janela'].includes(o.type);

/** Estado inicial do arraste de uma peça, a partir do ponto tocado. */
export function iniciarArrastePeca(ctx: Contexto, o: Peca, ponto: Vet): EstadoArraste {
  const s = tocouNoBalde(ctx, o, ponto) ? sifaoDe(ctx, o) : null;
  if (s) return { balde: true, py: 0, wasOn: false, gy: Math.max(0, ponto[1]), dx: s.balde.x - ponto[0], dz: s.balde.z - ponto[2], moved: false };
  const B0 = box(ctx, o);
  return { py: o.y, wasOn: !!o.apoio, gy: Math.max(0, ponto[1] - o.y), dx: B0.cx - ponto[0], dz: B0.cz - ponto[2], moved: false };
}

/**
 * Estado inicial do arraste de uma bolinha do cano. Sem `centroDaAlca`, tocou-se o corpo do cano e
 * ele acompanha o dedo sem pular; com ele, a bolinha tocada vai para baixo do dedo, mantendo a
 * distância entre a bolinha desenhada e o ponto real (que só existe quando a alça foi afastada).
 */
export function iniciarArrasteCano(ctx: Contexto, o: Peca, alca: 'a' | 'w' | 'b' | 'y', ponto: Vet, raio: Raio | null, centroDaAlca?: Vet): EstadoArraste | null {
  const rt = route(ctx, o);
  if (!rt) return null;
  if (alca === 'y') {
    const w = rt.ends.w, q = raio?.vertical([w[0], rt.ry, w[2]]) ?? ponto;
    return { cano: 'y', hy: rt.ry, dy: rt.ry - q[1], py: 0, wasOn: false, gy: 0, dx: 0, dz: 0, moved: false };
  }
  const hy = alca === 'w' ? rt.ry : rt.ends[alca][1];
  const q = centroDaAlca ?? raio?.plano('y', hy) ?? ponto;
  const trecho = alca === 'w' && !centroDaAlca ? trechoDoPonto(rt, ponto) : undefined;
  return { cano: alca, hy, py: 0, wasOn: false, gy: 0, dx: rt.ends[alca][0] - q[0], dz: rt.ends[alca][2] - q[2], moved: false, ...(trecho ? { trecho } : {}) };
}

/**
 * Trecho do corpo do cano mais perto do ponto tocado (Hortiva). O que corre no comprimento (eixo x) na profundidade
 * da curva desliza só para a frente e para trás (`wz`); o que corre na profundidade ou sobe na linha da curva
 * desliza só para os lados (`wx`). Os trechos presos às peças seguem a bolinha da curva livre.
 */
function trechoDoPonto(rt: NonNullable<ReturnType<typeof route>>, p: Vet): 'wx' | 'wz' | undefined {
  const [wx, , wz] = rt.ends.w;
  let melhor: { d: number; t: 'wx' | 'wz' | undefined } = { d: Infinity, t: undefined };
  for (const [u, v] of rt.segs) {
    const s = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], l2 = s[0] ** 2 + s[1] ** 2 + s[2] ** 2;
    const k = l2 ? Math.max(0, Math.min(1, ((p[0] - u[0]) * s[0] + (p[1] - u[1]) * s[1] + (p[2] - u[2]) * s[2]) / l2)) : 0;
    const d = Math.hypot(u[0] + s[0] * k - p[0], u[1] + s[1] * k - p[1], u[2] + s[2] * k - p[2]);
    if (d >= melhor.d) continue;
    const eixo = Math.abs(s[0]) > 0.5 ? 'x' : Math.abs(s[2]) > 0.5 ? 'z' : 'y';
    const t = eixo === 'x' && Math.abs(u[2] - wz) < 0.5 ? 'wz' : eixo !== 'x' && Math.abs(u[0] - wx) < 0.5 ? 'wx' : undefined;
    melhor = { d, t };
  }
  return melhor.t;
}

const posNaParede = (cfg: Contexto['cfg'], parede: string, desvio: number, raio: Raio): Vet | null =>
  parede === 'esq' ? raio.plano('x', desvio) : parede === 'dir' ? raio.plano('x', cfg.rw - desvio) : raio.plano('z', desvio);

/** Resultado de um passo do arraste: se a peça mexeu e o que desenhar flutuando. */
export interface PassoArraste {
  moveu: boolean;
  viz: VisualArraste | null;
}

const BASES = ['mesa', 'palete', 'caixote', 'tampo', 'lajota'];
/** Distância, em cm, em que um palete ou caixote gruda na borda do vizinho. */
const IMA = 6;

/** Encosta ou alinha o palete ou caixote com os vizinhos da mesma altura e com o de baixo. */
function encostarNosVizinhos(ctx: Contexto, o: Peca, x: number, z: number, y: number, fora: ReadonlySet<string>): [number, number] {
  const [w, d] = fp(ctx, o), vs = ctx.objs.filter(v => !fora.has(v.id) && EMPILHAVEIS.includes(v.type) && (v.id === o.apoio || Math.abs(v.y - y) < 0.5)).map(v => box(ctx, v));
  const grudar = (v: number, tam: number, de: (b: typeof vs[number]) => [number, number], perto: (b: typeof vs[number]) => boolean, max: number): number => {
    const cs = vs.filter(perto).flatMap(b => { const [a, l] = de(b); return [a - tam, a + l, a, a + l - tam]; }).filter(c => c >= 0 && c <= max - tam + 0.1 && Math.abs(c - v) <= IMA);
    return cs.length ? cs.reduce((m, c) => Math.abs(c - v) < Math.abs(m - v) ? c : m) : v;
  };
  const nx = grudar(x, w, b => [b.x0, b.w], b => z < b.z0 + b.d + IMA && z + d > b.z0 - IMA, ctx.cfg.rw);
  return [nx, grudar(z, d, b => [b.z0, b.d], b => nx < b.x0 + b.w + IMA && nx + w > b.x0 - IMA, ctx.cfg.rd)];
}

/** Move a cópia de trabalho `o` (que está dentro de `ctx`) segundo o ponteiro. Port de `pointermove` do protótipo. */
export function moverPeca(ctx: Contexto, o: Peca, st: EstadoArraste, raio: Raio, empilhar = true): PassoArraste {
  const snap = (v: number): number => naGrade(v, st.grade);
  const c = ctx.cfg;
  const nada: PassoArraste = { moveu: false, viz: null };
  const feito: PassoArraste = { moveu: true, viz: null };

  if (jw(o)) {
    const q = posNaParede(c, o.parede, 10, raio);
    if (!q) return nada;
    const al0 = o.parede === 'fundo' ? q[0] : q[2];
    if (!st.jo) st.jo = [(+o.pos || 0) - al0, o.y - q[1]];
    const len = o.parede === 'fundo' ? c.rw : c.rd;
    o.pos = Math.min(Math.max(0, snap(al0 + st.jo[0])), Math.max(0, len - o.L));
    o.y = Math.min(Math.max(0, snap(q[1] + st.jo[1])), Math.max(0, c.rh - o.H));
    return feito;
  }
  if (o.type === 'janela') {
    const L = +o.L || 120, H = +o.H || 100;
    const q = posNaParede(c, o.parede, 3, raio);
    if (!q) return nada;
    const fundo = o.parede === 'fundo';
    if (!st.jo) st.jo = [(fundo ? o.x : o.z) - (fundo ? q[0] : q[2]), o.y - q[1]];
    const al = (fundo ? q[0] : q[2]) + st.jo[0], len = fundo ? c.rw : c.rd;
    o.pos = Math.min(Math.max(0, snap(al)), Math.max(0, len - L));
    o.y = Math.min(Math.max(0, snap(q[1] + st.jo[1])), c.rh - H);
    return feito;
  }
  if (o.type === 'suspenso') {
    const D = +o.D || 25, H = height(ctx, o);
    if (o.fix === 'parede') {
      const q = posNaParede(c, o.parede, 3, raio);
      if (!q) return nada;
      const al = o.parede === 'fundo' ? q[0] : q[2], len = o.parede === 'fundo' ? c.rw : c.rd;
      o.pos = Math.min(Math.max(0, snap(al - D / 2)), len - D);
      o.y = Math.min(Math.max(0, snap(q[1] - H / 2)), c.rh - H);
    } else {
      const q = raio.plano('y', o.y);
      if (!q) return nada;
      o.x = Math.min(Math.max(0, snap(q[0] - D / 2)), c.rw - D);
      o.z = Math.min(Math.max(0, snap(q[2] - D / 2)), c.rd - D);
    }
    return feito;
  }

  const [w, d] = fp(ctx, o);
  const encaixar = (cx: number, cz: number): [number, number] => [
    Math.min(Math.max(0, snap(cx - w / 2)), Math.max(0, c.rw - w)),
    Math.min(Math.max(0, snap(cz - d / 2)), Math.max(0, c.rd - d)),
  ];

  if ((PLACE as string[]).includes(o.type)) {
    const deCima = new Set<string>([o.id]);
    let alvo: Peca | null = null, bi = -1, hx = 0, hz = 0, landY: number;
    if (empilhar) {
      const up = deCima;
      for (let i = 0; i < 4; i++) ctx.objs.forEach(x => { if (up.has(x.apoio)) up.add(x.id); });
      for (const h of raio.acertos()) {
        if (!h.id || h.fantasma || up.has(h.id)) continue;
        const t = porId(ctx, h.id);
        if (t && jw(t)) continue;
        if (t && (PLACE as string[]).includes(t.type)) {
          // Mesa, palete, caixote e tampo aceitam peça maior, até o limite de sobra.
          const B = conjuntoEncostado(ctx, t, up);
          if (B.w * B.d < w * d * (BASES.includes(t.type) ? 0.34 : 1)) continue;
          const L = levels(ctx, t);
          let li = -1, bd = t.y < 1 ? Math.abs(raio.telaY([h.ponto[0], 0, h.ponto[2]]) - raio.clienteY) : 1e9;
          L.forEach((lv, i) => {
            const dd = Math.abs(raio.telaY([h.ponto[0], t.y + lv.y, h.ponto[2]]) - raio.clienteY);
            if (dd < bd) { bd = dd; li = i; }
          });
          if (li >= 0) { alvo = t; bi = li; hx = h.ponto[0]; hz = h.ponto[2]; }
          break;
        }
      }
    }
    let cx: number, cz: number;
    if (alvo) {
      const L = levels(ctx, alvo), B = bi === L.length - 1 ? conjuntoEncostado(ctx, alvo, deCima) : box(ctx, alvo);
      const cl = (v: number, a: number, len: number, sz: number) => sz >= len ? a + len / 2 : Math.min(Math.max(v, a + sz / 2), a + len - sz / 2);
      landY = alvo.y + L[bi].y;
      cx = cl(hx, B.x0, B.w, w);
      cz = cl(hz, B.z0, B.d, d);
      o.apoio = alvo.id;
      o.apoioN = bi;
    } else {
      landY = st.wasOn ? 0 : st.py;
      if (!empilhar && st.wasOn && o.apoio) {
        const sp = porId(ctx, o.apoio), q0 = raio.plano('y', o.y);
        if (sp && q0) {
          const B = box(ctx, sp);
          if (q0[0] >= B.x0 && q0[0] <= B.x0 + B.w && q0[2] >= B.z0 && q0[2] <= B.z0 + B.d) { landY = o.y; alvo = sp; }
        }
      }
      if (!alvo) o.apoio = '';
      const q = raio.plano('y', landY);
      if (!q) return nada;
      cx = q[0]; cz = q[2];
    }
    let [nx, nz] = encaixar(cx, cz);
    if (EMPILHAVEIS.includes(o.type) && st.grade !== 1) [nx, nz] = encostarNosVizinhos(ctx, o, nx, nz, landY, deCima);
    o.x = nx; o.z = nz;
    if (o.apoio) placeOn(ctx, o); else o.y = landY;
    return { moveu: true, viz: { id: o.id, lift: 20, landY: o.y, target: alvo ? alvo.id : '', w, d, cx: nx + w / 2, cz: nz + d / 2 } };
  }

  if (st.balde) {
    const q = raio.plano('y', st.gy);
    return q && porBalde(ctx, o, snap(q[0] + st.dx), snap(q[2] + st.dz)) ? feito : nada;
  }

  if (ficaNaAgua(o)) {
    // Dentro da água: segue o ponteiro no chão do recipiente e passa para outro aquário ou tanque quando o ponteiro chega nele.
    for (const h of raio.acertos()) {
      const x = h.id && !h.fantasma && h.id !== o.id ? porId(ctx, h.id) : undefined, r = x && ficaNaAgua(x) ? porId(ctx, x.em) : x;
      if (!r) continue;
      if (verificarAguaVista(r)) o.em = r.id;
      break;
    }
    const as = aguasDe(ctx, porId(ctx, o.em)), q = as.length ? raio.plano('y', as[0].fundo + areiaDe(ctx, o.em) + st.gy) : null;
    if (!q) return nada;
    const x = q[0] + st.dx, z = q[2] + st.dz, fora = (a: typeof as[number]): number => Math.hypot(Math.max(0, Math.abs(x - a.cx) - a.mx), Math.max(0, Math.abs(z - a.cz) - a.mz));
    const v = as.reduce((m, a) => fora(a) < fora(m) ? a : m), [w, d] = fp(ctx, o);
    const em = (p: number, c: number, m: number, t: number): number => t >= 2 * m ? 50 : Math.round(Math.min(100, Math.max(0, (p - t / 2 - c + m) / (2 * m - t) * 100)) * 10) / 10;
    o.tq = as.indexOf(v) + 1; o.px = em(x, v.cx, v.mx, w); o.pz = em(z, v.cz, v.mz, d);
    return feito;
  }

  if (o.type === 'luz') {
    if (o.fix === 'parede') {
      const q = raio.plano('y', o.y);
      if (!q) return nada;
      o.pos = Math.max(0, snap(o.parede === 'fundo' ? Math.min(q[0] - 10, c.rw - 20) : Math.min(q[2] - 7.5, c.rd - 15)));
    } else {
      let t: Peca | null = null;
      for (const h of raio.acertos()) {
        if (!h.id || h.fantasma || h.id === o.id) continue;
        const x = porId(ctx, h.id);
        if (x && (PLACE as string[]).includes(x.type)) { t = x; break; }
      }
      if (t) o.sobre = t.id;
      else {
        const y0 = +o.y || 0;
        o.sobre = '';
        const q = raio.plano('y', y0);
        if (!q) return nada;
        const [nx, nz] = encaixar(q[0], q[2]);
        o.x = nx; o.z = nz; o.y = y0;
      }
    }
    return feito;
  }

  if (o.type === 'isopor' && !(o.parede === 'teto' || o.parede === 'chao')) {
    const q = posNaParede(c, o.parede, 1, raio);
    if (!q) return nada;
    const al = o.parede === 'fundo' ? q[0] : q[2];
    if (!st.jo) st.jo = [(+o.pos || 0) - al, (+o.y || 0) - q[1]];
    const len = o.parede === 'fundo' ? c.rw : c.rd;
    o.pos = Math.min(Math.max(0, snap(al + st.jo[0])), Math.max(0, len - o.L));
    o.y = Math.min(Math.max(0, snap(q[1] + st.jo[1])), Math.max(0, c.rh - o.H));
    return feito;
  }

  const p = raio.plano('y', (+o.y || 0) + st.gy);
  if (!p) return nada;
  const [nx, nz] = encaixar(p[0] + st.dx, p[2] + st.dz);
  if (o.type === 'isopor') { o.pos = nx; o.pos2 = nz; }
  o.x = nx; o.z = nz;
  return feito;
}

/**
 * Chegada de um cano com chuveiro ou cano com furos (Hortiva): a bolinha anda num plano horizontal na altura do
 * chuveiro, por cima da peça de destino, em vez de grudar na face que o raio acerta. Antes, olhando de lado, o raio
 * passava por cima do canteiro aberto e acertava a parede de trás, e o cano com furos ia para o fundo.
 * O cano com furos fica dentro da peça no comprimento dele; o chuveiro fica dentro da borda.
 */
function chegadaDoChuveiro(ctx: Contexto, t: Peca, sh: Peca, st: EstadoArraste, raio: Raio): number[] | undefined {
  const q = raio.plano('y', st.hy ?? 0);
  if (!q) return undefined;
  const B = box(ctx, t), snap = (v: number): number => naGrade(v, st.grade);
  const furado = sh.forma === 'furado' ? furInfo(ctx, sh) : null;
  const meio = (eixo: 'x' | 'z'): number => {
    const tam = eixo === 'x' ? B.w : B.d;
    const ocupa = furado ? (furado.ax === eixo ? furado.L : furado.dm / 10) : +sh.diam || 15;
    return Math.max(0, tam - ocupa) / 2;
  };
  const x = limitar(snap(q[0] + st.dx), B.cx - meio('x'), B.cx + meio('x'));
  const z = limitar(snap(q[2] + st.dz), B.cz - meio('z'), B.cz + meio('z'));
  return [Math.round(x - B.cx), Math.round(B.y1 - B.y0), Math.round(z - B.cz), 0, 1, 0];
}

/** Move uma bolinha do cano (curva em `wx`/`wz`, saída em `ap`, chegada em `bp`). */
export function moverCano(ctx: Contexto, o: Peca, st: EstadoArraste, raio: Raio): boolean {
  const snap = (v: number): number => naGrade(v, st.grade);
  const c = ctx.cfg;
  if (!st.cano) return false;
  if (st.cano === 'y') {
    const rt = route(ctx, o);
    if (!rt) return false;
    const w = rt.ends.w, q = raio.vertical([w[0], rt.ry, w[2]]);
    if (!q) return false;
    o.ry = Math.min(Math.max(0, snap(q[1] + (st.dy ?? 0))), c.rh);
  } else if (st.cano === 'w') {
    const q = raio.plano('y', st.hy ?? 0);
    if (!q) return false;
    if (st.trecho !== 'wz') o.wx = Math.min(Math.max(0, snap(q[0] + st.dx)), c.rw);
    if (st.trecho !== 'wx') o.wz = Math.min(Math.max(0, snap(q[2] + st.dz)), c.rd);
  } else {
    const t = porId(ctx, st.cano === 'a' ? o.de : o.para);
    if (!t) return false;
    const sh = st.cano === 'b' ? ctx.objs.find(x => x.type === 'chuveiro' && x.cano === o.id) : undefined;
    if (sh) {
      o.bp = chegadaDoChuveiro(ctx, t, sh, st, raio);
      return !!o.bp;
    }
    const h = raio.faceDe(t.id);
    if (!h) return false;
    const B = box(ctx, t), m = Math.round;
    const ep = [m(h.ponto[0] - B.cx), m(h.ponto[1] - B.y0), m(h.ponto[2] - B.cz), ...AX(h.normal)];
    if (st.cano === 'a') o.ap = ep; else o.bp = ep;
  }
  return true;
}

const CAMPOS_PARA_PECA = (o: Peca): string[] => {
  if (jw(o) || o.type === 'janela') return ['pos', 'y'];
  if (o.type === 'suspenso') return o.fix === 'parede' ? ['pos', 'y'] : ['x', 'z'];
  if (ficaNaAgua(o)) return ['em', 'tq', 'px', 'pz'];
  if ((PLACE as string[]).includes(o.type)) return o.apoio ? ['x', 'z', 'y', 'apoio', 'apoioN'] : ['x', 'z', 'y', 'apoio'];
  if (o.type === 'luz') return o.fix === 'parede' ? ['pos'] : o.sobre ? ['sobre'] : ['sobre', 'x', 'z', 'y'];
  if (o.type === 'isopor') return o.parede === 'teto' || o.parede === 'chao' ? ['pos', 'pos2', 'x', 'z'] : ['pos', 'y'];
  return ['x', 'z'];
};

/** Campos que o `drop()` do protótipo deixaria gravados na peça ao soltá-la. */
/**
 * Alça ou anel sob o ponteiro, com os acertos em ordem de distância. As alças do cano valem mesmo atrás da peça; o anel de
 * giro, só onde está à vista: ele passa por trás da peça, e o toque no meio dela a girava.
 */
export function alcaTocada<T extends { object: { userData: Record<string, unknown>; visible: boolean } }>(acertos: T[]): T | undefined {
  return acertos.find((x, i) => !!x.object.userData['h'] && x.object.visible && (x.object.userData['h'] !== 'g' || i === 0));
}

/** Início do giro pelo anel: guarda o centro da peça e o ângulo do ponto tocado em volta dele. */
export function iniciarGiro(ctx: Contexto, o: Peca, ponto: Vet): EstadoArraste {
  const B = box(ctx, o);
  return {
    giro: { cx: B.cx, cz: B.cz, y: B.y0 + 1, a0: Math.atan2(ponto[2] - B.cz, ponto[0] - B.cx), rot0: giroAtual(o) },
    py: o.y, wasOn: !!o.apoio, gy: 0, dx: 0, dz: 0, moved: false,
  };
}

/**
 * Giro pelo anel: a volta do ponteiro em torno da peça, em passos de 90°. A redonda tem quatro lados; as
 * outras só têm 0° e 90° (como o botão Girar do protótipo), então 180° volta a 0°. Devolve se a rotação mudou.
 */
export function moverGiro(ctx: Contexto, o: Peca, st: EstadoArraste, raio: Raio): boolean {
  const g = st.giro;
  if (!g) return false;
  const q = raio.plano('y', g.y);
  if (!q) return false;
  let d = (Math.atan2(q[2] - g.cz, q[0] - g.cx) - g.a0) * 180 / Math.PI;
  d = ((d % 360) + 540) % 360 - 180;
  // Ângulo de x para z cresce ao contrário do giro do desenho (de z para x): o sinal faz a peça seguir o dedo.
  const novo = giroAtual({ ...o, rot: g.rot0 } as Peca, -Math.round(d / 90) * 90);
  if (novo === giroAtual(o)) return false;
  aplicarGiro(ctx, o, g, novo);
  return true;
}

/** Toque no anel sem arrastar: 90° a mais, também em torno do centro. Devolve o patch. */
export function alternarGiro(ctx: Contexto, o: Peca, st: EstadoArraste): Record<string, unknown> {
  if (st.giro) aplicarGiro(ctx, o, st.giro, proximoGiro(o));
  return patchDoArraste(o, st);
}

function aplicarGiro(ctx: Contexto, o: Peca, g: NonNullable<EstadoArraste['giro']>, rot: number): void {
  o.rot = rot;
  // Peça no chão gira em torno do centro (o botão Girar do protótipo gira em torno do canto). Apoiada, fica onde está.
  if (!o.apoio) {
    const [w, d] = fp(ctx, o), c = ctx.cfg;
    o.x = limitar(Math.round(g.cx - w / 2), 0, Math.max(0, c.rw - w));
    o.z = limitar(Math.round(g.cz - d / 2), 0, Math.max(0, c.rd - d));
  }
}

export function patchDoArraste(o: Peca, st: EstadoArraste): Record<string, unknown> {
  if (st.giro) return o.apoio ? { rot: o.rot } : { rot: o.rot, x: o.x, z: o.z };
  const campos = st.balde ? ['lado', 'baldex', 'baldez'] : st.cano ? (st.cano === 'w' ? (st.trecho ? [st.trecho] : ['wx', 'wz']) : st.cano === 'y' ? ['ry'] : st.cano === 'a' ? ['ap'] : ['bp']) : CAMPOS_PARA_PECA(o);
  const patch: Record<string, unknown> = {};
  for (const k of campos) patch[k] = structuredClone(o[k]);
  return patch;
}
