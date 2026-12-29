import { medirBacia, conterTerra } from './bacia';
import { limitarDesmontavel, medirBase, medirDesmontavel, verificarDesmontavel } from './mesa-desmontavel';
import { AREIA_ALTA, cobertura, verificarAguaVista, ficaNaAgua, alturaDaAreia } from './aquario';
import { RODS, TANQUE, WOOD } from './constantes';
import { aguaDaPeca, areiaDe, medidasNaAgua, afastamentoDaLuz, andaresDoCanteiro, arcoNoCanteiro, box, dentroDeUmVao, height, levels, lvIdx, porId, vaosDoBloco } from './geometria';
import { cargaDaBase, cargasDosAndares, cargasDosNiveis, infoDosPes, minFlow, peso, pumpOf, rodInfo, sobraNoApoio, vol } from './calculos';
import { route } from './canos';
import { medidasDaSementeira, peDaSementeira, recebeAgua, temAguaLivre, temSaida } from './sementeira';
import { QUEDA_DO_SIFAO, sifaoDe } from './sifao';
import { LAJOTA_SOLTA_ATE, medidasDaLajota } from './tijolos';
import { LONGE_DO_FOGO } from './churrasqueira';
import { canteiroDoMolde, espessuraMinima, medidasDoTanque, moldeDeIsopor, vaoDoCanteiro } from './tanque';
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
  if (ficaNaAgua(o)) return avisosNaAgua(ctx, o);
  if (o.type === 'bomba') {
    const h = porId(ctx, o.em);
    if (!h) w.push(aviso(o.id, `${o.name}: escolha em qual recipiente ela fica.`));
    else { const mf = minFlow(h); if (+o.vz < mf) w.push(aviso(o.id, `${o.name}: a vazão é pequena para ${h.name}, o mínimo é ${fmt(mf, 0)} L/h.`));
      if (h.type === 'sementeira' && !temAguaLivre(h)) w.push(aviso(o.id, `${o.name}: ${h.name} tem recheio e a bomba entope. Coloque a bomba numa bandeja vazia, com água livre.`)); }
    return w;
  }
  {
    const ri = rodInfo(ctx, o);
    if (ri && !ri.ok) w.push(aviso(o.id, ri.r.base
      ? `${o.name}: cheio pesa uns ${fmt(ri.kg, 0)} kg e o carrinho aguenta ${ri.r.kg} kg.`
      : `${o.name}: cheio pesa uns ${fmt(ri.kg, 0)} kg, então cada rodízio precisa aguentar ${fmt(ri.per, 0)} kg (contando que um fica meio no ar), e o escolhido aguenta ${ri.r.kg} kg.`));
  }
  if (o.type === 'caixa') w.push(...avisosDosAndares(ctx, o));
  if (o.type === 'luz') w.push(...avisosDaLuzNoAndar(ctx, o));
  if (o.type === 'tanque') w.push(...avisosDoTanque(ctx, o));
  if (o.type === 'sementeira') w.push(...avisosDaSementeira(ctx, o));
  if (o.type === 'bacia') w.push(...avisarBacia(ctx, o));
  if (o.type === 'churrasqueira') w.push(...avisarChurrasqueira(ctx, o));
  w.push(...avisosDeCargaNoTampo(ctx, o), ...avisosDosPes(ctx, o), ...avisosDaSobra(ctx, o), ...avisosDaBase(ctx, o));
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
  const H = height(ctx, o), base = Math.min(+o.L, +o.W);
  if (H > 3 * base) w.push(aviso(o.id, `${o.name} pode tombar: a altura (${fmt(H, 0)} cm) passa de 3 vezes a menor medida da base (${fmt(base, 0)} cm). Prenda na parede ou alargue a base.`));
  const agua = ctx.objs.some(x => x.apoio === o.id && AGUA.includes(x.type) && lvIdx(ctx, x, o) >= 1);
  if (RODS[o.rod] && agua) w.push(aviso(o.id, `${o.name} tem rodízios e água nos andares: trave as rodas e não mova o canteiro com água em cima.`));
  if (H > 120 && !a.trava) w.push(aviso(o.id, `${o.name}: com ${fmt(H, 0)} cm de altura, ligue o travamento em X no fundo para a estrutura não balançar.`));
  return w;
}

const AGUA = ['aquario', 'tambor', 'caixad', 'tanque', 'sementeira', 'bacia'];
/** Peças novas do Hortiva cujo peso é conferido no tampo da bancada ou da estante (sem elas, valem os avisos do protótipo). */
const CONFERE_CARGA = ['tanque', 'sementeira', 'bacia'];
const BASES = ['mesa', 'palete', 'caixote', 'tampo', 'lajota'];

/** Base com pés (Hortiva): carga acima do que ela aguenta e peça alta demais para a largura da base. */
export function avisosDosPes(ctx: Contexto, o: Peca): Aviso[] {
  const i = infoDosPes(ctx, o), w: Aviso[] = [];
  if (!i) return w;
  if (!i.ok) w.push(aviso(o.id, `${o.name}: a base leva uns ${fmt(i.kg, 0)} kg e aguenta uns ${fmt(i.capacidade, 0)} kg. Use um perfil mais grosso, ponha mais pés ou deixe a distância da ponta até o pé no automático.`));
  const H = height(ctx, o), base = Math.min(+o.W, o.L - 2 * i.arranjo.recuo);
  if (H > 3 * base) w.push(aviso(o.id, `${o.name} pode tombar: a altura (${fmt(H, 0)} cm) passa de 3 vezes a menor medida entre os pés (${fmt(base, 0)} cm). Baixe os pés ou prenda na parede.`));
  return w;
}

/** Peça que passa demais da borda do que está embaixo ou fica com vão no meio (Hortiva). Nos apoios do protótipo, só tanque e sementeira. */
export function avisosDaSobra(ctx: Contexto, o: Peca): Aviso[] {
  const s = sobraNoApoio(ctx, o);
  if (!s || s.ok || !(CONFERE_CARGA.includes(o.type) || BASES.includes(s.apoios[0].type))) return [];
  if (Math.max(s.esq, s.dir) <= s.limiteX + 0.05 && Math.max(s.tras, s.frente) <= s.limiteZ + 0.05)
    return [aviso(o.id, `${o.name}: há um vão de ${fmt(s.vao)} cm sem apoio embaixo. Encoste as peças da base ou ponha mais uma no meio.`)];
  if (o.type === 'aquario') return [aviso(o.id, `${o.name}: o vidro passa da borda de ${s.nome} e pode trincar. Apoie o fundo inteiro ou ponha um tampo por baixo.`)];
  if (o.type === 'bacia') return [aviso(o.id, `${o.name}: parte do fundo fica fora de ${s.nome}. Cheia, ela pode deformar ou virar: centralize ou use um apoio de pelo menos ${fmt(Math.ceil(s.minimoX))} × ${fmt(Math.ceil(s.minimoZ))} cm.`)];
  return [aviso(o.id, `${o.name} passa demais da borda de ${s.nome}. O máximo é ${fmt(Math.floor(s.limiteX))} cm de cada lado no comprimento do cômodo e ${fmt(Math.floor(s.limiteZ))} cm na profundidade: centralize a peça ou use um apoio de pelo menos ${fmt(Math.ceil(s.minimoX))} × ${fmt(Math.ceil(s.minimoZ))} cm.`)];
}

/** Mesa de quatro pés (Hortiva): alta demais para a largura, ela tomba com um esbarrão; e a ripa do chão precisa caber no cômodo. */
function avisarDesmontavel(ctx: Contexto, o: Peca): Aviso[] {
  const m = medirDesmontavel(o), base = medirBase(m), sobra = (m.pisa - m.W) / 2, w: Aviso[] = [];
  if (m.H > 2 * base) w.push(aviso(o.id, `${o.name} pode tombar: a altura (${fmt(m.H, 0)} cm) passa de 2 vezes a largura da base (${fmt(base, 0)} cm). Baixe a mesa ou ponha uma ripa mais larga no chão.`));
  if (sobra > 0) {
    const A = box(ctx, o), deitada = +o.rot === 90 || +o.rot === 270, [ini, fim, max] = deitada ? [A.x0, A.x0 + A.w, ctx.cfg.rw] : [A.z0, A.z0 + A.d, ctx.cfg.rd];
    if (ini - sobra < -0.05 || fim + sobra > max + 0.05) w.push(aviso(o.id, `${o.name}: a ripa do chão passa ${fmt(sobra)} cm de cada lado do tampo e bate na parede. Afaste a mesa ou use uma ripa menor.`));
  }
  return w;
}

/** Mesa, palete e caixote (Hortiva): carga acima do que aguentam e mesa pouco firme de lado com água em cima. */
export function avisosDaBase(ctx: Contexto, o: Peca): Aviso[] {
  const c = cargaDaBase(ctx, o), w: Aviso[] = [];
  if (c && !c.ok) w.push(aviso(o.id, `${o.name}: recebe uns ${fmt(c.kg, 0)} kg e aguenta uns ${fmt(c.capacidade, 0)} kg. ${o.type === 'caixote' && !o.ref ? 'Ligue o reforço, ponha mais caixotes ao lado' : o.type === 'lajota' ? 'Aumente a base' : 'Ponha mais apoios ao lado'} ou tire peso.`));
  if (o.type === 'lajota') {
    const m = medidasDaLajota(o);
    if (m.H > LAJOTA_SOLTA_ATE) w.push(aviso(o.id, `${o.name}: ${m.andares} andares dão ${fmt(m.H)} cm de altura, e lajota solta acima de ${LAJOTA_SOLTA_ATE} cm pode escorregar com um esbarrão. Assente com argamassa ou use menos andares.`));
  }
  if (o.type === 'mesa') {
    const kg = cargasDosNiveis(ctx, o)[0].kg;
    if (verificarDesmontavel(o)) w.push(...avisarDesmontavel(ctx, o));
    else if (o.montantes !== 'separados' && kg > 100) w.push(aviso(o.id, `${o.name}: com uns ${fmt(kg, 0)} kg em cima e os montantes juntos no meio, a mesa pode balançar ou tombar de lado. Use os montantes separados.`));
  }
  return w;
}

/** Peças de madeira, plástico ou isopor, que pegam fogo ou derretem com o calor. */
const QUEIMA = ['caixa', 'bancada', 'estante', 'jardim', 'mesa', 'palete', 'caixote', 'tampo', 'isopor', 'tambor', 'caixad', 'sementeira', 'bacia', 'suspenso'];
const verificarQueima = (o: Peca): boolean => QUEIMA.includes(o.type) || (o.type === 'vaso' && (o.formato === 'pet' || !['ceramica', 'cimento'].includes(o.mat)));

/** Churrasqueira (Hortiva): fumaça em lugar fechado e peça que queima perto do fogo. */
export function avisarChurrasqueira(ctx: Contexto, o: Peca): Aviso[] {
  const w: Aviso[] = [], A = box(ctx, o);
  if (!o.ceu) w.push(aviso(o.id, `${o.name}: carvão em lugar fechado solta monóxido de carbono, um gás sem cheiro que mata. Use só ao ar livre e, se for o caso, marque "Fica ao ar livre".`));
  const medirVao = (a0: number, a1: number, b0: number, b1: number): number => Math.max(0, b0 - a1, a0 - b1);
  const perto = ctx.objs.filter(x => {
    if (!verificarQueima(x)) return false;
    const B = box(ctx, x);
    return Math.hypot(medirVao(A.x0, A.x0 + A.w, B.x0, B.x0 + B.w), medirVao(A.y0, A.y1, B.y0, B.y1), medirVao(A.z0, A.z0 + A.d, B.z0, B.z0 + B.d)) < LONGE_DO_FOGO;
  });
  if (perto.length) w.push(aviso(o.id, `${o.name}: ${perto.map(x => x.name).join(', ')} a menos de ${LONGE_DO_FOGO} cm do fogo. Madeira, plástico e isopor podem queimar ou derreter: afaste, de preferência para mais de 3 m.`));
  return w;
}

/** Tampo de bancada ou estante com tanque em cima e carga acima da capacidade estimada (Hortiva). */
export function avisosDeCargaNoTampo(ctx: Contexto, o: Peca): Aviso[] {
  return cargasDosNiveis(ctx, o).filter(n => !n.ok && (o.type === 'mesa' || n.pecas.some(x => CONFERE_CARGA.includes(x.type)))).map(n => aviso(o.id,
    `${o.name}: o peso ${n.nivel.em} é de uns ${fmt(n.kg, 0)} kg e ${verificarDesmontavel(o) ? 'a mesa' : 'a madeira'} aguenta uns ${fmt(n.capacidade, 0)} kg. ${verificarDesmontavel(o) ? `${limitarDesmontavel(o).conselho}, ou tire peso.` : 'Use tábuas e caibros mais grossos, diminua o vão ou tire peso.'} A conta considera a carga espalhada: confira na montagem.`));
}

/** Sementeira usada como filtro (Hortiva): sem saída para a água que chega ou recheio até a borda. */
export function avisosDaSementeira(ctx: Contexto, o: Peca): Aviso[] {
  const w: Aviso[] = [], m = medidasDaSementeira(o);
  if (recebeAgua(ctx, o) && !temSaida(ctx, o)) w.push(aviso(o.id, `${o.name} recebe água e não tem por onde ela sair, então vai transbordar. Ligue um cano nela ou apoie a bandeja em cima de outra ou do tanque.`));
  if (m.camada > m.H - peDaSementeira(o) - 3) w.push(aviso(o.id, `${o.name}: deixe pelo menos 3 cm livres até a borda da bandeja, para a água não transbordar.`));
  return w;
}

/** Bacia (Hortiva): filtro apoiado na borda de plástico, bomba na terra e pouca altura livre. */
function avisarBacia(ctx: Contexto, o: Peca): Aviso[] {
  const w: Aviso[] = [], m = medirBacia(o), filtro = ctx.objs.find(x => x.apoio === o.id && x.type === 'sementeira');
  if (m.cheio <= 0) w.push(aviso(o.id, `${o.name}: a folga toma a altura toda. Diminua a folga até a borda.`));
  if (filtro) w.push(aviso(filtro.id, `${filtro.name}: pesa uns ${fmt(peso(ctx, filtro), 0)} kg na borda de plástico de ${o.name}, que pode ceder. Teste só com água por um dia; se a borda dobrar, prenda as ripas num apoio próprio.`));
  if (conterTerra(o)) ctx.objs.filter(x => x.type === 'bomba' && x.em === o.id).forEach(x => w.push(aviso(x.id, `${x.name}: ${o.name} está com terra, e a bomba precisa ficar coberta de água.`)));
  return w;
}

/** Bloco com vários tanques (Hortiva): cano que cai fora da água e vaso fora da faixa. */
function avisosDoBloco(ctx: Contexto, o: Peca): Aviso[] {
  const { tanques, faixas } = vaosDoBloco(ctx, o), w: Aviso[] = [];
  for (const p of ctx.objs) {
    if (p.type === 'cano' && ((p.de === o.id && !p.ap) || (p.para === o.id && !p.bp))) {
      const pontas = route(ctx, p)?.ends;
      if (pontas && [p.de === o.id && !p.ap ? pontas.a : null, p.para === o.id && !p.bp ? pontas.b : null].some(q => q && !dentroDeUmVao(tanques, q[0], q[2])))
        w.push(aviso(p.id, `${p.name}: a ponta fica em cima da parede ou da faixa de ${o.name}. No 3D, arraste a bolinha do cano até um dos tanques.`));
    }
    if (p.type === 'vaso' && p.apoio === o.id && faixas.length && lvIdx(ctx, p, o) === 1) {
      const B = box(ctx, p);
      if (!dentroDeUmVao(faixas, B.cx, B.cz, B.w / 2, B.d / 2)) w.push(aviso(p.id, `${p.name} não cabe na faixa de ${o.name} ou está fora dela. Arraste o vaso para a faixa ou use um menor.`));
    }
  }
  return w;
}

/** Tanque de cimento (Hortiva): vão impossível, parede fina, água rasa, molde que não bate e cura antes dos peixes. */
export function avisosDoTanque(ctx: Contexto, o: Peca): Aviso[] {
  const m = medidasDoTanque(o), w: Aviso[] = [], min = espessuraMinima(o), st = +o.st;
  if (!(m.li > 0 && m.wi > 0 && m.agua > 0)) return [aviso(o.id, `${o.name}: com essas medidas não sobra espaço para a água. Diminua a espessura ou a folga, ou aumente o tanque.`)];
  if (m.n > 1) w.push(...avisosDoBloco(ctx, o));
  if (m.e < min) w.push(aviso(o.id, `${o.name}: a parede de ${fmt(m.e)} cm é fina para esse tipo de massa e molde. Use pelo menos ${fmt(min)} cm.`));
  if (m.ef < min && m.ef !== m.e) w.push(aviso(o.id, `${o.name}: o fundo de ${fmt(m.ef)} cm é fino para esse tipo de massa e molde. Use pelo menos ${fmt(min)} cm.`));
  if (m.agua < TANQUE.raso) w.push(aviso(o.id, `${o.name}: a água fica com ${fmt(m.agua)} cm de profundidade e esquenta mais rápido. Dá para criar guppy (lebiste) e plati: deixe o tanque na sombra e meça a temperatura.`));
  const h = canteiroDoMolde(ctx, o);
  if (o.molde && !h && !moldeDeIsopor(o)) w.push(aviso(o.id, `${o.name}: o canteiro escolhido como molde não existe mais. Escolha outro ou use tábuas novas.`));
  if (h) {
    const v = vaoDoCanteiro(ctx, h);
    if (Math.abs(v.L - m.L) > 0.1 || Math.abs(v.W - m.W) > 0.1 || m.H > v.H + 0.1)
      w.push(aviso(o.id, `${o.name}: as medidas por fora não batem com o vão interno de ${h.name}, que é de ${fmt(v.L)} × ${fmt(v.W)} × ${fmt(v.H)} cm. Escolha o molde de novo para copiar as medidas.`));
  }
  if (st >= 4 && st <= 6) w.push(aviso(o.id, `${o.name}: espere uns ${TANQUE.cura} dias de cura, impermeabilize, troque a água algumas vezes e meça o pH antes de colocar os peixes.`));
  return w;
}


/** Luz embaixo de um andar do canteiro (Hortiva): perto do furo, com água em cima ou muito perto da peça de baixo. */
export function avisosDaLuzNoAndar(ctx: Contexto, o: Peca): Aviso[] {
  const h = porId(ctx, o.sobre), w: Aviso[] = [];
  if (o.fix !== 'andar' || !h) return w;
  const a = andaresDoCanteiro(ctx, h);
  if (!a.n) return w;
  const k = Math.min(a.n, Math.max(1, Math.round(+o.nivel || 1)));
  if (a.furo && Math.abs(afastamentoDaLuz(o, h) - a.xFuro) < 15)
    w.push(aviso(o.id, `${o.name} está a menos de 15 cm do furo de drenagem do andar ${k}: afaste a luz do centro.`));
  const emCima = ctx.objs.filter(x => x.apoio === h.id && lvIdx(ctx, x, h) === k);
  if (emCima.some(x => AGUA.includes(x.type) || x.type === 'vaso'))
    w.push(aviso(o.id, `${o.name} fica embaixo de um andar com água ou terra: use fio e luminária protegidos contra água.`));
  const L = box(ctx, o);
  const baixo = ctx.objs.filter(x => x.apoio === h.id && x !== o && lvIdx(ctx, x, h) === k - 1).find(x => {
    const B = box(ctx, x);
    return B.x0 < L.x0 + L.w && B.x0 + B.w > L.x0 && B.z0 < L.z0 + L.d && B.z0 + B.d > L.z0 && B.y1 > o.y - 15;
  });
  if (baixo) w.push(aviso(o.id, `${o.name} fica a menos de 15 cm do topo de ${baixo.name}: a planta não tem espaço e a luz esquenta as folhas.`));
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


/** Avisos das peças de dentro do aquário e do tanque de cimento (Hortiva). */
function avisosNaAgua(ctx: Contexto, o: Peca): Aviso[] {
  const h = porId(ctx, o.em), v = aguaDaPeca(ctx, o), w: Aviso[] = [], diz = (t: string): void => { w.push(aviso(o.id, `${o.name}: ${t}`)); };
  if (!h || !verificarAguaVista(h)) { diz(h && conterTerra(h) ? `${h.name} está com terra. Mude o que vai dentro dela para água ou tire esta peça.` : 'escolha em qual aquário, tanque de cimento ou bacia com água ela fica.'); return w; }
  if (!v) { diz(`${h.name} está sem espaço para água.`); return w; }
  const m = medidasNaAgua(ctx, o), livre = v.agua - areiaDe(ctx, h.id);
  if (o.type === 'areia') {
    if (alturaDaAreia(o) > v.agua / 2) diz(`a camada de ${fmt(alturaDaAreia(o))} cm toma mais da metade da água de ${h.name}.`);
    else if (alturaDaAreia(o) > AREIA_ALTA) diz(`acima de ${AREIA_ALTA} cm, o fundo da areia fica sem oxigênio e pode soltar gás tóxico. Use de 1 a 3 cm.`);
    return w;
  }
  if (o.type === 'plantagua' && o.especie === 'lemna') {
    if (cobertura(o) > 0.5) diz('cobrindo mais da metade da superfície, falta luz para as plantas de baixo e troca de ar com a água. Retire uma parte.');
    return w;
  }
  if (m.w > 2 * v.mx + 0.1 || m.d > 2 * v.mz + 0.1) diz(`não cabe em ${h.name}: precisa de ${fmt(m.w, 0)} × ${fmt(m.d, 0)} cm e o vão tem ${fmt(2 * v.mx, 0)} × ${fmt(2 * v.mz, 0)} cm.`);
  else if ((o.type === 'tronco' || o.type === 'toca') && m.h > livre) diz(`fica com uns ${fmt(m.h - livre, 0)} cm para fora da água.`);
  if (o.type === 'sifao') {
    const s = sifaoDe(ctx, o);
    if (s && !s.cabe) diz(o.lado === 'livre' ? 'o balde está no mesmo lugar de outra peça. Arraste o balde para um espaço livre no chão.' : 'o balde não tem lugar no chão desse lado. Arraste o balde para outro lugar ou afaste as peças.');
    if (s && s.queda < QUEDA_DO_SIFAO) diz(`${h.name} está baixo demais: a água precisa ficar bem acima do balde para descer sozinha. Ponha o aquário sobre uma base ou use uma bacia rasa.`);
  }
  if (o.type === 'aquecedor') {
    const l = vol(h), wt = +o.W || 0;
    if (wt < l * 0.5) diz(`${fmt(wt, 0)} W é pouco para os ${fmt(l, 0)} L de ${h.name}. Conte perto de 1 W por litro.`);
    else if (wt > l * 4) diz(`${fmt(wt, 0)} W é muito para os ${fmt(l, 0)} L de ${h.name}: se o termostato travar ligado, a água esquenta depressa. Conte perto de 1 W por litro.`);
    if (+o.temp > 28) diz('acima de 28 °C, a água segura pouco oxigênio. Para guppy, use de 24 a 26 °C.');
  }
  return w;
}
