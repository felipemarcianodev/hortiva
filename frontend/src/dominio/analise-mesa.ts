/** Análise de resistência da mesa de quatro pés: cada viga, o ponto mais fraco, o tombamento e as mudanças que ajudam (Hortiva). */
import { medirFundo } from './bacia';
import { peso } from './calculos';
import { box } from './geometria';
import { caberPesMeio, CARGA_DA_MESA, descreverVigas, listarTrechos, medirBase, medirDesmontavel, pesarDesmontavel, type VigaDaMesa } from './mesa-desmontavel';
import { calcularTombamento, calcularViga, compararResistencia, MADEIRA_FRACA, type CargaNaViga, type Tombamento } from './resistencia';
import type { Contexto, Peca } from './tipos';

/** O que vai em cima: `centro` no comprimento e `lado` na largura, a partir do meio da mesa; `apoio` e `fundo` são o tamanho do fundo do recipiente, em cm. */
export interface CargaNaMesa { nome: string; kg: number; centro: number; lado?: number; apoio: number; fundo: number; /** Do tampo até o centro do peso. */ altura: number; /** Aquário de vidro, que não aceita base torta. */ vidro?: boolean }
export interface VigaAnalisada { nome: string; tensao: number; folga: number; chance: number; /** Quanto desce no começo e depois de anos, em mm. */ flecha: number; flechaFinal: number; /** `flechaFinal` dividida pelo limite: acima de 1, passa dele. */ usoDaFlecha: number }
export type NivelDaMesa = 'boa' | 'justa' | 'insuficiente';
export interface AnaliseDaMesa {
  vigas: VigaAnalisada[]; /** A viga com menos folga. */ fraca: VigaAnalisada; /** Maior descida depois de anos, em mm. */ desce: number;
  tombamento: Tombamento; vazia: Tombamento; nivel: NivelDaMesa; motivos: string[];
}

/** Cargas de exemplo, para quem ainda não desenhou o que vai em cima. Pesos com água, vidro e substrato, em estimativa. */
export const CARGAS_DE_EXEMPLO: Record<string, CargaNaMesa> = {
  plantas: { nome: 'Plantas (30 kg espalhados)', kg: 30, centro: 0, apoio: 100, fundo: 45, altura: 15 },
  aquario: { nome: 'Aquário de 40 L (55 kg)', kg: 55, centro: 0, apoio: 50, fundo: 25, altura: 18, vidro: true },
  bacia: { nome: 'Bacia de 80 L (82 kg)', kg: 82, centro: 0, apoio: 50, fundo: 45, altura: 12 },
};
/** Folga mínima (a segurança da norma) e a confortável; empurrão que tomba, em kgf; e descida aceita sob vidro, em mm e em fração do vão. */
const LIMITES = { folga: MADEIRA_FRACA.seguranca, folgaBoa: 2, empurrao: 10, vidro: 2, vidroVao: 300 };

/** Aquário na peça ou em qualquer coisa empilhada nela. */
const conterVidro = (ctx: Contexto, x: Peca): boolean => x.type === 'aquario' || ctx.objs.some(y => y.apoio === x.id && y !== x && conterVidro(ctx, y));

/** O que está apoiado na mesa no desenho, com o peso e a posição de cada peça. Peça com o centro fora do tampo não conta. */
export function listarCargasMesa(ctx: Contexto, o: Peca): CargaNaMesa[] {
  const M = box(ctx, o), m = medirDesmontavel(o), deitada = +o.rot === 90 || +o.rot === 270;
  return ctx.objs.filter(x => x.apoio === o.id && x !== o).map(x => {
    const A = box(ctx, x), [fw, fd] = medirFundo(x), dx = A.cx - M.cx, dz = A.cz - M.cz, [centro, lado, apoio, fundo] = deitada ? [dz, dx, A.d * fd, A.w * fw] : [dx, dz, A.w * fw, A.d * fd];
    return { nome: x.name, kg: peso(ctx, x), centro, lado, apoio, fundo, altura: (A.y1 - A.y0) / 2, vidro: conterVidro(ctx, x) };
  }).filter(c => c.kg > 0 && Math.abs(c.centro) <= m.L / 2 && Math.abs(c.lado) <= m.W / 2);
}

const verificarVizinhas = (a: CargaNaMesa, b: CargaNaMesa): boolean => a === b || Math.abs(a.centro - b.centro) < (a.apoio + b.apoio) / 2;
/** A parte de cada peso que cai num trecho entre pés, contada a partir do meio dele. O que passa da ponta fica com o trecho da ponta. */
function recortarCargas(cargas: CargaNaMesa[], ini: number, fim: number, px: number): CargaNaViga[] {
  const de = ini <= -px ? -Infinity : ini, ate = fim >= px ? Infinity : fim, meio = (ini + fim) / 2;
  return cargas.flatMap(({ kg, centro, apoio }) => {
    if (!(apoio > 0)) return centro >= de && centro < ate ? [{ kg, centro: centro - meio, largura: 0 }] : [];
    const a = Math.max(de, centro - apoio / 2), b = Math.min(ate, centro + apoio / 2);
    return b > a ? [{ kg: kg * (b - a) / apoio, centro: (a + b) / 2 - meio, largura: b - a }] : [];
  });
}

interface Conferencia { vao: number; proprio: number; pesos: CargaNaViga[] }
/**
 * O que conferir em cada viga: as peças compridas, em cada trecho entre pés, com cada peso no seu lugar; a travessa, com os
 * recipientes lado a lado na largura; e o tampo, embaixo de um recipiente por vez.
 */
const DISTRIBUIR: Array<(o: Peca, v: VigaDaMesa, c: CargaNaMesa, todas: CargaNaMesa[]) => Conferencia[]> = [
  (o, v, _, todas) => { const m = medirDesmontavel(o); return listarTrechos(m).map(({ ini, fim }) => ({ vao: fim - ini, proprio: v.proprio * (fim - ini) / v.vao, pesos: recortarCargas(todas, ini, fim, m.px) })); },
  (o, v, c, todas) => [{ vao: v.vao, proprio: 0, pesos: todas.filter(x => verificarVizinhas(x, c)).map(x => ({ kg: x.kg * descreverVigas(o, x.apoio, x.fundo)[1].parte, centro: x.lado ?? 0, largura: Math.min(x.fundo, medirDesmontavel(o).W) })) }],
  (_, v, c) => [{ vao: v.vao, proprio: 0, pesos: [{ kg: c.kg * v.parte, centro: 0, largura: v.largura }] }],
];

/** Cada viga na sua pior situação: a maior tensão e a maior descida podem vir de trechos diferentes. */
function analisarVigas(o: Peca, cargas: CargaNaMesa[]): VigaAnalisada[] {
  return DISTRIBUIR.map((distribuir, i) => cargas.flatMap(c => {
    const v = descreverVigas(o, c.apoio, c.fundo)[i];
    return distribuir(o, v, c, cargas).map(({ vao, proprio, pesos }): VigaAnalisada => {
      const e = calcularViga(vao, v.secao, [...pesos, { kg: proprio, centro: 0, largura: vao }]), flechaFinal = e.flecha * MADEIRA_FRACA.comTempo;
      return { nome: v.nome, tensao: e.tensao, ...compararResistencia(e.tensao), flecha: e.flecha, flechaFinal, usoDaFlecha: flechaFinal * MADEIRA_FRACA.flecha / (vao * 10) };
    });
  }).reduce((a, b) => ({ ...(b.tensao > a.tensao ? b : a), flecha: Math.max(a.flecha, b.flecha), flechaFinal: Math.max(a.flechaFinal, b.flechaFinal), usoDaFlecha: Math.max(a.usoDaFlecha, b.usoDaFlecha) })));
}

/** Junta os resultados num veredito, com o motivo de cada ressalva. */
function classificar(o: Peca, cargas: CargaNaMesa[], a: Omit<AnaliseDaMesa, 'nivel' | 'motivos'>): Pick<AnaliseDaMesa, 'nivel' | 'motivos'> {
  const graves: string[] = [], ressalvas: string[] = [], kg = cargas.reduce((s, c) => s + c.kg, 0), vidro = Math.min(LIMITES.vidro, descreverVigas(o)[0].vao * 10 / LIMITES.vidroVao);
  if (a.fraca.folga < LIMITES.folga) graves.push(`${a.fraca.nome}: pode quebrar com o tempo`);
  if (kg > CARGA_DA_MESA.teto) graves.push(`peso acima de ${CARGA_DA_MESA.teto} kg, o limite das juntas`);
  if (a.vigas.some(v => v.usoDaFlecha > 1)) ressalvas.push('cede demais com os anos');
  if (cargas.some(c => c.vidro) && a.vigas[0].flechaFinal > vidro) ressalvas.push('a base entorta demais para um aquário de vidro');
  if (a.fraca.folga >= LIMITES.folga && a.fraca.folga < LIMITES.folgaBoa) ressalvas.push(`${a.fraca.nome}: pouca folga`);
  if (a.tombamento.empurrao < LIMITES.empurrao) ressalvas.push('tomba com um empurrão leve');
  return { nivel: graves.length ? 'insuficiente' : ressalvas.length ? 'justa' : 'boa', motivos: [...graves, ...ressalvas] };
}

export function analisarMesa(o: Peca, cargas: CargaNaMesa[]): AnaliseDaMesa {
  if (!cargas.length || cargas.some(c => !(c.kg > 0))) throw new RangeError('A mesa precisa de pelo menos uma carga maior que zero.');
  const m = medirDesmontavel(o), vigas = analisarVigas(o, cargas), meiaBase = medirBase(m) / 2, mesa = { kg: pesarDesmontavel(o), altura: m.H * 0.7 };
  const a = {
    vigas, fraca: vigas.reduce((x, y) => y.folga < x.folga ? y : x), desce: Math.max(...vigas.map(v => v.flechaFinal)),
    tombamento: calcularTombamento(meiaBase, m.H, [mesa, ...cargas.map(c => ({ kg: c.kg, altura: m.H + c.altura, lado: c.lado }))]), vazia: calcularTombamento(meiaBase, m.H, [mesa]),
  };
  return { ...a, ...classificar(o, cargas, a) };
}

export interface MudancaTestada {
  titulo: string; analise: AnaliseDaMesa; /** Campos da mesa que mudam; vazio quando a mudança é no lugar do peso. */ campos: Record<string, unknown>;
  /** Quantas vezes a menor folga e o empurrão que tomba ficam maiores. */ ganhoDeFolga: number; ganhoDeFirmeza: number;
}

/** Refaz a conta com uma mudança por vez. Quem só tem um recipiente também pode mudá-lo de lugar. */
function testarMudancas(o: Peca, cargas: CargaNaMesa[]): MudancaTestada[] {
  const m = medirDesmontavel(o), hoje = analisarMesa(o, cargas), [c] = cargas, baixa = m.H - 15;
  const mover = (titulo: string, lugar: Partial<CargaNaMesa>): Caso => [titulo, {}, [{ ...c, ...lugar }]];
  const casos: Caso[] = [
    ...(cargas.length === 1 ? [mover('Pôr o peso perto de uma ponta', { centro: -Math.max(0, m.px - c.apoio / 2) }), mover('Pôr o peso no meio da largura', { lado: 0 })] : []),
    ...(m.pares.length < 3 && caberPesMeio(o) ? [['Mais dois pés no meio, iguais aos outros', { pmeio: true }, cargas] as Caso] : []),
    ['Quadro de ripa de 2,5 × 10 cm, em pé', { quadro: '' }, cargas],
    ['Quadro de perna de 3, de 7,5 × 7,5 cm', { quadro: '7.5' }, cargas],
    ['Tábua 1 cm mais grossa no tampo', { et: m.e + 1 }, cargas],
    ['Ripa no chão, 15 cm mais larga que a mesa', { pisa: m.W + 15 }, cargas],
    // Abaixo da altura mínima a mesa não monta.
    ...(medirDesmontavel({ ...o, H: baixa } as Peca).H === baixa ? [['Baixar a mesa 15 cm', { H: baixa }, cargas] as Caso] : []),
  ];
  return casos.map(([titulo, campos, cs]): MudancaTestada => {
    const analise = analisarMesa({ ...o, ...campos } as Peca, cs);
    return { titulo, analise, campos, ganhoDeFolga: analise.fraca.folga / hoje.fraca.folga, ganhoDeFirmeza: analise.tombamento.empurrao / Math.max(0.1, hoje.tombamento.empurrao) };
  }).sort((a, b) => Math.max(b.ganhoDeFolga, b.ganhoDeFirmeza) - Math.max(a.ganhoDeFolga, a.ganhoDeFirmeza));
}
type Caso = [titulo: string, campos: Record<string, unknown>, cargas: CargaNaMesa[]];

/** Da melhor para a pior, as mudanças que melhoram a folga ou a firmeza em 5% ou mais sem piorar a outra em mais de 10%. */
export const compararMudancas = (o: Peca, cargas: CargaNaMesa[]): MudancaTestada[] => testarMudancas(o, cargas)
  .filter(x => Math.max(x.ganhoDeFolga, x.ganhoDeFirmeza) >= 1.05 && Math.min(x.ganhoDeFolga, x.ganhoDeFirmeza) >= 0.9);

/** O que mostrar como sugestão: até três mudanças que levam a mesa a um nível melhor ou tiram alguma ressalva. */
export function sugerirMudancas(o: Peca, cargas: CargaNaMesa[]): MudancaTestada[] {
  const ordem: NivelDaMesa[] = ['insuficiente', 'justa', 'boa'], hoje = analisarMesa(o, cargas), nota = (a: AnaliseDaMesa): number => ordem.indexOf(a.nivel) * 10 - a.motivos.length;
  return testarMudancas(o, cargas).filter(x => nota(x.analise) > nota(hoje)).sort((a, b) => nota(b.analise) - nota(a.analise)).slice(0, 3);
}
