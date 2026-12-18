import { WOOD } from './constantes';
import { andaresDoCanteiro, arcoNoCanteiro, box, height, levels, lvIdx, porId } from './geometria';
import { cargasDosAndares, minFlow, pumpOf, rodInfo } from './calculos';
import { route } from './canos';
import type { Aviso, Contexto, Peca, Rota } from './tipos';
import { fmt } from './util';

export const aviso = (pecaId: string | null, texto: string): Aviso => ({ pecaId, nivel: 'aviso', texto });

/** Peça apoiada num andar cujo vão não comporta a altura dela (roda depois de apoiar as peças). */
export function avisosDeVao(ctx: Contexto): Aviso[] {
  const w: Aviso[] = [];
  ctx.objs.forEach(o => {
    const sp = o.apoio && porId(ctx, o.apoio);
    if (!sp) return;
    const L = levels(ctx, sp), i = lvIdx(ctx, o, sp);
    if (L[i + 1]) {
      const gap = L[i + 1].y - L[i].y - ctx.cfg.tt;
      if (height(ctx, o) > gap) w.push(aviso(o.id, `${o.name} não cabe ${L[i].em} de ${sp.name}: o vão é de ${fmt(gap, 0)} cm e a peça tem ${fmt(height(ctx, o), 0)} cm.`));
    }
  });
  return w;
}

/** Avisos de uma peça (exceto cano, que tem `avisosDoCano`). */
export function avisosDaPeca(ctx: Contexto, o: Peca): Aviso[] {
  const c = ctx.cfg, w: Aviso[] = [];
  if (o.type === 'arco') {
    const h = porId(ctx, o.host);
    if (!h || !WOOD.slice(0, 2).includes(h.type)) w.push(aviso(o.id, `${o.name}: escolha o canteiro ou a bancada onde ele fica preso.`));
    else { const ac = arcoNoCanteiro(ctx, o, h); if (ac.base + (ac.fora ? ac.a : o.alt) + h.y > c.rh) w.push(aviso(o.id, `${o.name} passa do teto.`)); }
    return w;
  }
  if (o.type === 'luz' && (o.fix === 'andar' || o.fix === 'estaca')) {
    const h = porId(ctx, o.sobre);
    if (!h || !andaresDoCanteiro(ctx, h).n) w.push(aviso(o.id, `${o.name}: em "Acima de", escolha um canteiro com andares de bancada.`));
  }
  if (o.type === 'janela') return w;
  if (o.type === 'chuveiro' || o.type === 'timer') {
    const pp = porId(ctx, o.cano);
    if (!pp || !route(ctx, pp)) w.push(aviso(o.id, `${o.name}: escolha o cano em que ${o.type === 'timer' ? 'ele fica ligado' : 'ele fica'}.`));
    else if (o.type === 'timer' && +o.dura >= +o.cada) w.push(aviso(o.id, `${o.name}: o tempo ligado precisa ser menor que o intervalo, senão ele nunca desliga.`));
    return w;
  }
  if (o.type === 'bomba') {
    const h = porId(ctx, o.em);
    if (!h) w.push(aviso(o.id, `${o.name}: escolha em qual recipiente ela fica.`));
    else { const mf = minFlow(h); if (+o.vz < mf) w.push(aviso(o.id, `${o.name}: a vazão é pequena para ${h.name}, o mínimo é ${fmt(mf, 0)} L/h.`)); }
    return w;
  }
  {
    const ri = rodInfo(ctx, o);
    if (ri && !ri.ok) w.push(aviso(o.id, ri.r.base
      ? `${o.name}: cheio pesa uns ${fmt(ri.kg, 0)} kg e o carrinho aguenta ${ri.r.kg} kg.`
      : `${o.name}: cheio pesa uns ${fmt(ri.kg, 0)} kg, então cada rodízio precisa aguentar ${fmt(ri.per, 0)} kg (contando que um fica meio no ar), e o escolhido aguenta ${ri.r.kg} kg.`));
  }
  if (o.type === 'caixa') w.push(...avisosDosAndares(ctx, o));
  const B = box(ctx, o);
  if (B.x0 < 0 || B.z0 < 0 || B.x0 + B.w > c.rw + 0.1 || B.z0 + B.d > c.rd + 0.1 || B.y1 > c.rh + 0.1) w.push(aviso(o.id, `${o.name} passa dos limites do cômodo.`));
  return w;
}

/** Andares de bancada do canteiro (Hortiva): reforço obrigatório a partir do 3º andar e carga acima da capacidade. */
export function avisosDosAndares(ctx: Contexto, o: Peca): Aviso[] {
  const a = andaresDoCanteiro(ctx, o), w: Aviso[] = [];
  if (!a.n) return w;
  if (a.n >= 3 && !a.meio) w.push(aviso(o.id, `${o.name}: com ${a.n} andares, ligue o reforço no meio (no mínimo 2 estacas no meio, de perna de 3 ou da metade dela).`));
  cargasDosAndares(ctx, o).filter(c => !c.ok).forEach(c => w.push(aviso(o.id,
    `${o.name}: o andar ${c.andar} leva uns ${fmt(c.kg, 0)} kg e aguenta uns ${fmt(c.capacidade, 0)} kg com tábuas de ${fmt(ctx.cfg.tt)} cm num vão de ${fmt(c.vao, 0)} cm. `
    + (a.meio ? 'Tire peso desse andar ou use tábuas mais grossas.' : 'Ligue o reforço no meio ou tire peso desse andar.')
    + ' A conta considera a carga espalhada: confira na montagem.')));
  return w;
}

/** Avisos de um cano; `r` é a rota já calculada (null = sem saída ou chegada). */
export function avisosDoCano(ctx: Contexto, o: Peca, r: Rota | null): Aviso[] {
  if (!r) return [aviso(o.id, `${o.name}: escolha de onde sai e onde chega.`)];
  const w: Aviso[] = [];
  if (r.needPump) {
    const a = porId(ctx, o.de);
    if (!r.pump) w.push(aviso(o.id, `${o.name}: a água precisa subir nesse caminho, então adicione uma bomba submersível dentro de ${a!.name}.`));
    else {
      const pm = pumpOf(r.pump.vz), need = r.lift + 0.3;
      if (pm[1] < need) w.push(aviso(o.id, `${o.name}: a bomba de ${pm[0]} L/h sobe até ${fmt(pm[1])} m, mas precisa vencer uns ${fmt(need)} m. Escolha uma mais forte.`));
    }
  }
  return w;
}

/** Aviso de emenda (sem peça associada no protótipo, por isso `pecaId` nulo). */
export const avisoDeEmenda = (donoNome: string, nomeDaParte: string, len: number, rotulo: string): Aviso =>
  aviso(null, `${donoNome}: ${nomeDaParte} de ${fmt(len)} cm é maior que o ${rotulo} e precisa de emenda.`);

