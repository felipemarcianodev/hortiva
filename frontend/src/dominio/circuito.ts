/**
 * Circuito da água (Hortiva, não existe no protótipo): a partir das bombas, dos canos e das bandejas empilhadas, diz por onde
 * a água corre, em que sentido e com que vazão. É um balanço de vazões, não uma simulação física: a bomba perde vazão com a
 * altura, e o que chega numa peça se divide igualmente entre as saídas que descem.
 */
import { conterTerra } from './bacia';
import { CONT } from './constantes';
import { pumpOf, vazaoDaBomba } from './calculos';
import { route } from './canos';
import { box, porId, rodH } from './geometria';
import { capacidadeDeVazao, medidasDaSementeira, peDaSementeira, pingaEm } from './sementeira';
import { fmt } from './util';
import type { Aviso, Contexto, Peca, Ponto } from './tipos';

/** Por que um trecho está parado. */
export type MotivoParado = 'sem-ligacao' | 'sem-bomba' | 'bomba-fraca' | 'sem-agua' | 'aberto';

export interface TrechoDeAgua {
  tipo: 'cano' | 'pingo';
  /** O cano, ou a bandeja de onde a água pinga. */
  pecaId: string;
  de: string;
  para: string;
  /** Caminho no sentido da água, em cm. */
  pts: Ponto[];
  /** Vazão em L/h; 0 quando está parado. */
  vazao: number;
  motivo?: MotivoParado;
}

export interface Circuito {
  trechos: TrechoDeAgua[];
  /** Vazão que chega em cada peça, em L/h. */
  chega: Record<string, number>;
}

interface Ligacao { trecho: TrechoDeAgua; bomba?: Peca; altura: number; sobe: boolean }

/** Recipientes: a água que chega e não sai enche a peça até transbordar (canteiro, jardim e vaso consomem a água). */
const enche = (o: Peca | undefined): boolean => !!o && CONT.includes(o.type) && !conterTerra(o);

export function circuitoDaAgua(ctx: Contexto): Circuito {
  const ligacoes: Ligacao[] = [];
  for (const o of ctx.objs) {
    if (o.type === 'cano') {
      const r = route(ctx, o), trecho: TrechoDeAgua = { tipo: 'cano', pecaId: o.id, de: o.de ?? '', para: o.para ?? '', pts: r?.pts ?? [], vazao: 0 };
      if (!r) trecho.motivo = 'sem-ligacao';
      else if (r.needPump && !r.pump) trecho.motivo = 'sem-bomba';
      ligacoes.push({ trecho, bomba: r?.pump, altura: r?.lift ?? 0, sobe: !!r?.needPump });
    }
    const alvo = pingaEm(ctx, o);
    if (alvo) {
      const B = box(ctx, o), A = box(ctx, alvo), fundo = alvo.type === 'sementeira' ? A.y0 + rodH(alvo) + peDaSementeira(alvo) + medidasDaSementeira(alvo).camada : A.y0 + (A.y1 - A.y0) * 0.8;
      ligacoes.push({ trecho: { tipo: 'pingo', pecaId: o.id, de: o.id, para: alvo.id, pts: [[B.cx, B.y0, B.cz], [B.cx, Math.min(fundo, B.y0), B.cz]], vazao: 0 }, altura: 0, sobe: false });
    }
  }

  // Quem a água de cada peça alcança, seguindo as ligações que existem.
  const ligadas = ligacoes.filter(l => !l.trecho.motivo), saidas = (id: string): Ligacao[] => ligadas.filter(l => l.trecho.de === id);
  const alcance = (id: string): Set<string> => {
    const vistos = new Set<string>(), fila = [id];
    while (fila.length) for (const l of saidas(fila.pop()!)) if (!vistos.has(l.trecho.para)) { vistos.add(l.trecho.para); fila.push(l.trecho.para); }
    return vistos;
  };

  // Canos que sobem: cada bomba divide a vazão entre os canos dela e perde com a altura de cada um.
  const bombeadas = ligadas.filter(l => l.sobe);
  for (const l of bombeadas) {
    const irmas = bombeadas.filter(x => x.bomba === l.bomba).length, q = vazaoDaBomba(l.bomba!, l.altura) / irmas;
    const adiante = alcance(l.trecho.para).add(l.trecho.para);
    if (q <= 0) l.trecho.motivo = 'bomba-fraca';
    else if (!adiante.has(l.trecho.de) && [...adiante].some(id => enche(porId(ctx, id)) && !saidas(id).length)) l.trecho.motivo = 'aberto';
    else l.trecho.vazao = q;
  }

  // Trechos que descem: o que chega na peça, menos o que a bomba dela tira, dividido entre as saídas. Repete até assentar.
  const somar = (id: string, campo: 'de' | 'para', so: Ligacao[]): number => so.filter(l => l.trecho[campo] === id).reduce((s, l) => s + l.trecho.vazao, 0);
  const descem = ligadas.filter(l => !l.sobe);
  for (let i = 0; i <= descem.length; i++) for (const l of descem) {
    const id = l.trecho.de, sobra = Math.max(0, somar(id, 'para', ligadas) - somar(id, 'de', bombeadas));
    l.trecho.vazao = sobra / descem.filter(x => x.trecho.de === id).length;
  }
  descem.forEach(l => { if (l.trecho.vazao < 0.01) { l.trecho.vazao = 0; l.trecho.motivo = 'sem-agua'; } });

  const chega: Record<string, number> = {};
  ligadas.forEach(l => { if (l.trecho.vazao > 0) chega[l.trecho.para] = (chega[l.trecho.para] ?? 0) + l.trecho.vazao; });
  return { trechos: ligacoes.map(l => l.trecho), chega };
}

/** Texto do motivo de um trecho parado, para a tela e os avisos. */
export function textoDoMotivo(ctx: Contexto, t: TrechoDeAgua): string {
  const nome = (id: string): string => porId(ctx, id)?.name ?? 'a peça';
  switch (t.motivo) {
    case 'sem-ligacao': return `${nome(t.pecaId)} está sem saída ou sem chegada.`;
    case 'sem-bomba': return `${nome(t.pecaId)} precisa de uma bomba dentro de ${nome(t.de)}.`;
    case 'bomba-fraca': { const l = ctx.objs.find(o => o.type === 'bomba' && o.em === t.de); return `${nome(t.pecaId)}: a bomba${l ? ` de ${pumpOf(l.vz)[0]} L/h` : ''} não vence a altura.`; }
    case 'aberto': return `${nome(t.pecaId)}: a água sai de ${nome(t.de)} e não volta. Feche o circuito com um cano de volta.`;
    case 'sem-agua': return `${nome(t.pecaId)}: não chega água em ${nome(t.de)}.`;
    default: return '';
  }
}

/** Resumo de uma linha para a tela: a água correndo ou o primeiro motivo de estar parada. */
export function resumoDoCircuito(ctx: Contexto, c: Circuito): string {
  if (!c.trechos.length) return 'Ainda não há canos nem bandejas empilhadas para a água correr.';
  const correndo = c.trechos.filter(t => t.vazao > 0), ordem: MotivoParado[] = ['sem-ligacao', 'sem-bomba', 'bomba-fraca', 'aberto', 'sem-agua'];
  const parado = ordem.map(m => c.trechos.find(t => t.motivo === m)).find(Boolean);
  if (!parado) return `Água correndo, com até ${fmt(Math.max(...correndo.map(t => t.vazao)), 0)} L/h.`;
  return `${correndo.length ? 'Uma parte da água está parada' : 'Água parada'}. ${textoDoMotivo(ctx, parado)}`;
}

/** Avisos do circuito, só nos canos e bandejas ligados às peças novas, para não mudar os avisos dos projetos do protótipo. */
export function avisosDoCircuito(ctx: Contexto): Aviso[] {
  const nova = (id: string): boolean => ['tanque', 'sementeira', 'bacia'].includes(porId(ctx, id)?.type ?? '');
  if (!ctx.objs.some(o => nova(o.id))) return [];
  const c = circuitoDaAgua(ctx), w: Aviso[] = [];
  // Sem ligação, sem bomba e bomba fraca já têm aviso no próprio cano.
  c.trechos.filter(t => t.motivo === 'aberto' && (nova(t.de) || nova(t.para))).forEach(t => w.push({ pecaId: t.pecaId, nivel: 'aviso', texto: textoDoMotivo(ctx, t) }));
  ctx.objs.filter(o => o.type === 'sementeira').forEach(o => {
    const q = c.chega[o.id] ?? 0, cap = capacidadeDeVazao(o);
    if (q > cap) w.push({ pecaId: o.id, nivel: 'aviso', texto: `${o.name} recebe uns ${fmt(q, 0)} L/h e o recheio deixa passar uns ${fmt(cap, 0)} L/h, então pode transbordar. Feche um pouco o registro da bomba ou use uma bandeja maior.` });
  });
  return w;
}
