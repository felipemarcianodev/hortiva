/**
 * Descrição pura da animação (sem three.js): os cardumes, os caminhos das gotas e onde cada um está num instante.
 * É uma representação guiada pelas vazões do circuito, não física de fluidos.
 */
import { box, medidasDaSementeira, medidasDoTanque, porId, rodH, route, vaosDoBloco, vol } from '../../../../dominio';
import type { Circuito, Contexto, Peca } from '../../../../dominio';
import type { Vet } from './descricao';

/** Região de água livre onde os peixes nadam (centro e meia-medida, em cm) e o tamanho deles. */
export interface Cardume { id: string; n: number; centro: Vet; meio: Vet; tamanho: number }

/** Caminho das gotas: `cai` marca a queda livre, que acelera; `cm/s` é a velocidade na tela. */
export interface Corrente { pecaId: string; pts: Vet[]; comprimento: number; n: number; raio: number; velocidade: number; cai: boolean }

export const MAX_PEIXES = 40;
const MAX_GOTAS_POR_TRECHO = 120;

/** Peixes na animação: o campo da peça, ou um a cada 15 L (de 1 a 8) quando ele está vazio. É escolha visual, não cálculo de lotação. */
export function numeroDePeixes(o: Peca): number {
  if (o.type !== 'aquario' && o.type !== 'tanque') return 0;
  const v = o.peixes;
  if (v !== undefined && v !== null && v !== '' && isFinite(+v)) return Math.min(MAX_PEIXES, Math.max(0, Math.round(+v)));
  return Math.min(8, Math.max(1, Math.round(vol(o) / 15)));
}

export function cardumes(ctx: Contexto): Cardume[] {
  const out: Cardume[] = [];
  for (const o of ctx.objs) {
    const n = numeroDePeixes(o);
    if (!n) continue;
    const B = box(ctx, o), tq = o.type === 'tanque' ? medidasDoTanque(o) : null;
    // No bloco com vários tanques, um cardume em cada um, dividindo os peixes.
    const vaos = tq ? vaosDoBloco(ctx, o).tanques : [{ cx: B.cx, cz: B.cz, mx: B.w / 2 - 0.5, mz: B.d / 2 - 0.5 }];
    const fundo = B.y0 + rodH(o) + (tq ? tq.ef : 0.5), agua = tq ? tq.agua : o.H * 0.85;
    const w = 2 * vaos[0].mx, d = 2 * vaos[0].mz, menor = Math.min(w, d, agua * 1.5);
    if (menor < 4) continue;
    const tamanho = Math.min(9, Math.max(2.5, menor * 0.22));
    // Folga de meio peixe em cada parede; na altura, o corpo é fino.
    const meia = (v: number, f: number): number => Math.max(0, v / 2 - tamanho * f);
    vaos.forEach((v, i) => out.push({ id: o.id, n: Math.floor((n + vaos.length - 1 - i) / vaos.length), tamanho, // Nadam nos dois terços de cima, onde dá para ver por cima da parede do tanque.
      centro: [v.cx, fundo + agua * 2 / 3, v.cz], meio: [meia(w, 0.75), meia(agua * 2 / 3, 0.3), meia(d, 0.75)] }));
  }
  return out;
}

/** Altura em que a água que chega por cima bate: a superfície da água, do recheio ou o topo da peça. */
export function superficieDaPeca(ctx: Contexto, o: Peca): number {
  const B = box(ctx, o), y0 = B.y0 + rodH(o);
  if (o.type === 'tanque') { const m = medidasDoTanque(o); return y0 + m.ef + m.agua; }
  if (o.type === 'aquario') return y0 + o.H * 0.85;
  if (o.type === 'sementeira') return y0 + medidasDaSementeira(o).camada;
  return B.y1;
}

const distancia = (a: number[], b: number[]): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const medir = (pts: Vet[]): number => pts.slice(1).reduce((s, p, i) => s + distancia(pts[i], p), 0);
const semente = (k: number): number => { const x = Math.sin(k * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Um caminho por trecho com água: dentro do cano, na queda da ponta do cano e nos pingos entre as bandejas. */
export function correntes(ctx: Contexto, c: Circuito): Corrente[] {
  const out: Corrente[] = [];
  const nova = (pecaId: string, pts: Vet[], raio: number, passo: number, velocidade: number, cai: boolean): void => {
    const comprimento = medir(pts);
    if (comprimento > 0.5) out.push({ pecaId, pts, comprimento, raio, velocidade, cai, n: Math.min(MAX_GOTAS_POR_TRECHO, Math.max(2, Math.ceil(comprimento / passo))) });
  };
  for (const t of c.trechos) {
    if (!(t.vazao > 0)) continue;
    // Entre 25 e 90 cm/s na tela: dá para ver a diferença de vazão sem a gota sumir de tão rápida.
    const v = 25 + 65 * Math.min(1, t.vazao / 2000), destino = porId(ctx, t.para)!;
    if (t.tipo === 'pingo') {
      const [topo, base] = t.pts, B = box(ctx, porId(ctx, t.pecaId)!);
      for (const fx of [-0.3, 0, 0.3]) for (const fz of [-0.25, 0.25]) {
        const x = topo[0] + fx * B.w, z = topo[2] + fz * B.d;
        nova(t.pecaId, [[x, topo[1], z], [x, base[1], z]], 0.8, 4, 40, true);
      }
      continue;
    }
    const cano = porId(ctx, t.pecaId)!, raio = Math.max(0.6, +cano.dm / 20);
    nova(t.pecaId, t.pts as Vet[], raio * 0.72, 5, v, false);
    const fim = t.pts[t.pts.length - 1] as Vet, sh = route(ctx, cano)!.sh;
    const y = sh ? fim[1] - Math.max(5, +sh.alt || 0) : superficieDaPeca(ctx, destino);
    if (y < fim[1] - 0.5) nova(t.pecaId, [fim, [fim[0], y, fim[2]]], Math.max(0.6, raio * 0.6), 2.5, 60, true);
  }
  return out;
}

/** Ponto do caminho na fração `f` (0 a 1) do comprimento. */
export function pontoNoCaminho(c: Corrente, f: number): Vet {
  let d = Math.min(1, Math.max(0, f)) * c.comprimento;
  for (let i = 1; i < c.pts.length; i++) {
    const a = c.pts[i - 1], b = c.pts[i], l = distancia(a, b);
    if (d <= l || i === c.pts.length - 1) { const k = l ? Math.min(1, d / l) : 0; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
    d -= l;
  }
  return c.pts[0];
}

/** Posição da gota `i` no instante `t` (segundos): espaçadas por igual no cano, acelerando na queda. */
export function posicaoDaGota(c: Corrente, i: number, t: number): Vet {
  const f = (i / c.n + t * c.velocidade / c.comprimento) % 1;
  return pontoNoCaminho(c, c.cai ? f * f : f);
}

/** Posição e direção do peixe `i` no instante `t`: voltas suaves que nunca saem da água. */
export function posicaoDoPeixe(c: Cardume, i: number, t: number): { pos: Vet; giro: number } {
  const r = (k: number): number => semente(i * 7 + k), [ax, ay, az] = c.meio, vel = 6 + 7 * r(1);
  const wx = vel / Math.max(6, ax) * (r(6) < 0.5 ? -1 : 1), wz = vel * (0.55 + 0.3 * r(2)) / Math.max(6, az), wy = 0.25 + 0.3 * r(3);
  const fx = r(4) * Math.PI * 2 + t * wx, fz = r(5) * Math.PI * 2 + t * wz, fy = r(7) * Math.PI * 2 + t * wy;
  const dx = ax * wx * Math.cos(fx), dz = az * wz * Math.cos(fz);
  return {
    pos: [c.centro[0] + ax * Math.sin(fx), c.centro[1] + ay * Math.sin(fy), c.centro[2] + az * Math.sin(fz)],
    giro: Math.atan2(-dz, dx) + 0.18 * Math.sin(t * 9 + r(8) * 6),
  };
}
