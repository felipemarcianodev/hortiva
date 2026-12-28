/** Mesa de quatro pés desmontável (Hortiva, não existe no protótipo): quadro de ripas em pé, pés parafusados e travessas baixas em H. */
import { CORES_DO_TAMPO } from './cores';
import { calcularCargaMaxima, calcularViga, type Secao } from './resistencia';
import type { ItemDeCompra, Parte, Peca } from './tipos';

/**
 * Medidas fixas, em cm: pé de 5 × 5; `sobraL` e `sobraW` são o recuo padrão do quadro em cada lado do tampo; `vao` é a maior
 * distância entre as travessas que seguram o tampo; `chao` é a ripa apoiada no piso, no lugar da travessa baixa.
 */
const MEDIDAS = { pe: 5, sobraL: 5, sobraW: 1, vao: 35, trava: 15, calco: 12, chao: { b: 3, h: 5 } };
export interface MadeiraDoQuadro { rotulo: string; /** Espessura. */ b: number; /** Altura das peças de fora e das travessas do meio. */ alta: number; baixa: number; /** Sai do mesmo caibro dos pés. */ caibro: boolean }
/** Madeira do quadro embaixo do tampo. */
export const QUADROS: Record<string, MadeiraDoQuadro> = {
  '': { rotulo: 'Ripa de 2,5 × 10 cm, em pé', b: 2.5, alta: 10, baixa: 7, caibro: false },
  '5': { rotulo: 'Caibro de 5 × 5 cm', b: 5, alta: 5, baixa: 5, caibro: true },
  '7.5': { rotulo: 'Perna de 3 (7,5 × 7,5 cm)', b: 7.5, alta: 7.5, baixa: 7.5, caibro: true },
};
/** Recipiente de referência: trecho que ele apoia no comprimento e na largura, em cm. `teto` é o limite das juntas, sem ensaio, em kg. */
export const CARGA_DA_MESA = { apoio: 50, fundo: 45, teto: 120 };
/** Comprimentos de parafuso M6 à venda, em mm. */
const COMPRIMENTOS = [90, 100, 120, 150];
const escolherM6 = (madeira: number): string => `M6 × ${COMPRIMENTOS.find(c => c >= madeira * 10 + 12) ?? COMPRIMENTOS[COMPRIMENTOS.length - 1]} mm`;
/** Chipboard que atravessa a primeira madeira e entra na segunda sem sair do outro lado, pela espessura da primeira. */
const escolherChip = (b: number): string => b > 5 ? '6 × 120 mm' : b > 3 ? '5 × 90 mm' : '4,5 × 60 mm';

const ler = (v: unknown, p: number): number => +(v as number) > 0 ? +(v as number) : p;
const lerRecuo = (v: unknown, p: number, max: number): number => Math.max(0, Math.min(max, v === undefined || v === null || v === '' ? p : +(v as number) || 0));

export const verificarDesmontavel = (o: Peca): boolean => o.type === 'mesa' && o.modelo === 'pes';
export const escolherQuadro = (o: Peca): MadeiraDoQuadro => QUADROS[String(o.quadro ?? '')] ?? QUADROS[''];

/** Menores medidas que o quadro aceita, em cm; a altura soma a espessura do tampo. */
const MINIMO = { L: 50, W: 30, abaixo: 27 };
/** Maior recuo do quadro: fração do tampo e, no comprimento, cm. Mais que isso, a mesa vira para a ponta e a tábua fica sem apoio. */
const RECUO = { fracao: 0.2, L: 20 };

/** Padrão nos campos que só este modelo tem, medidas a partir do mínimo e sem rodízios, que não cabem no pé (muta a peça). */
export function completarDesmontavel(o: Peca): void {
  if (!verificarDesmontavel(o)) return;
  o.et ||= 1.5; o.ntab ||= 2; o.cor ||= 'claro'; o.tenho ??= false; o.quadro ??= ''; o.rod = '';
  o.L = Math.max(MINIMO.L, ler(o.L, 150)); o.W = Math.max(MINIMO.W, ler(o.W, 55)); o.H = Math.max(+o.et + MINIMO.abaixo, ler(o.H, 75));
}

export interface MedidasDesmontavel {
  L: number; W: number; H: number; /** Espessura e número de tábuas do tampo. */ e: number; tabuas: number;
  quadro: MadeiraDoQuadro; /** Quadro por fora. */ qL: number; qW: number;
  /** Pé: comprimento e centro, a partir do meio da mesa. */ alturaPe: number; px: number; pz: number;
  /** Do chão até a travessa baixa. */ trava: number; /** Comprimento da ripa no chão, na largura (0 = travessa baixa entre os pés). */ pisa: number;
  /** Centro de cada travessa que segura o tampo. */ travessas: number[];
}

export function medirDesmontavel(o: Peca): MedidasDesmontavel {
  const { pe, sobraL, sobraW } = MEDIDAS, quadro = escolherQuadro(o), menor = 2 * (quadro.b + pe);
  const L = Math.max(MINIMO.L, ler(o.L, 150)), W = Math.max(MINIMO.W, ler(o.W, 55)), e = ler(o.et, 1.5), H = Math.max(e + MINIMO.abaixo, ler(o.H, 75));
  const qL = L - 2 * lerRecuo(o.recl, sobraL, Math.min(RECUO.L, L * RECUO.fracao, (L - menor - 10) / 2)), qW = W - 2 * lerRecuo(o.recw, sobraW, Math.min(W * RECUO.fracao, (W - menor - 2) / 2));
  const util = qL - quadro.b, vaos = Math.ceil(util / MEDIDAS.vao - 1e-9), pz = qW / 2 - quadro.b - pe / 2, pisa = ler(o.pisa, 0);
  return {
    L, W, H, e, tabuas: Math.min(10, Math.max(1, Math.round(ler(o.ntab, 2)))), quadro, qL, qW, alturaPe: H - e, px: qL / 2 - quadro.b - pe / 2, pz,
    trava: pisa ? 0 : Math.min(MEDIDAS.trava, H - e - quadro.alta - quadro.baixa), pisa: pisa && Math.max(pisa, 2 * pz + pe),
    travessas: Array.from({ length: vaos + 1 }, (_, i) => -util / 2 + i * util / vaos),
  };
}

/** Largura da base que segura a mesa em pé, em cm. */
export const medirBase = (m: MedidasDesmontavel): number => Math.max(m.pisa, 2 * m.pz + MEDIDAS.pe);

export interface ParafusoDaMesa { uso: 'quadro' | 'pes' | 'calco' | 'embaixo' | 'cantoneiras'; tipo: 'm6' | 'chip'; medida: string; qtd: number }
/** Todos os parafusos da mesa, por uso: a lista de compras e o passo a passo saem daqui. */
export function listarParafusos(o: Peca): ParafusoDaMesa[] {
  const m = medirDesmontavel(o), { b, caibro } = m.quadro, { pe, chao } = MEDIDAS, calco = caibro ? pe : b;
  const criar = (uso: ParafusoDaMesa['uso'], tipo: ParafusoDaMesa['tipo'], medida: string, qtd: number): ParafusoDaMesa => ({ uso, tipo, medida, qtd });
  return [
    criar('quadro', 'chip', escolherChip(b), m.travessas.length * 4),
    // No quadro de caibro só cabe um parafuso por face; o terceiro atravessa o calço.
    criar('pes', 'm6', escolherM6(b + pe), caibro ? 8 : 12),
    ...(caibro ? [criar('calco', 'm6', escolherM6(calco + pe), 4)] : []),
    criar('calco', 'chip', escolherChip(calco), 8),
    // A ripa do chão não tem altura para dois M6: um e dois chipboard.
    criar('embaixo', 'm6', escolherM6((m.pisa ? chao.b : 2.5) + pe), m.pisa ? 4 : 8),
    ...(m.pisa ? [criar('embaixo', 'chip', escolherChip(chao.b), 8)] : []),
    criar('cantoneiras', 'chip', m.e > 1.8 ? '3,5 × 16 mm' : '3,5 × 12 mm', m.travessas.length * 2 * 4),
    criar('cantoneiras', 'chip', '3,5 × 20 mm', 16),
    ...(caibro ? [criar('cantoneiras', 'chip', '4,5 × 40 mm', 32)] : []),
  ];
}
/** Os parafusos de um uso, escritos para o passo a passo. */
export const descreverParafusos = (o: Peca, uso: ParafusoDaMesa['uso']): string[] => listarParafusos(o).filter(p => p.uso === uso)
  .map(p => p.tipo === 'm6' ? `Parafuso ${p.medida} com porca autotravante e 2 arruelas largas: ${p.qtd}` : `Parafuso chipboard de ${p.medida}: ${p.qtd}`);

const PESO_DA_MADEIRA = 0.00055;
/** O que fica em cima dos pés e pesa no quadro. */
const NO_ALTO = /^(Tábua do tampo|Ripa comprida|Ripa curta|Travessa do tampo)$/;
/** Peso próprio aproximado da mesa, ou só das peças que `nomes` escolhe, em kg. */
export function pesarDesmontavel(o: Peca, nomes = /./): number {
  let cm3 = 0;
  desenharDesmontavel(o, 0, p => { if (nomes.test(p.name!)) cm3 += p.size![0] * p.size![1] * p.size![2]; });
  return cm3 * PESO_DA_MADEIRA;
}

export interface VigaDaMesa { nome: string; vao: number; secao: Secao; largura: number; /** Quanto da carga ela leva. */ parte: number; /** Peso da própria mesa que ela carrega, em kg. */ proprio: number; /** O que fazer quando é ela que limita. */ conselho: string }
/** Vigas da mesa: as duas peças compridas entre os pés, uma travessa e o tampo entre duas travessas. */
export function descreverVigas(o: Peca, apoio = CARGA_DA_MESA.apoio, fundo = CARGA_DA_MESA.fundo): VigaDaMesa[] {
  const m = medirDesmontavel(o), q = m.quadro, passo = m.travessas[1] - m.travessas[0], parte = Math.min(1, passo / Math.max(1, apoio)), larg = Math.max(1, Math.min(m.W, fundo));
  return [
    { nome: 'as peças compridas do quadro', vao: 2 * m.px, secao: { b: q.b, h: q.alta, n: 2 }, largura: apoio, parte: 1, proprio: pesarDesmontavel(o, NO_ALTO), conselho: 'Use madeira mais alta no quadro ou encurte a mesa' },
    { nome: 'a travessa do meio', vao: m.qW - q.b, secao: { b: q.b, h: q.baixa, n: 1 }, largura: larg, parte, proprio: 0, conselho: 'Use madeira mais grossa no quadro ou estreite a mesa' },
    { nome: 'a tábua do tampo', vao: passo, secao: { b: larg, h: m.e, n: 1 }, largura: Math.min(apoio, passo), parte, proprio: 0, conselho: 'Use tábuas mais grossas no tampo' },
  ];
}

export interface LimiteDaMesa { kg: number; nome: string; conselho: string }
/** O que limita a carga em cima, com o recipiente de referência no meio da mesa. */
export function limitarDesmontavel(o: Peca): LimiteDaMesa {
  const vigas = descreverVigas(o).map(v => ({ kg: calcularCargaMaxima(v.vao, v.secao, v.largura, v.proprio) / v.parte, nome: v.nome, conselho: v.conselho }));
  return vigas.reduce((a, b) => b.kg < a.kg ? b : a, { kg: CARGA_DA_MESA.teto, nome: 'as juntas', conselho: 'Divida o peso em mais de uma mesa' });
}
export const calcularCargaDesmontavel = (o: Peca): number => limitarDesmontavel(o).kg;

/** Quanto a mesa sadia pode descer no teste com 1,5 vez a carga, em mm: a flecha esperada no meio, mais 25%. */
export function medirFlechaTeste(o: Peca): number {
  const [v] = descreverVigas(o);
  return Math.max(2, Math.round(calcularViga(v.vao, v.secao, [{ kg: 1.5 * calcularCargaDesmontavel(o), centro: 0, largura: v.largura }]).flecha * 1.25));
}

type Juntar = (p: Parte) => void;
const CAIBRO = '#b58b5a';

export function desenharDesmontavel(o: Peca, secaoCaibro: number, P: Juntar): void {
  const m = medirDesmontavel(o), { pe, calco } = MEDIDAS, { b, alta, baixa, caibro } = m.quadro, topo = m.alturaPe, dentro = m.qW - 2 * b, col = (CORES_DO_TAMPO[o.cor] ?? CORES_DO_TAMPO['claro'])[1];
  /** Madeira que a pessoa já tem não entra no plano de corte. */
  const criar = (name: string, len: number, sec: number[], size: number[], pos: number[], tem = false): void =>
    P(tem ? { k: 'pronta', name, size, pos, col: CAIBRO } : { k: 'caibro', name, len, wid: sec[1], ...(sec.every(x => x === secaoCaibro) ? {} : { sec }), size, pos });
  const tem = !!o.tenho && caibro, larg = m.W / m.tabuas;
  for (let i = 0; i < m.tabuas; i++) P({ k: 'pronta', name: 'Tábua do tampo', size: [m.L, m.e, larg], pos: [0, m.H - m.e / 2, -m.W / 2 + (i + 0.5) * larg], col });
  for (const s of [-1, 1]) criar('Ripa comprida', m.qL, [b, alta], [m.qL, alta, b], [0, topo - alta / 2, s * (m.qW - b) / 2], tem);
  m.travessas.forEach((x, i) => {
    const ponta = i === 0 || i === m.travessas.length - 1, alt = ponta ? alta : baixa;
    criar(ponta ? 'Ripa curta' : 'Travessa do tampo', dentro, [b, alt], [b, alt, dentro], [x, topo - alt / 2, 0], tem);
  });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    criar('Pé', topo, [pe, pe], [pe, topo, pe], [x * m.px, topo / 2, z * m.pz], !!o.tenho);
    criar('Calço', calco, caibro ? [pe, pe] : [b, baixa], [caibro ? pe : baixa, calco, caibro ? pe : b], [x * m.px, topo - alta - calco / 2, z * (m.pz + pe / 2 + (caibro ? pe : b) / 2)], tem);
  }
  desenharTravamento(m, criar);
}

/** Embaixo: duas peças curtas, uma em cada par de pés, e uma comprida unindo as duas. */
function desenharTravamento(m: MedidasDesmontavel, criar: (name: string, len: number, sec: number[], size: number[], pos: number[]) => void): void {
  const { b, h } = m.pisa ? MEDIDAS.chao : { b: 2.5, h: 7 }, x = m.px - MEDIDAS.pe / 2 - b / 2, curta = m.pisa || m.qW - 2 * m.quadro.b, comprida = 2 * x - b, y = m.trava + h / 2;
  for (const s of [-1, 1]) criar(m.pisa ? 'Ripa do chão' : 'Travessa baixa curta', curta, [b, h], [b, h, curta], [s * x, y, 0]);
  criar('Travessa baixa comprida', comprida, [b, h], [comprida, h, b], [0, y, 0]);
}

/** Lista de corte com toda a madeira da mesa, inclusive a que a pessoa já tem. `nomes` escolhe as peças. */
export function listarCortesDesmontavel(o: Peca, nomes = /^(?!Tábua)/): string[] {
  const g = new Map<string, number>(), dizer = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',');
  desenharDesmontavel(o, 0, p => {
    if (!nomes.test(p.name!)) return;
    const [b, h, c] = [...p.size!].sort((x, y) => x - y), k = `${p.name}: ${dizer(b)} × ${dizer(h)} × ${dizer(c)} cm`;
    g.set(k, (g.get(k) ?? 0) + 1);
  });
  return [...g].map(([k, n]) => `${n} × ${k}`);
}

/** Ferragens de todas as mesas desmontáveis e, para quem ainda não tem, as tábuas do tampo. */
export function listarComprasDesmontavel(objs: Peca[], formatar: (n: number) => string): ItemDeCompra[] {
  const mesas = objs.filter(verificarDesmontavel), n = mesas.length, nomes = mesas.map(o => o.name).join(', ');
  if (!n) return [];
  const tabuas = new Map<string, ItemDeCompra>();
  for (const o of mesas.filter(x => !x.tenho)) {
    const m = medirDesmontavel(o), key = `tabuamesa|${m.L}x${m.W / m.tabuas}x${m.e}`, x = tabuas.get(key);
    if (x) { x.qty += m.tabuas; x.detail += `, ${o.name}`; } else tabuas.set(key, { key, name: `Tábua de ${formatar(m.L)} × ${formatar(m.W / m.tabuas)} × ${formatar(m.e)} cm`, qty: m.tabuas, unit: 'peça', detail: `para o tampo: ${o.name}` });
  }
  const travessas = mesas.reduce((s, o) => s + medirDesmontavel(o).travessas.length, 0), colar = mesas.filter(o => !o.tenho && medirDesmontavel(o).tabuas > 1).length;
  const m6 = new Map<string, number>(), chip = new Map<string, number>();
  for (const p of mesas.flatMap(listarParafusos)) { const g = p.tipo === 'm6' ? m6 : chip; g.set(p.medida, (g.get(p.medida) ?? 0) + p.qtd); }
  return [
    ...tabuas.values(),
    ...[...chip].map(([m, qty]): ItemDeCompra => ({ key: `chipmesa|${m}`, name: `Parafuso chipboard de ${m}`, qty, unit: 'un.', detail: `para ${nomes}` })),
    { key: 'oblongamesa', name: 'Cantoneira de furo oblongo', qty: travessas * 2, unit: 'un.', detail: 'prende o tampo por baixo, com parafuso menor que a espessura dele' },
    { key: 'cantoneiramesa', name: 'Cantoneira de aço zincado de 5 cm', qty: n * 4, unit: 'un.', detail: 'para a travessa baixa comprida' },
    { key: 'reforcomesa', name: 'Cantoneira de aço reforçada de 10 cm', qty: 8 * mesas.filter(o => escolherQuadro(o).caibro).length, unit: 'un.', detail: 'duas no alto de cada pé, contra o balanço' },
    { key: 'colamesa', name: 'Cola para madeira resistente à água', qty: n, unit: 'frasco', detail: colar ? 'para as tábuas do tampo e os calços' : 'para os calços e, se ainda não colou, as tábuas do tampo' },
    ...[...m6].map(([m, qty]): ItemDeCompra => ({ key: `parafusomesa|${m}`, name: `Parafuso ${m} com porca autotravante`, qty, unit: 'un.', detail: `prendem os pés de ${nomes}` })),
    { key: 'arruelamesa', name: 'Arruela larga para M6', qty: [...m6.values()].reduce((s, q) => s + q, 0) * 2, unit: 'un.', detail: 'uma de cada lado de cada parafuso' },
    { key: 'sapatamesa', name: 'Sapata plástica para pé de 5 × 5 cm', qty: n * 4, unit: 'un.', detail: 'para a ponta do pé não puxar água do chão' },
  ];
}
