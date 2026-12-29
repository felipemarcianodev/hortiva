/**
 * Operações de edição do projeto (o que o protótipo faz nos botões, nos menus de contexto e no editor).
 *
 * Todas as funções são puras: recebem o projeto, trabalham numa cópia e devolvem um projeto novo
 * (a entrada nunca é mutada). Os ids seguem o protótipo (`'o' + (++seq)`). A peça que o protótipo
 * deixa selecionada ao fim de cada ação fica em `projeto.sel`.
 *
 * As funções assumem um projeto com as posições já resolvidas (o `resultado().projeto` do `calcular`),
 * que é o estado em que o protótipo guarda `S` depois de cada `compute()`.
 */
import { completarDesmontavel } from './mesa-desmontavel';
import type { MaterialBruto } from './materiais-brutos';
import { passosDaMontagem } from './montagem';
import { adicionarPeca as adicionarPecaNoProjeto, isoCut, isoTile, wallObs } from './isopor';
import { CONT, ETAPAS_DE_STATUS, FIELDS, MAX_ANDARES, PLACE, PUMPS, QUATRO_LADOS, ROT, STATUS, TAMB, TYPES, AQ, CXD } from './constantes';
import { pecasDaCotacao } from './cotacao';
import { montarFiltro, type ArranjoDoFiltro } from './kit-filtro';
import { temAguaLivre } from './sementeira';
import { canteiroDoMolde, vaoDoCanteiro } from './tanque';
import { cobrirComIsopor } from './isopor';
import { route } from './canos';
import { cargasDosNiveis, minFlow, vol } from './calculos';
import { conterTerra } from './bacia';
import { AQUECEDORES, cobreTudo, DENTRO_DA_AGUA, ESPECIES, ficaNaAgua, potenciaSugerida, TOCAS, verificarAguaVista } from './aquario';
import { EMPILHAVEIS } from './bases';
import { ilhaDeCaixotes, porSobreBase, porSobreLajotas, repetirNoProjeto, VAI_SOBRE_BASE } from './montar-base';
import { COM_PES, PES, PES_FERRO, PES_MADEIRA, temPes } from './pes';
import { aguaDaPeca, andaresDoCanteiro, apoiosDe, box, completarAndares, flat, fp, jw, levels, lvIdx, nivelDoChuveiro, oQueRecebe, placeOn, vaosDoBloco } from './geometria';
import { MAX_ANDARES_DE_LAJOTA } from './tijolos';
import { medirChurrasqueira } from './churrasqueira';
import { fmt } from './util';
import type { Peca, Projeto, TipoPeca } from './tipos';

/** Resultado de uma operação de edição. */
export interface ResultadoEdicao {
  projeto: Projeto;
  /** Mensagem para o usuário quando a operação não pôde ser feita (o projeto volta igual). */
  aviso?: string;
  /** Pede o modo de escolha (startPick): o usuário vai tocar na peça que será a ponta do cano. */
  escolha?: { pecaId: string; campo: 'de' | 'para' };
  /** Pede a confirmação de "apagar e cobrir tudo" com isopor (menu de superfície). */
  confirmar?: 'conf' | 'confteto';
}

/** Superfície tocada no 3D (mesma forma que a cena entrega). */
export interface SuperficieTocada {
  kind: 'piso' | 'parede';
  wall?: 'fundo' | 'esq' | 'dir';
  p: [number, number, number];
  iso?: string;
}

export interface ItemDoMenu {
  tipo: 'item' | 'separador' | 'titulo';
  rotulo?: string;
  /** Ação no formato do protótipo (`new:caixa`, `sub:fix`, `set:W:50`, `m:dup`...). */
  acao?: string;
  direita?: string;
  submenu?: boolean;
  /** Presente nos itens de escolha única (menuitemradio). */
  marcado?: boolean;
  desabilitado?: boolean;
  perigo?: boolean;
  /** Cor da bolinha de status. */
  cor?: string;
}

export interface MenuDescrito {
  titulo: string;
  dica?: string;
  itens: ItemDoMenu[];
}

/** Tamanhos prontos de aquário, caixa d'água e tambor (PRE do protótipo). */
export interface Predefinido {
  lista: number[][];
  rotulo: (r: number[]) => string;
  aplicar: (o: any, r: number[]) => void;
}
export const PREDEFINIDOS: Partial<Record<TipoPeca, Predefinido>> = {
  tambor: { lista: TAMB, rotulo: r => `${r[0]} L (Ø ${r[1]} × ${r[2]} cm)`, aplicar: (o, r) => { o.vol = r[0]; o.D = r[1]; o.A = r[2]; } },
  aquario: { lista: AQ, rotulo: r => `${r[0]} L (${r[1]} × ${r[2]} × ${r[3]} cm)`, aplicar: (o, r) => { o.vol = r[0]; o.L = r[1]; o.W = r[2]; o.H = r[3]; } },
  caixad: { lista: CXD, rotulo: r => `${fmt(r[0], 0)} L (Ø ${r[1]} × ${r[2]} cm)`, aplicar: (o, r) => { o.vol = r[0]; o.D = r[1]; o.A = r[2]; } },
};

const DADOS_DA_CONFIG_DO_COMODO = ['rw', 'rd', 'rh'];
const DESFAZ_CANO = ['ax', 'az', 'bx', 'bz', 'wx', 'wz', 'ry', 'ap', 'bp'];

const clonar = (p: Projeto): Projeto => structuredClone(p);
const achar = (S: Projeto, id: unknown): any => S.objs.find(o => o.id === id);
const limitar = (v: number, a: number, b: number): number => Math.round(Math.min(Math.max(v, a), Math.max(a, b)));
const aplicarSel = (S: Projeto, id: string | null | undefined): void => {
  if (id === undefined) return;
  if (id === null) delete S.sel; else S.sel = id;
};

/** addObj: acrescenta uma peça com os padrões do tipo e a deixa selecionada. */
export function adicionarPeca(projeto: Projeto, tipo: TipoPeca, extra?: Record<string, any>): Projeto {
  const S = clonar(projeto);
  S.sel = adicionarPecaNoProjeto(S, tipo, extra).id;
  return S;
}

/** Lugar (em % do vão) mais longe do que já está dentro do recipiente, para a peça nova não cair em cima de outra. */
function lugarLivre(S: Projeto, em: string): [number, number] {
  const usados = S.objs.filter(o => ficaNaAgua(o) && !cobreTudo(o) && o.em === em).map(o => [+o.px || 0, +o.pz || 0]);
  const longe = ([x, z]: number[]): number => Math.min(200, ...usados.map(([a, b]) => Math.hypot(x - a, z - b)));
  const vagas: Array<[number, number]> = [[50, 50], [15, 50], [85, 60], [50, 5], [25, 95], [75, 95], [30, 10], [70, 25], [5, 80], [95, 95]];
  return vagas.reduce((m, v) => longe(v) > longe(m) ? v : m);
}

/** Clique nos botões "Adicionar" do painel (inclusive "Cano com furos", que é um chuveiro furado). */
export function adicionarPeloBotao(projeto: Projeto, botao: string, selecionadaId?: string | null): ResultadoEdicao {
  const S = clonar(projeto);
  aplicarSel(S, selecionadaId);
  const sel = achar(S, S.sel), x: Record<string, any> = {};
  const c = S.cfg;
  let t = botao as TipoPeca;
  if ((botao as string) === 'furado') { t = 'chuveiro'; x['forma'] = 'furado'; }
  if (t === 'cano') {
    const ps = S.objs.filter(o => PLACE.includes(o.type));
    x['de'] = ps[0]?.id || '';
    x['para'] = ps[1]?.id || '';
  }
  if (t === 'bomba') {
    // A sementeira só recebe a bomba quando está vazia, com água livre.
    const cs = S.objs.filter(o => CONT.includes(o.type) && (o.type !== 'sementeira' || temAguaLivre(o)) && !conterTerra(o));
    if (!cs.length) return { projeto, aviso: 'Adicione antes um aquário, um tanque, uma caixa d\'água ou um tambor para colocar a bomba dentro.' };
    const h = sel && cs.includes(sel) ? sel : cs[0], ok = PUMPS.find(p => p[0] >= minFlow(h));
    if (!ok) return { projeto, aviso: `Nenhuma bomba da lista atende ${h.name}.` };
    x['em'] = h.id; x['vz'] = ok[0];
  }
  if (DENTRO_DA_AGUA.includes(t)) {
    const hs = S.objs.filter(verificarAguaVista), h = hs.find(o => o === sel) ?? hs.find(o => o.id === sel?.em) ?? hs[0];
    if (!h) return { projeto, aviso: 'Adicione antes um aquário, um tanque de cimento ou uma bacia com água para colocar esta peça dentro.' };
    if (t === 'areia' && S.objs.some(o => o.type === 'areia' && o.em === h.id)) return { projeto, aviso: `${h.name} já tem areia. Mude a altura dela no editor.` };
    x['em'] = h.id;
    if (t === 'aquecedor') x['W'] = potenciaSugerida(vol(h));
    if (['plantagua', 'tronco', 'toca', 'sifao'].includes(t)) [x['px'], x['pz']] = lugarLivre(S, h.id);
  }
  if (t === 'chuveiro' || t === 'timer') {
    const ps = S.objs.filter(o => o.type === 'cano' && route(S, o));
    const free = ps.filter(o => !S.objs.some(y => y.type === t && y.cano === o.id));
    if (!ps.length) return { projeto, aviso: 'Adicione antes um cano ligando duas peças.' };
    const pp: any = sel && sel.type === 'cano' ? sel : free.find(o => ['caixa', 'jardim'].includes(achar(S, o.para)?.type)) || free[0] || ps[0];
    if (S.objs.some(y => y.type === t && y.cano === pp.id)) return { projeto, aviso: `${pp.name} já tem ${t === 'timer' ? 'um timer' : 'um chuveiro'}.` };
    x['cano'] = pp.id;
    if (t === 'chuveiro') x['name'] = (x['forma'] === 'furado' ? 'Cano com furos de ' : 'Chuveiro de ') + (achar(S, pp.para)?.name || '');
  }
  if (t === 'arco') {
    const hs = S.objs.filter(o => o.type === 'caixa' || o.type === 'bancada');
    x['host'] = sel && hs.includes(sel) ? sel.id : hs[0]?.id || '';
  }
  if (t === 'janela') x['pos'] = Math.max(0, Math.round(c.rw / 2 - 60));
  if (t === 'jardim') { x['parede'] = 'fundo'; x['pos'] = Math.max(0, Math.round(c.rw / 2 - 30)); x['y'] = 60; }
  if (t === 'suspenso') { x['x'] = Math.max(0, Math.round(c.rw / 2 - 12)); x['z'] = Math.max(0, Math.round(c.rd / 2 - 12)); }
  if (t === 'luz') {
    x['sobre'] = sel && PLACE.includes(sel.type) ? sel.id : '';
    x['y'] = 200; x['x'] = Math.max(0, c.rw / 2 - 10); x['z'] = Math.max(0, c.rd / 2 - 7);
  }
  S.sel = adicionarPecaNoProjeto(S, t, x).id;
  return { projeto: S };
}

/** putOn: coloca uma peça em cima (ou dentro) de outra, a partir do menu "Colocar aqui". */
export function colocarEm(projeto: Projeto, tipo: string, pecaId: string): ResultadoEdicao {
  if (['luz', 'arco', 'bomba', 'chuveiro', 'timer', 'furado', ...DENTRO_DA_AGUA].includes(tipo)) return adicionarPeloBotao(projeto, tipo, pecaId);
  const S = clonar(projeto), o = achar(S, pecaId);
  if (!o) return { projeto };
  const n: any = adicionarPecaNoProjeto(S, tipo as TipoPeca, { x: 0, z: 0 });
  const B = box(S, o), [w, d] = fp(S, n);
  n.apoio = o.id;
  // No bloco de tanques, só o vaso desce para a faixa; o resto fica na borda.
  const faixa = o.type === 'tanque' && n.type === 'vaso' ? vaosDoBloco(S, o).faixas[0] : undefined;
  n.apoioN = o.type === 'tanque' && !faixa ? 0 : levels(S, o).length - 1;
  n.x = Math.max(0, Math.round((faixa?.cx ?? B.cx) - w / 2));
  n.z = Math.max(0, Math.round((faixa?.cz ?? B.cz) - d / 2));
  placeOn(S, n);
  S.sel = n.id;
  return { projeto: S };
}

/** surfNew: cria algo no piso, na parede ou no teto, no ponto tocado. */
export function criarNaSuperficie(projeto: Projeto, k: string, sf: SuperficieTocada): ResultadoEdicao {
  const S = clonar(projeto), c = S.cfg, [X, Y, Z] = sf.p, wall = sf.wall;
  const along = wall === 'fundo' ? X : Z, wl = wall === 'fundo' ? c.rw : c.rd, isoK = sf.kind === 'piso' ? 'chao' : wall as string;
  const temIso = (par: string): boolean => S.objs.some(o => o.type === 'isopor' && o.parede === par);
  const fim = (n: Peca | null): ResultadoEdicao => { if (n) S.sel = n.id; return { projeto: S }; };
  if (k === 'isotetofull' && temIso('teto')) return { projeto, confirmar: 'confteto' };
  if (k === 'isotetofull' || k === 'isotetofull!') return fim(isoTile(S, 'teto'));
  if (k === 'isoteto1') {
    const pw = c.ipw || 100, ph = c.iph || 50;
    return fim(adicionarPecaNoProjeto(S, 'isopor', { parede: 'teto', L: pw, H: ph, pos: limitar(X - pw / 2, 0, c.rw - pw), pos2: limitar(Z - ph / 2, 0, c.rd - ph) }));
  }
  if (k === 'isocutall') {
    let l: Peca | null = null;
    S.objs.filter(o => o.type === 'isopor' && o.parede === isoK).forEach(o => { l = isoCut(S, o) || l; });
    return fim(l);
  }
  if (k === 'isofull' && temIso(isoK)) return { projeto, confirmar: 'conf' };
  let n: any;
  if (k === 'isofull!' || k === 'isofull') n = isoTile(S, isoK as 'fundo' | 'esq' | 'dir' | 'chao');
  else if (k === 'iso1') {
    const pw = c.ipw || 100, ph = c.iph || 50;
    n = isoK === 'chao'
      ? adicionarPecaNoProjeto(S, 'isopor', { parede: 'chao', L: pw, H: ph, pos: limitar(X - pw / 2, 0, c.rw - pw), pos2: limitar(Z - ph / 2, 0, c.rd - ph) })
      : adicionarPecaNoProjeto(S, 'isopor', { parede: wall, L: pw, H: ph, pos: limitar(along - pw / 2, 0, wl - pw), pos2: 0, y: limitar(Y - ph / 2, 0, c.rh - ph) });
  }
  else if (k === 'luz') n = adicionarPecaNoProjeto(S, 'luz', { fix: 'parede', parede: wall, sobre: '', pos: limitar(along - 10, 0, wl - 20), y: limitar(Y, 10, c.rh - 6) });
  else if (k === 'janela') n = adicionarPecaNoProjeto(S, 'janela', { parede: wall, pos: limitar(along - 60, 0, wl - 120), y: limitar(Y - 50, 0, c.rh - 100) });
  else if (k === 'suspenso') n = adicionarPecaNoProjeto(S, 'suspenso', { fix: 'parede', parede: wall, pos: limitar(along - 12.5, 0, wl - 25), y: limitar(Y - 10, 0, c.rh - 30) });
  else if (k === 'luzteto') n = adicionarPecaNoProjeto(S, 'luz', { fix: 'teto', sobre: '', x: limitar(X - 10, 0, c.rw - 20), z: limitar(Z - 7.5, 0, c.rd - 15), y: Math.max(30, c.rh - 60) });
  else if (k === 'susteto') n = adicionarPecaNoProjeto(S, 'suspenso', { fix: 'teto', x: limitar(X - 12.5, 0, c.rw - 25), z: limitar(Z - 12.5, 0, c.rd - 25) });
  else if (k === 'cano') {
    n = adicionarPecaNoProjeto(S, 'cano', {});
    S.sel = n.id;
    return { projeto: S, escolha: { pecaId: n.id, campo: 'de' } };
  }
  else if (k === 'jardim' && sf.kind === 'parede') {
    n = adicionarPecaNoProjeto(S, 'jardim', { x: 0, z: 0, parede: wall });
    n.pos = limitar(along - n.L / 2, 0, wl - n.L);
    n.y = limitar(Y - n.H / 2, 0, c.rh - n.H);
  }
  else {
    n = adicionarPecaNoProjeto(S, k as TipoPeca, { x: 0, z: 0 });
    const [w, d] = fp(S, n);
    n.x = limitar(Math.round((X - w / 2) / 5) * 5, 0, c.rw - w);
    n.z = limitar(Math.round((Z - d / 2) / 5) * 5, 0, c.rd - d);
  }
  return fim(n);
}

/** Excluir/duplicar/mover/girar/ligar cano e demais botões do editor (os `data-m` do protótipo). */
export function acaoDoEditor(projeto: Projeto, pecaId: string, m: string, passo = 5): ResultadoEdicao {
  const S = clonar(projeto), o = achar(S, pecaId);
  if (!o) return { projeto };
  if (m === 'del') {
    // Palete ou caixote a menos: o que estava em cima passa para um dos que continuam embaixo.
    if (EMPILHAVEIS.includes(o.type)) {
      const trocas = S.objs.filter(x => x.apoio === o.id).map(x => [x, apoiosDe(S, x).find(a => a.peca !== o)?.peca] as const);
      trocas.forEach(([x, s]) => { if (s) { x.apoio = s.id; x.apoioN = levels(S, s).length - 1; } });
    }
    S.objs = S.objs.filter(x => x !== o);
    S.objs.forEach((x: any) => { for (const k of ['de', 'para', 'em', 'host', 'sobre', 'cano', 'molde']) if (x[k] === o.id) x[k] = ''; });
    S.objs = S.objs.filter((x: any) => !(['chuveiro', 'timer'].includes(x.type) && !x.cano) && !((x.type === 'bomba' || ficaNaAgua(x as Peca)) && !x.em) && !(x.type === 'arco' && !x.host));
    aplicarSel(S, S.objs[0]?.id || null);
    return { projeto: S };
  }
  if (m === 'dup') {
    const n: any = { ...structuredClone(o), id: 'o' + (++S.seq), name: o.name + ' (cópia)' };
    // O material que a pessoa tem é um só: não se repete na cópia.
    delete n.bruto;
    if (PLACE.includes(n.type) || n.type === 'luz') n.x += 10;
    if (ficaNaAgua(n)) n.px = (+n.px || 0) + (+n.px > 70 ? -20 : 20);
    S.objs.push(n);
    S.sel = n.id;
    return { projeto: S };
  }
  if (m === 'pick-de' || m === 'pick-para') return { projeto, escolha: { pecaId: o.id, campo: m.slice(5) as 'de' | 'para' } };
  if (m === 'pipe') {
    const n: any = adicionarPecaNoProjeto(S, 'cano', { de: o.id, para: '', name: 'Cano de ' + o.name });
    S.sel = n.id;
    return { projeto: S, escolha: { pecaId: n.id, campo: 'para' } };
  }
  if (m === 'lv+' || m === 'lv-') {
    const sp = achar(S, o.apoio);
    if (sp) {
      o.apoioN = Math.min(Math.max(0, lvIdx(S, o, sp) + (m === 'lv+' ? 1 : -1)), levels(S, sp).length - 1);
      placeOn(S, o);
    }
    return { projeto: S };
  }
  if (o.type === 'isopor' && m !== 'rot') {
    if (m === 'full') { const l = isoTile(S, o.parede); if (l) S.sel = l.id; }
    else if (m === 'isocut') { const l = isoCut(S, o); if (l) S.sel = l.id; }
    else if (m[1] === 'x') o.pos = Math.max(0, (+o.pos || 0) + (m[0] === '+' ? passo : -passo));
    else o.y = Math.max(0, (+o.y || 0) + (m[0] === '+' ? passo : -passo));
    return { projeto: S };
  }
  if (m === 'vaso' && o.type === 'caixa') {
    // Canteiro que na verdade é um vaso (projetos do tempo do "Canteiro ou vaso"): vira a peça própria.
    const v: any = { ...TYPES.vaso.d, id: o.id, type: 'vaso', name: o.name, st: o.st, rot: 0, x: o.x, y: o.y, z: o.z };
    v.D = Math.max(5, Math.round(Math.min(+o.L || 30, +o.W || 30)));
    v.A = Math.max(5, Math.round(+o.H || 25));
    if (o.apoio) { v.apoio = o.apoio; v.apoioN = o.apoioN; }
    S.objs[S.objs.indexOf(o)] = v;
    S.objs.forEach((x: any) => { if (x.type === 'arco' && x.host === o.id) x.host = ''; });
    S.objs = S.objs.filter((x: any) => !(x.type === 'arco' && !x.host));
    S.sel = v.id;
    return { projeto: S };
  }
  if (/^base:lajota:\d+$/.test(m) && VAI_SOBRE_BASE.includes(o.type)) {
    const aviso = porSobreLajotas(S, o, +m.split(':')[2]);
    return aviso ? { projeto, aviso } : { projeto: { ...S, sel: o.id } };
  }
  if (/^base:(palete|caixote|mesa)$/.test(m) && VAI_SOBRE_BASE.includes(o.type)) {
    const aviso = porSobreBase(S, o, m.slice(5) as 'palete' | 'caixote' | 'mesa');
    if (aviso) return { projeto, aviso };
    S.sel = o.id;
    return { projeto: S };
  }
  if (m === 'embaixo' && COM_PES.includes(o.type)) {
    // Bancada nova na medida da peça. Se o tampo não aguenta, encurta o vão até o limite do balanço (o vidro não pode sobrar).
    let b: any;
    for (const f of o.type === 'aquario' ? [1] : [1, 0.8, 0.6]) {
      if (b) S.objs.pop();
      const extra = { name: `Bancada de ${o.name}`, L: Math.ceil(o.L * f), W: Math.ceil(+o.W), H: 60, nprat: 0, rot: o.rot || 0, y: 0 };
      b = adicionarPecaNoProjeto(S, 'bancada', extra);
      o.pe = ''; o.rod = ''; o.apoio = b.id; o.apoioN = 0;
      const A = box(S, o), [w, d] = fp(S, b);
      b.x = Math.max(0, Math.round(A.cx - w / 2)); b.z = Math.max(0, Math.round(A.cz - d / 2));
      placeOn(S, o);
      if (cargasDosNiveis(S, b).every(n => n.ok)) break;
    }
    S.sel = o.id;
    return { projeto: S };
  }
  if (m === 'rot') {
    if (PLACE.includes(o.type) && !giravel(o)) return { projeto };
    o.rot = proximoGiro(o);
    return { projeto: S };
  }
  if (ficaNaAgua(o) && /^[+-][xyz]$/.test(m)) {
    // Dentro da água, a posição é em % do vão: o passo em cm vira %.
    const v = aguaDaPeca(S, o), k = m[1] === 'x' ? 'px' : 'pz', [w, d] = fp(S, o), livre = v ? (k === 'px' ? 2 * v.mx - w : 2 * v.mz - d) : 0;
    if (m[1] === 'y' || cobreTudo(o) || livre <= 0) return { projeto };
    o[k] = Math.round(Math.min(100, Math.max(0, (+o[k] || 0) + (m[0] === '+' ? 100 : -100) * passo / livre)) * 10) / 10;
    return { projeto: S };
  }
  if (/^[+-][xyz]$/.test(m)) {
    const ax = m[1], d = m[0] === '+' ? passo : -passo;
    if (ax === 'y') o.apoio = '';
    o[ax] = Math.max(0, (+o[ax] || 0) + d);
    return { projeto: S };
  }
  return { projeto };
}

/** Botão "Repetir" do palete e do caixote: `colunas` lado a lado e `andares` empilhados, contando a própria peça. */
export function repetirPeca(projeto: Projeto, pecaId: string, colunas: number, andares: number): ResultadoEdicao {
  const S = clonar(projeto), o = achar(S, pecaId);
  if (!o) return { projeto };
  const r = repetirNoProjeto(S, o, colunas, andares);
  return typeof r === 'string' ? { projeto, aviso: r } : { projeto: S };
}

/** Botão "Ilha de caixotes com tampo". */
export function kitIlhaDeCaixotes(projeto: Projeto): ResultadoEdicao {
  const S = clonar(projeto), r = ilhaDeCaixotes(S);
  if (typeof r === 'string') return { projeto, aviso: r };
  S.sel = r.id;
  return { projeto: S };
}

/** Peça que os botões de mover (e as setas do teclado) deslocam: as posicionáveis, o isopor e a luz solta. */
export const movivelPorPasso = (o: Peca): boolean =>
  o.type === 'isopor' || PLACE.includes(o.type) || (ficaNaAgua(o) && !cobreTudo(o)) || (o.type === 'luz' && !o.sobre && o.fix !== 'parede');

/** Peça que o botão Girar (e a tecla R) gira. Fora: vaso, igual por todos os lados, e jardim de parede, virado pela parede dele. */
export const giravel = (o: Peca): boolean => PLACE.includes(o.type) && !jw(o) && o.type !== 'vaso';

/** Graus que a peça dá antes de repetir: a redonda tem quatro lados (Hortiva); as outras têm 0° e 90°, como no protótipo. */
export const voltaDoGiro = (o: Peca): number => QUATRO_LADOS.includes(o.type) ? 360 : 180;

/** Rotação guardada, em passos de 90°, dentro da volta da peça. */
export const giroAtual = (o: Peca, mais = 0): number => {
  const v = voltaDoGiro(o);
  return (((Math.round((+o.rot || 0) / 90) * 90 + mais) % v) + v) % v;
};

/** Um quarto de volta a mais. */
export const proximoGiro = (o: Peca): number => giroAtual(o, 90);

/** Excluir a peça (e o que dependia dela), como o botão Excluir do protótipo. */
export const excluirPeca = (projeto: Projeto, pecaId: string): Projeto => acaoDoEditor(projeto, pecaId, 'del').projeto;
export const duplicarPeca = (projeto: Projeto, pecaId: string): Projeto => acaoDoEditor(projeto, pecaId, 'dup').projeto;

/** Entrada digitada: o tipo do controle decide a coerção, como o `e.target.type` do protótipo. */
export type TipoDeEntrada = 'number' | 'checkbox' | 'texto';

/** Handler `input` do editor: aplica o valor de um campo com as regras do protótipo. */
export function alterarCampo(projeto: Projeto, pecaId: string, campo: string, valor: string | boolean, tipo: TipoDeEntrada = 'texto'): Projeto {
  const S = clonar(projeto), o = achar(S, pecaId);
  if (!o) return projeto;
  const k = campo, txt = String(valor);
  if (k === 'apoio') {
    const [id, n] = txt.split(':');
    o.apoio = id || '';
    o.apoioN = +n || 0;
    const sp = achar(S, o.apoio);
    if (sp) {
      const B = box(S, sp), [w, d] = fp(S, o);
      o.x = Math.max(0, Math.round(B.cx - w / 2));
      o.z = Math.max(0, Math.round(B.cz - d / 2));
      placeOn(S, o);
    } else o.y = 0;
    return S;
  }
  if (k === 'dob' && valor === true && !(+o.hq > 0)) o.hq = 2;
  if ((FIELDS[o.type as TipoPeca] || []).some(f => f[0] === k && f[2] === 'numo')) {
    o[k] = txt === '' ? '' : (parseFloat(txt) || 0);
    return S;
  }
  o[k] = tipo === 'checkbox' ? valor === true : tipo === 'number' ? (parseFloat(txt) || 0) : txt;
  if (['L', 'W', 'H', 'D', 'A', 'andares', 'n', 'col', 'pes', 'alt', 'cada'].includes(k)) o[k] = Math.max(k === 'pes' ? 0 : 1, o[k]);
  if (k === 'nprat') o[k] = Math.min(3, Math.max(0, Math.round(o[k])));
  if (k === 'nband') { o[k] = Math.max(0, Math.round(o[k])); completarAndares(o); }
  if (['vao', 'esa', 'esb', 'mea', 'meb'].includes(k)) o[k] = Math.max(1, o[k]);
  if (PREDEFINIDOS[o.type as TipoPeca] && ['L', 'W', 'H', 'D', 'A'].includes(k)) o.vol = '';
  if (k === 'y') o.apoio = '';
  if (['modelo', 'L', 'W', 'H', 'et', 'rod'].includes(k)) completarDesmontavel(o);
  if (k === 'pe' && temPes(o)) {
    // Com pés, a peça vai para o piso e perde os rodízios.
    o.apoio = ''; o.y = 0; o.rod = '';
    if (!(+o.peh > 0)) o.peh = PES.altura;
    if (!PES_MADEIRA[o.pesm]) o.pesm = '7.5';
    if (!PES_FERRO[o.pesf]) o.pesf = '40';
  }
  if (k === 'molde') {
    // Molde num canteiro: o tanque copia o vão interno dele.
    const h = canteiroDoMolde(S, o);
    if (h) Object.assign(o, vaoDoCanteiro(S, h));
  }
  if (k === 'em' && o.type === 'bomba') {
    const h = achar(S, o.em), ok = h && PUMPS.find(p => p[0] >= minFlow(h));
    if (ok && +o.vz < ok[0]) o.vz = ok[0];
  }
  return S;
}

/** Seletor "Tamanho" do editor: '' é personalizado; o resto é o índice da lista pronta. */
export function alterarTamanho(projeto: Projeto, pecaId: string, indice: string): Projeto {
  const S = clonar(projeto), o = achar(S, pecaId), pr = o && PREDEFINIDOS[o.type as TipoPeca];
  if (!o || !pr) return projeto;
  if (indice === '') o.vol = ''; else pr.aplicar(o, pr.lista[+indice]);
  return S;
}

/** Campos da configuração do cômodo e do material (handler `input` do cfgR/cfgM). */
export function alterarConfig(projeto: Projeto, chave: string, texto: string): Projeto {
  const v = parseFloat(texto);
  if (!isFinite(v) || v < 0) return projeto;
  const S = clonar(projeto);
  (S.cfg as Record<string, unknown>)[chave] = chave === 'kerf' ? v : Math.max(0.1, v);
  return S;
}

/** Quem pede para enquadrar a câmera depois de mudar o cômodo. */
export const mudaOComodo = (chave: string): boolean => DADOS_DA_CONFIG_DO_COMODO.includes(chave);

/** Fim do arraste: grava os campos novos que a cena calculou (o que o drop() do protótipo escreve). */
export function aplicarPatch(projeto: Projeto, pecaId: string, patch: Record<string, unknown>): Projeto {
  if (!achar(projeto, pecaId)) return projeto;
  const S = clonar(projeto);
  Object.assign(achar(S, pecaId), patch);
  return S;
}

/** Troca a lista de material bruto da peça. As etapas mudam, então o andamento segue a última etapa que já estava feita. */
export function mudarBruto(projeto: Projeto, pecaId: string, lista: MaterialBruto[]): Projeto {
  if (!achar(projeto, pecaId)) return projeto;
  const S = clonar(projeto), o = achar(S, pecaId), ids = (): string[] => passosDaMontagem(S, o).map(p => p.id), feitas = ids().slice(0, Math.max(0, Math.round(+o.mont || 0)));
  if (lista.length) o.bruto = structuredClone(lista); else delete o.bruto;
  if (feitas.length) { const novas = ids(); o.mont = novas.reduce((m, id, i) => feitas.includes(id) ? i + 1 : m, 0); }
  return S;
}

/** Status escolhido na lista da aba de status (valor vem do select, como texto). */
export function alterarStatus(projeto: Projeto, pecaId: string, status: string | number): Projeto {
  const S = clonar(projeto), o = achar(S, pecaId);
  if (!o) return projeto;
  o.st = +status;
  return S;
}

/** Escolha da ponta de um cano no 3D (o clique em modo startPick). */
export function escolherPonta(projeto: Projeto, canoId: string, campo: 'de' | 'para', alvoId: string): ResultadoEdicao {
  const S = clonar(projeto), p = achar(S, canoId);
  if (!p) return { projeto };
  const outra = campo === 'de' ? p.para : p.de;
  if (alvoId === outra) return { projeto, aviso: 'Escolha uma peça diferente da outra ponta' };
  p[campo] = alvoId;
  S.sel = p.id;
  return { projeto: S };
}

/** Texto da barra de escolha. */
export const textoDaEscolha = (campo: string): string => campo === 'de' ? 'Toque na peça de onde o cano sai' : 'Toque na peça onde o cano chega';

/** Peças que o modo de escolha aceita (as que ficam no piso, como PLACE no protótipo). */
export const elegiveisDaEscolha = (projeto: Projeto): string[] => projeto.objs.filter(o => PLACE.includes(o.type)).map(o => o.id);

/** Botão "Isopor nas 3 paredes": quantas placas já existem nas paredes (o protótipo pergunta antes de apagar). */
export const placasNasParedes = (projeto: Projeto): number =>
  projeto.objs.filter(o => o.type === 'isopor' && ['fundo', 'esq', 'dir'].includes(o.parede)).length;

/** Cobre o fundo, a esquerda e a direita com isopor (apaga as placas que já estavam nelas). */
export function isoporNasTresParedes(projeto: Projeto): Projeto {
  return cobrirComIsopor(cobrirComIsopor(cobrirComIsopor(projeto, 'fundo'), 'esq'), 'dir');
}

/** Botão do sistema de recirculação (Embrapa): tanque, decantador, filtro biológico, sump, canos e bomba. */
export function kitDeAquaponia(projeto: Projeto, selecionadaId?: string | null): Projeto {
  const S = clonar(projeto);
  aplicarSel(S, selecionadaId);
  let tank: any = achar(S, S.sel);
  if (!tank || !(verificarAguaVista(tank) || tank.type === 'caixad')) {
    tank = adicionarPecaNoProjeto(S, 'caixad', { name: 'Tanque dos peixes', vol: 310, D: 103, A: 61, x: 10, z: 20, y: 40 });
  }
  let x = tank.x + box(S, tank).w + 10;
  const z = tank.z;
  const tb = (name: string, func: string, i: number): any => {
    const r = TAMB[i], o = adicionarPecaNoProjeto(S, 'tambor', { name, func, vol: r[0], D: r[1], A: r[2], x, z, y: 0 });
    x += r[1] + 10;
    return o;
  };
  const d = tb('Decantador', 'decant', 7), f = tb('Filtro biológico', 'filtro', 4), s = tb('Sump', 'sump', 3);
  const p = (name: string, de: string, para: string, dm: number, saida: string): Peca => adicionarPecaNoProjeto(S, 'cano', { name, de, para, dm, saida });
  p('Tanque para decantador', tank.id, d.id, 40, 'topo');
  p('Decantador para filtro', d.id, f.id, 40, 'topo');
  p('Filtro para sump', f.id, s.id, 40, 'topo');
  p('Retorno ao tanque', s.id, tank.id, 25, 'fundo');
  const need = box(S, tank).y1 / 100 + 0.3, pm = PUMPS.find(q => q[1] >= need && q[0] >= minFlow(s)) || PUMPS[PUMPS.length - 1];
  adicionarPecaNoProjeto(S, 'bomba', { name: 'Bomba do sump', em: s.id, vz: pm[0] });
  S.sel = tank.id;
  return S;
}

/** Botões que montam o filtro de sementeiras, em pilha, lado a lado ou numa jardineira em 3 partes, ligado ao tanque selecionado, ao primeiro que existir ou a um novo (Hortiva). */
export function kitDeFiltro(projeto: Projeto, arranjo: ArranjoDoFiltro, selecionadaId?: string | null): Projeto {
  const S = clonar(projeto);
  aplicarSel(S, selecionadaId);
  S.sel = montarFiltro(S, arranjo, achar(S, S.sel)).id;
  return S;
}

/** qToggle: inclui ou tira a peça da cotação (ou cota só ela). */
export function alternarNaCotacao(projeto: Projeto, pecaId: string, soEla = false): Projeto {
  const S = clonar(projeto), q = S.quotes, cur = new Set(pecasDaCotacao(S).map(o => o.id));
  if (soEla) { cur.clear(); cur.add(pecaId); } else if (cur.has(pecaId)) cur.delete(pecaId); else cur.add(pecaId);
  q.mode = 'custom';
  q.ids = [...cur];
  return S;
}

/** Botões "Todas", "Só as em cotação" e "Limpar" da seleção de peças da cotação. */
export function escolherModoDaCotacao(projeto: Projeto, modo: 'all' | 'st1' | 'none'): Projeto {
  const S = clonar(projeto);
  if (modo === 'none') { S.quotes.mode = 'custom'; S.quotes.ids = []; } else S.quotes.mode = modo;
  return S;
}

/* ------------------------------------------------------------------------------------------------
 * Menus de contexto
 * ---------------------------------------------------------------------------------------------- */

const PUTL: Record<string, string> = {
  luz: 'Luz em cima', arco: 'Arco para trepadeira', bomba: 'Bomba dentro', chuveiro: 'Chuveiro na chegada',
  furado: 'Cano com furos na chegada', timer: 'Timer', caixa: 'Canteiro em cima', aquario: 'Aquário em cima',
  tambor: 'Tambor em cima', caixad: 'Caixa d\'água em cima', vaso: 'Vaso em cima', tanque: 'Tanque de cimento em cima', sementeira: 'Sementeira em cima', bacia: 'Bacia em cima',
  areia: 'Areia no fundo', plantagua: 'Planta aquática', tronco: 'Tronco', toca: 'Toca (esconderijo)', aquecedor: 'Aquecedor com termostato', esponja: 'Filtro de esponja', sifao: 'Sifão de limpeza',
  caixote: 'Caixote em cima', palete: 'Palete em cima', tampo: 'Tampo em cima', bancada: 'Bancada em cima',
};
const NOME_DA_PAREDE: Record<string, string> = { fundo: 'Parede do fundo', esq: 'Parede da esquerda', dir: 'Parede da direita' };

const sep = (): ItemDoMenu => ({ tipo: 'separador' });
const tit = (rotulo: string): ItemDoMenu => ({ tipo: 'titulo', rotulo });
const btn = (rotulo: string, acao: string, perigo = false): ItemDoMenu => ({ tipo: 'item', rotulo, acao, ...(perigo ? { perigo } : {}) });

/** cmSurf: opções do menu de uma superfície (piso, parede ou teto). */
export function opcoesDoMenuDaSuperficie(projeto: Projeto, sf: SuperficieTocada, vista?: 'conf' | 'confteto'): MenuDescrito {
  const isoK = sf.kind === 'piso' ? 'chao' : sf.wall as string;
  if (vista === 'conf' || vista === 'confteto') {
    const tk = vista === 'confteto' ? 'teto' : isoK, n = projeto.objs.filter(o => o.type === 'isopor' && o.parede === tk).length;
    return {
      titulo: tk === 'teto' ? 'Teto' : sf.kind === 'piso' ? 'Piso' : NOME_DA_PAREDE[sf.wall as string],
      dica: `Já ${n === 1 ? 'tem 1 placa' : `tem ${n} placas`} de isopor aqui. Quer apagar ${n === 1 ? 'ela' : 'elas'} e cobrir tudo com placas novas?`,
      itens: [btn('Apagar e cobrir tudo', tk === 'teto' ? 'new:isotetofull!' : 'new:isofull!', true), btn('Cancelar', 'close')],
    };
  }
  if (sf.kind === 'piso') {
    return {
      titulo: 'Piso: colocar aqui',
      itens: [
        ...['caixa', 'vaso', 'bancada', 'estante', 'aquario', 'tanque', 'sementeira', 'caixad', 'tambor', 'jardim', 'mesa', 'palete', 'caixote', 'tampo', 'lajota', 'churrasqueira', 'bacia'].map(t => btn(TYPES[t as TipoPeca].label, 'new:' + t)),
        sep(), btn('Placa de isopor aqui', 'new:iso1'), btn('Isopor no piso inteiro', 'new:isofull'),
        sep(), tit('No teto, acima daqui'),
        btn('Luz', 'new:luzteto'), btn('Vaso suspenso', 'new:susteto'), btn('Placa de isopor no teto', 'new:isoteto1'), btn('Isopor no teto inteiro', 'new:isotetofull'),
      ],
    };
  }
  const itens: ItemDoMenu[] = [];
  if (sf.iso && achar(projeto, sf.iso)) itens.push(btn('Editar a placa de isopor tocada', 'sel:' + sf.iso), sep());
  itens.push(btn('Luz', 'new:luz'), btn('Janela', 'new:janela'), btn('Vaso suspenso', 'new:suspenso'));
  if (sf.wall !== 'dir') itens.push(btn('Jardim vertical', 'new:jardim'));
  itens.push(sep(), btn('Placa de isopor aqui', 'new:iso1'), btn('Isopor na parede inteira', 'new:isofull'));
  if (projeto.objs.some(o => o.type === 'isopor' && o.parede === sf.wall) && wallObs(projeto, sf.wall as string).length) itens.push(btn('Recortar o isopor em volta das peças', 'new:isocutall'));
  itens.push(sep(), btn('Cano ligando duas peças', 'new:cano'), sep(), tit('No teto, perto desta parede'),
    btn('Luz no teto', 'new:luzteto'), btn('Placa de isopor no teto', 'new:isoteto1'), btn('Isopor no teto inteiro', 'new:isotetofull'));
  return { titulo: `${NOME_DA_PAREDE[sf.wall as string]}: colocar aqui`, itens };
}

/** Executa um item do menu de superfície (`new:`, `sel:` ou `close`). */
export function executarAcaoDaSuperficie(projeto: Projeto, acao: string, sf: SuperficieTocada): ResultadoEdicao {
  if (acao.startsWith('sel:')) { const S = clonar(projeto); S.sel = acao.slice(4); return { projeto: S }; }
  if (acao.startsWith('new:')) return criarNaSuperficie(projeto, acao.slice(4), sf);
  return { projeto };
}

type LinhaDoMenu = [rotulo: string, acao: string, direita?: string | boolean, desabilitado?: boolean];
interface Submenu { title: string; items: LinhaDoMenu[] }

/** cmSpec: as linhas do menu principal da peça e dos submenus. */
function especDoMenu(S: Projeto, o: any): { main: LinhaDoMenu[]; subs: Record<string, Submenu> } {
  const F: Record<string, any> = Object.fromEntries((FIELDS[o.type as TipoPeca] || []).map(f => [f[0], f]));
  const subs: Record<string, Submenu> = {}, main: LinhaDoMenu[] = [];
  const sel = (k: string, lab: string, list: any[][]): void => {
    subs[k] = { title: lab, items: list.map(([v, l]) => [l, 'set:' + k + ':' + v, String(o[k]) === String(v)] as LinhaDoMenu) };
    const cur = list.find(([v]) => String(v) === String(o[k]));
    main.push([lab, 'sub:' + k, cur ? cur[1] : '']);
  };
  const fsel = (k: string, lab?: string): void => { if (F[k]) sel(k, lab || F[k][1], F[k][3]); };
  const chk = (k: string, lab: string): void => { main.push([lab, 'tog:' + k, o[k] ? 'Sim' : 'Não']); };
  const nums = (k: string, lab: string, a: number, b: number): void => { const l: any[][] = []; for (let i = a; i <= b; i++) l.push([i, String(i)]); sel(k, lab, l); };
  const pre = (): void => {
    const pr = PREDEFINIDOS[o.type as TipoPeca];
    if (!pr) return;
    subs['pre'] = { title: 'Tamanho', items: pr.lista.map((r, i) => [pr.rotulo(r), 'pre:' + i, +o.vol === r[0]] as LinhaDoMenu) };
    const c = pr.lista.find(r => +o.vol === r[0]);
    main.push(['Tamanho', 'sub:pre', c ? `${fmt(c[0], 0)} L` : 'Personalizado']);
  };
  switch (o.type) {
    case 'caixa': {
      const an = andaresDoCanteiro(S, o);
      chk('fundo', 'Fundo de madeira');
      if (!an.n) { chk('cantos', 'Sarrafos nos cantos'); chk('tampa', 'Tampa'); }
      nums('nband', 'Andares de bancada', 0, MAX_ANDARES);
      if (an.n) { sel('vao', 'Vão entre os andares', [25, 30, 35, 40, 50, 60, 80].map(v => [v, v + ' cm'])); chk('meio', 'Reforço no meio'); chk('furo', 'Furo de drenagem'); chk('trava', 'Travamento em X'); }
      if (an.n || !o.tampa) { fsel('horta'); fsel('fruta'); }
      main.push(['Transformar em vaso', 'm:vaso']);
      break;
    }
    case 'vaso':
      fsel('formato');
      if (o.formato !== 'pet') { sel('D', 'Diâmetro ou lado', [15, 20, 25, 30, 40, 50, 60].map(v => [v, v + ' cm'])); fsel('mat'); }
      break;
    case 'bancada': nums('nprat', 'Prateleiras embaixo', 0, 3); break;
    case 'caixote': fsel('boca'); fsel('cor'); chk('ref', 'Reforço'); break;
    case 'mesa': fsel('modelo'); if (o.modelo === 'pes') { fsel('quadro'); fsel('cor'); chk('tenho', 'Já tenho as tábuas e os caibros'); break; } fsel('cav'); fsel('montantes'); chk('maos', 'Mãos-francesas'); break;
    case 'tampo': fsel('cor'); break;
    case 'lajota': nums('andares', 'Andares de lajota', 1, MAX_ANDARES_DE_LAJOTA); fsel('tijolo'); break;
    case 'churrasqueira': nums('fgre', 'Fiadas até a grelha', 2, medirChurrasqueira(o).fpar); chk('ceu', 'Fica ao ar livre'); break;
    case 'estante': nums('andares', 'Andares', 1, 6); break;
    case 'tambor': fsel('func'); pre(); break;
    case 'aquario': case 'caixad': pre(); break;
    case 'bacia': fsel('conteudo'); if (conterTerra(o)) { fsel('horta'); fsel('fruta'); } break;
    case 'sementeira': fsel('recheio'); sel('camada', 'Altura do recheio', [5, 9, 12, 15].map(v => [v, v + ' cm'])); break;
    case 'tanque': fsel('ntq'); fsel('massa'); if (o.massa !== 'leve') fsel('traco'); fsel('metodo'); break;
    case 'jardim': fsel('tipo'); nums('n', 'Níveis', 2, 8); break;
    case 'bomba': {
      const h = achar(S, o.em), mf = h ? minFlow(h) : 0;
      subs['vz'] = { title: 'Vazão da bomba', items: PUMPS.map(p => [`${p[0]} L/h, sobe ${fmt(p[1])} m${p[0] < mf ? ' (fraca)' : ''}`, 'set:vz:' + p[0], +o.vz === p[0], p[0] < mf] as LinhaDoMenu) };
      main.push(['Vazão', 'sub:vz', o.vz + ' L/h']);
      break;
    }
    case 'areia': sel('alt', 'Altura da camada', [1, 2, 3, 4, 5].map(v => [v, v + ' cm'])); fsel('cor'); break;
    case 'plantagua':
      sel('especie', 'Espécie', Object.entries(ESPECIES).map(([k, v]) => [k, v.nome]));
      if (cobreTudo(o)) sel('cob', 'Superfície coberta', [10, 20, 30, 40, 50].map(v => [v, v + '%'])); else nums('n', 'Mudas juntas', 1, 9);
      break;
    case 'tronco': sel('L', 'Comprimento', [15, 20, 25, 30, 40, 50].map(v => [v, v + ' cm'])); fsel('giro'); break;
    case 'toca': sel('tipo', 'Tipo', Object.entries(TOCAS).map(([k, v]) => [k, v.nome])); sel('L', 'Comprimento', [10, 12, 15, 20, 25].map(v => [v, v + ' cm'])); fsel('giro'); break;
    case 'aquecedor': sel('W', 'Potência', AQUECEDORES.map(([w]) => [w, w + ' W'])); sel('temp', 'Liga abaixo de', [22, 23, 24, 25, 26].map(v => [v, v + ' °C'])); break;
    case 'sifao': fsel('lado'); break;
    case 'janela': fsel('tipo'); fsel('grade'); fsel('parede'); break;
    case 'suspenso':
      fsel('fix'); fsel('D');
      if (o.fix === 'parede') fsel('parede'); else sel('corda', 'Corda até o teto', [20, 40, 60, 80, 100].map(v => [v, v + ' cm']));
      break;
    case 'chuveiro': {
      fsel('forma');
      const cn = achar(S, o.cano), nv = nivelDoChuveiro(S, o, cn ? achar(S, cn.para) : undefined);
      if (nv) sel('nivel', 'Molha', [[0, 'A terra do canteiro'], ...nv.an.tampos.map((_, k) => [k + 1, `O andar ${k + 1}`])]);
      if (o.forma === 'furado') { sel('esp', 'Distância entre furos', [5, 8, 10, 15, 20].map(v => [v, v + ' cm'])); fsel('furo'); }
      sel('alt', 'Altura acima da peça', [10, 20, 30, 40, 50, 60, 80].map(v => [v, v + ' cm']));
      if (!main[main.length - 1][2]) main[main.length - 1][2] = o.alt + ' cm';
      if (o.forma !== 'furado') fsel('diam');
      break;
    }
    case 'timer':
      sel('cada', 'Liga a cada', [[15, '15 min'], [30, '30 min'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas'], [360, '6 horas']]);
      sel('dura', 'Fica ligado', [[1, '1 min'], [2, '2 min'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min']]);
      break;
    case 'cano': {
      main.push(['Tocar na saída no 3D', 'm:pick-de'], ['Tocar na chegada no 3D', 'm:pick-para']);
      fsel('saida'); fsel('dm');
      const rt = route(S, o);
      if (rt) main.push(['Subir a passagem 10 cm', 'ry:10', fmt(rt.ry, 0) + ' cm'], ['Descer a passagem 10 cm', 'ry:-10']);
      if (DESFAZ_CANO.some(k => o[k] !== undefined && o[k] !== '')) main.push(['Voltar ao traçado automático', 'rauto']);
      break;
    }
    case 'luz': {
      sel('W', 'Potência', [[20, '20 W'], [30, '30 W'], [40, '40 W'], [50, '50 W'], [100, '100 W']]); fsel('fix');
      const h = achar(S, o.sobre), n = h ? andaresDoCanteiro(S, h).n : 0;
      if (o.fix === 'andar' && n) nums('nivel', 'Embaixo do andar', 1, n);
      if (o.fix === 'estaca' && n) sel('estaca', 'Estaca', (F['estaca'][3] as any[][]).slice(0, andaresDoCanteiro(S, h!).meio ? 6 : 4));
      break;
    }
    case 'isopor':
      fsel('parede'); fsel('e');
      if (!flat(o)) main.push(['Recortar em volta das peças', 'm:isocut']);
      main.push(['Cobrir a parede toda', 'm:full']);
      break;
    case 'arco': fsel('mat'); fsel('dir'); break;
  }
  const rc = oQueRecebe(S, o).filter(t =>
    t === 'areia' ? !S.objs.some(x => x.type === 'areia' && x.em === o.id)
      : t === 'bomba' ? !S.objs.some(x => x.type === 'bomba' && x.em === o.id)
      : t === 'furado' ? !S.objs.some(x => x.type === 'chuveiro' && x.cano === o.id)
        : ['chuveiro', 'timer'].includes(t) ? !S.objs.some(x => x.type === t && x.cano === o.id) : true);
  if (rc.length) {
    subs['put'] = { title: 'Colocar em ' + o.name, items: rc.map(t => [PUTL[t] || TYPES[t as TipoPeca].label + ' em cima', 'put:' + t] as LinhaDoMenu) };
    main.unshift(['Colocar aqui', 'sub:put', '']);
  }
  if (COM_PES.includes(o.type)) fsel('pe');
  if (ROT.includes(o.type) && !temPes(o) && o.modelo !== 'pes') fsel('rod');
  if (['caixa', 'bancada', 'estante'].includes(o.type)) chk('dob', 'Dobradiças');
  const sup = o.apoio && achar(S, o.apoio);
  if (sup && levels(S, sup).length > 1) main.push(['Nível acima', 'm:lv+'], ['Nível abaixo', 'm:lv-']);
  if (PLACE.includes(o.type)) main.push(['Ligar um cano daqui', 'm:pipe']);
  if (giravel(o)) main.push(['Girar', 'm:rot']);
  return { main, subs };
}

const linha = ([rotulo, acao, r, dis]: LinhaDoMenu): ItemDoMenu => {
  const radio = typeof r === 'boolean', sub = acao.startsWith('sub:');
  const item: ItemDoMenu = { tipo: 'item', rotulo, acao };
  if (radio) item.marcado = r as boolean;
  else if (r !== undefined && r !== '') item.direita = String(r);
  if (sub) item.submenu = true;
  if (dis) item.desabilitado = true;
  return item;
};

/**
 * cmOpen: opções do menu de uma peça. `vista` escolhe a tela do menu: nada (principal), `st` (status)
 * ou a chave de um submenu (`fix`, `put`, `pre`...). Vista desconhecida volta ao menu principal.
 */
export function opcoesDoMenuDaPeca(projeto: Projeto, pecaId: string, vista?: string): MenuDescrito | null {
  const o = achar(projeto, pecaId);
  if (!o) return null;
  const sp = especDoMenu(projeto, o), stc = STATUS[(+o.st || 1) - 1];
  const voltar = (): ItemDoMenu[] => [sep(), { tipo: 'item', rotulo: '‹ Voltar', acao: 'back' }];
  if (vista === 'st') {
    return {
      titulo: `Status de ${o.name}`,
      itens: [
        ...ETAPAS_DE_STATUS.flatMap(({ titulo, indices }): ItemDoMenu[] => [
          { tipo: 'titulo', rotulo: titulo },
          ...indices.map((i): ItemDoMenu => ({ tipo: 'item', rotulo: STATUS[i][0], acao: 'st:' + (i + 1), marcado: (+o.st || 1) === i + 1, cor: STATUS[i][1] })),
        ]),
        ...voltar(),
      ],
    };
  }
  if (vista === 'cot' && o.type !== 'cano') {
    // Submenu "Cotação ›" (Hortiva): as três ações de cotação, que no protótipo ficam soltas no menu principal.
    const naCotacao = new Set(pecasDaCotacao(projeto).map(x => x.id)).has(o.id);
    return {
      titulo: `Cotação: ${o.name}`,
      itens: [btn(naCotacao ? 'Tirar da cotação' : 'Incluir na cotação', 'q'), btn('Cotar só esta peça', 'q1'), btn('Cotar todas as peças', 'qa'), ...voltar()],
    };
  }
  if (vista && sp.subs[vista]) {
    const v = sp.subs[vista];
    return { titulo: `${v.title}: ${o.name}`, itens: [...v.items.map(linha), ...voltar()] };
  }
  const inq = new Set(pecasDaCotacao(projeto).map(x => x.id)).has(o.id);
  const itens: ItemDoMenu[] = [{ tipo: 'item', rotulo: 'Status', acao: 'sub:st', direita: stc[0], submenu: true, cor: stc[1] }];
  if (sp.main.length) itens.push(sep(), ...sp.main.map(linha));
  if (o.type !== 'cano') itens.push(sep(), { tipo: 'item', rotulo: 'Cotação', acao: 'sub:cot', direita: inq ? 'Na cotação' : 'Fora', submenu: true });
  itens.push(sep(), btn('Duplicar', 'm:dup'), btn('Excluir', 'm:del', true));
  return { titulo: o.name, itens };
}

/** Executa um item do menu de uma peça (tudo o que não for navegar entre telas do menu). */
export function executarAcaoDoMenuDaPeca(projeto: Projeto, pecaId: string, acao: string): ResultadoEdicao {
  const base = clonar(projeto), o = achar(base, pecaId);
  if (!o) return { projeto };
  base.sel = o.id;
  const [k0, k1, k2] = acao.split(':');
  if (k0 === 'm') return acaoDoEditor(base, o.id, k1);
  if (k0 === 'add') return adicionarPeloBotao(base, k1, o.id);
  if (k0 === 'put') return colocarEm(base, k1, o.id);
  if (acao === 'q') return { projeto: alternarNaCotacao(base, o.id) };
  if (acao === 'q1') return { projeto: alternarNaCotacao(base, o.id, true) };
  if (acao === 'qa') return { projeto: escolherModoDaCotacao(base, 'all') };
  const S = base, p = achar(S, pecaId);
  if (k0 === 'st') p.st = +k1;
  else if (k0 === 'tog') { p[k1] = !p[k1]; if (k1 === 'dob' && p.dob && !(+p.hq > 0)) p.hq = 2; }
  else if (k0 === 'ry') { const rt = route(S, p); if (rt) p.ry = Math.max(0, Math.round(rt.ry + +k1)); }
  else if (acao === 'rauto') DESFAZ_CANO.forEach(k => delete p[k]);
  else if (k0 === 'pre') { const pr = PREDEFINIDOS[p.type as TipoPeca]; if (pr) pr.aplicar(p, pr.lista[+k1]); }
  else if (k0 === 'set') {
    const f = (FIELDS[p.type as TipoPeca] || []).find(x => x[0] === k1);
    const num = (f && (f[2] === 'num' || f[2] === 'pump')) || (/^-?\d+(\.\d+)?$/.test(k2) && typeof p[k1] === 'number');
    p[k1] = num ? +k2 : k2;
    if (k1 === 'modelo' || k1 === 'rod') completarDesmontavel(p);
    if (k1 === 'nband') { p.nband = +k2; completarAndares(p); }
    if (PREDEFINIDOS[p.type as TipoPeca] && ['L', 'W', 'H', 'D', 'A'].includes(k1)) p.vol = '';
    if (k1 === 'fix' && k2 === 'parede' && !p.parede) p.parede = 'fundo';
  }
  return { projeto: S };
}
