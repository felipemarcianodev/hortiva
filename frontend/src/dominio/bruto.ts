/** "Montar a partir de" (Hortiva): do material bruto da peça sai o plano de corte, o que falta comprar e as etapas de preparo e corte. */
import { brutoDe, classeDe, MATERIAIS_BRUTOS, type MaterialBruto } from './materiais-brutos';
import type { PassoDaMontagem } from './montagem';
import { parts } from './partes';
import { canteiroDoMolde, facesDoMolde, medidasDoTanque } from './tanque';
import type { Contexto, Parte, Peca } from './tipos';
import { fmt } from './util';

export interface PedacoCortado { sigla: string; nome: string; x: number; y: number; len: number; wid: number }
export interface PecaBruta { L: number; W: number; comprar: boolean; pedacos: PedacoCortado[] }
export interface GrupoDoBruto {
  material: MaterialBruto;
  /** Tábuas ou placas usadas, primeiro as que a pessoa tem. */
  placas: PecaBruta[];
  faltam: number;
}
export interface PlanoDoBruto {
  grupos: GrupoDoBruto[];
  legenda: { sigla: string; nome: string }[];
  /** Madeira da peça que nenhum material da lista atende. */
  semMaterial: string[];
  /** Itens da lista que não entraram no plano. */
  semUso: MaterialBruto[];
  /** Pedaços maiores que o material, feitos com emenda. */
  emendas: string[];
}

interface Face { nome: string; len: number; alt: number }
const ehMadeira = (p: Parte): boolean => (p.k === 'tabua' || p.k === 'caibro') && !!p.name && p.len! > 0;
const perto = (a: number, b: number): boolean => Math.abs(a - b) < 0.5;
const secaoDe = (ctx: Contexto, p: Parte): [number, number] => p.sec ? [p.sec[0], p.sec[1]] : [+ctx.cfg.cs, +ctx.cfg.cs];

/** Material da lista que serve para uma parte de madeira: tábua para tábua, barra da mesma seção para caibro. */
export function brutoDaParte(ctx: Contexto, o: Peca, p: Parte): MaterialBruto | undefined {
  if (!ehMadeira(p)) return undefined;
  const lista = brutoDe(o);
  if (p.k === 'tabua') return lista.find(b => classeDe(b) === 'chapa');
  const [a, b] = secaoDe(ctx, p);
  return lista.find(m => classeDe(m) === 'caibro' && (perto(m.W, a) && perto(m.e, b) || perto(m.W, b) && perto(m.e, a)));
}

/** A peça tem o que cortar? É o que decide se a tela oferece o "Montar a partir de". */
export const aceitaBruto = (ctx: Contexto, o: Peca): boolean => o.type === 'tanque' || parts(ctx, o).some(ehMadeira);

/** Fatias de uma face na largura do material. Fatia final muito fina divide a sobra com a anterior. */
function fatias(alt: number, W: number): number[] {
  const n = Math.ceil(alt / W - 1e-9), out = Array.from({ length: n }, (_, i) => Math.min(W, alt - i * W));
  if (n > 1 && out[n - 1] < 8) out[n - 2] = out[n - 1] = (out[n - 2] + out[n - 1]) / 2;
  return out;
}

/** Encaixa as faces no material, das maiores para as menores: antes de abrir outra tábua, aproveita a sobra ao lado de um corte mais longo. */
function encaixar(faces: Face[], m: MaterialBruto, iguais: MaterialBruto[], K: number, sigla: (nome: string) => string): { placas: PecaBruta[]; emendas: string[] } {
  const pedacos: { nome: string; len: number; wid: number }[] = [], emendas = new Set<string>();
  for (const f of faces) for (const wid of fatias(f.alt, m.W)) {
    if (f.len > m.L + 1e-9) emendas.add(f.nome);
    for (let resta = f.len; resta > 1e-6; resta -= m.L) pedacos.push({ nome: f.nome, len: Math.min(m.L, resta), wid });
  }
  pedacos.sort((a, b) => b.len - a.len || b.wid - a.wid);
  type Aberta = PecaBruta & { fim: number; colunas: { x: number; len: number; y: number }[] };
  const abrir = (b: MaterialBruto, comprar: boolean): Aberta => ({ L: b.L, W: b.W, comprar, pedacos: [], fim: 0, colunas: [] });
  const placas: Aberta[] = iguais.flatMap(b => Array.from({ length: b.n }, () => abrir(b, false)));
  const tentar = (p: typeof pedacos[number], a: Aberta): boolean => {
    let c = a.colunas.find(q => q.len >= p.len - 1e-9 && q.y + K + p.wid <= a.W + 1e-9);
    if (c) c.y += K;
    else {
      const x = a.fim ? a.fim + K : 0;
      if (x + p.len > a.L + 1e-9 || p.wid > a.W + 1e-9) return false;
      a.colunas.push(c = { x, len: p.len, y: 0 });
      a.fim = x + p.len;
    }
    a.pedacos.push({ sigla: sigla(p.nome), nome: p.nome, x: c.x, y: c.y, len: p.len, wid: p.wid });
    c.y += p.wid;
    return true;
  };
  for (const p of pedacos) if (!placas.some(a => tentar(p, a))) { const nova = abrir(m, true); tentar(p, nova); placas.push(nova); }
  return { placas: placas.filter(a => a.pedacos.length).map(({ L, W, comprar, pedacos: q }) => ({ L, W, comprar, pedacos: q })), emendas: [...emendas] };
}

/** Plano de corte da peça com o material da lista, ou null quando a lista está vazia ou não serve para ela. */
export function planoDoBruto(ctx: Contexto, o: Peca): PlanoDoBruto | null {
  const lista = brutoDe(o);
  if (!lista.length) return null;
  const pedidos = new Map<MaterialBruto, Face[]>(), semMaterial = new Set<string>();
  const pedir = (m: MaterialBruto, f: Face): void => { const l = pedidos.get(m); if (l) l.push(f); else pedidos.set(m, [f]); };
  if (o.type === 'tanque') {
    // Por fora, tábua ou chapa; por dentro, isopor se houver, porque ele quebra na hora de tirar.
    const chapa = lista.find(b => classeDe(b) === 'chapa'), iso = lista.find(b => classeDe(b) === 'isopor'), fora = chapa ?? iso, dentro = iso ?? chapa;
    if (!fora || !dentro) return null;
    const m = medidasDoTanque(o), pronto = !!canteiroDoMolde(ctx, o);
    for (const f of facesDoMolde(o, fora.e, dentro.e)) if (f.dentro || !pronto) pedir(f.dentro ? dentro : fora, { nome: f.nome, len: f.a, alt: f.h });
    if (!pronto) pedir(fora, { nome: 'Base', len: m.L + 2 * fora.e, alt: m.W + 2 * fora.e });
  } else {
    for (const p of parts(ctx, o).filter(ehMadeira)) {
      const m = brutoDaParte(ctx, o, p), [a, b] = secaoDe(ctx, p);
      if (m) pedir(m, { nome: p.name!, len: p.len!, alt: p.k === 'tabua' ? p.wid! : m.W });
      else semMaterial.add(p.k === 'tabua' ? `Tábua de ${fmt(ctx.cfg.tt)} cm` : `Madeira de ${fmt(a)} × ${fmt(b)} cm`);
    }
  }
  if (!pedidos.size) return null;
  const siglas = new Map<string, string>(), sigla = (nome: string): string => {
    if (!siglas.has(nome)) { const i = siglas.size; siglas.set(nome, String.fromCharCode(65 + i % 26) + (i >= 26 ? Math.floor(i / 26) : '')); }
    return siglas.get(nome)!;
  };
  // As letras seguem a ordem de montagem, e não a de corte.
  [...pedidos.values()].flat().forEach(f => sigla(f.nome));
  const K = (+ctx.cfg.kerf || 0) / 10, usados = new Set<MaterialBruto>(), emendas = new Set<string>();
  const grupos = [...pedidos].map(([material, faces]): GrupoDoBruto => {
    const iguais = lista.filter(b => b.t === material.t && perto(b.e * 10, material.e * 10) && (classeDe(b) !== 'caibro' || perto(b.W, material.W)));
    iguais.forEach(b => usados.add(b));
    const opcoes = [encaixar(faces, material, iguais, K, sigla)];
    if (MATERIAIS_BRUTOS[material.t].gira) opcoes.push(encaixar(faces.map(f => ({ ...f, len: f.alt, alt: f.len })), material, iguais, K, sigla));
    const custo = (x: typeof opcoes[number]): number => x.placas.filter(p => p.comprar).length * 1000 + x.placas.length + x.emendas.length * 100;
    const melhor = opcoes.reduce((a, b) => custo(b) < custo(a) ? b : a);
    melhor.emendas.forEach(e => emendas.add(e));
    return { material, placas: melhor.placas, faltam: melhor.placas.filter(p => p.comprar).length };
  });
  return { grupos, legenda: [...siglas].map(([nome, s]) => ({ sigla: s, nome })), semMaterial: [...semMaterial], semUso: lista.filter(b => !usados.has(b)), emendas: [...emendas] };
}

export const medidasDoBruto = (m: { L: number; W: number; e: number }): string => `${fmt(m.L)} × ${fmt(m.W)} × ${fmt(m.e)} cm`;

/** "5 de 55 × 30 cm (A, C)": pedaços iguais de uma tábua somados. */
export function resumoDosCortes(p: PecaBruta): string {
  const g = new Map<string, { n: number; s: Set<string> }>();
  for (const q of p.pedacos) { const k = `${fmt(q.len)} × ${fmt(q.wid)} cm`, x = g.get(k) ?? { n: 0, s: new Set<string>() }; x.n++; x.s.add(q.sigla); g.set(k, x); }
  return [...g].map(([k, x]) => `${x.n} de ${k} (${[...x.s].join(', ')})`).join('; ');
}

/** Etapas de preparo e de corte, uma vez por tipo de material. */
export function passosDoBruto(ctx: Contexto, o: Peca, plano: PlanoDoBruto): PassoDaMontagem[] {
  const tipos = [...new Set(plano.grupos.map(g => g.material.t))].map(t => MATERIAIS_BRUTOS[t]), varios = tipos.length > 1, tanque = o.type === 'tanque';
  const unicos = (l: string[]): string[] => [...new Set(l)], minuscula = (s: string): string => s[0].toLowerCase() + s.slice(1);
  const material = plano.grupos.map(g => `${MATERIAIS_BRUTOS[g.material.t].nome} de ${medidasDoBruto(g.material)}: ${g.placas.length} no total${g.faltam ? `, ${g.faltam} para comprar` : ''}`);
  const chapa = plano.grupos.find(g => classeDe(g.material) === 'chapa')?.material, isopor = plano.grupos.some(g => classeDe(g.material) === 'isopor'), madeira = plano.grupos.some(g => classeDe(g.material) !== 'isopor');
  return [
    { id: 'preparo', titulo: 'Prepare o material',
      fazer: [
        ...plano.grupos.filter(g => g.faltam).map(g => `Compre mais ${g.faltam}, igual e com a mesma grossura: ${minuscula(MATERIAIS_BRUTOS[g.material.t].nome)} de ${medidasDoBruto(g.material)}.`),
        'Confira com a trena o comprimento, a largura e a grossura. Se algo for diferente, corrija a lista antes de cortar.',
        ...tipos.flatMap(t => t.preparo.map(x => varios ? `${t.nome}: ${minuscula(x)}` : x)),
      ],
      materiais: unicos([...material, ...tipos.flatMap(t => t.materiais)]), ferramentas: unicos(['Trena', ...tipos.flatMap(t => t.ferramentas)]),
      ...(madeira ? { cuidado: 'Use óculos e máscara PFF2 para lixar: madeira de obra solta pó de cimento.' } : {}), cortes: plano },
    { id: 'cortes', titulo: 'Corte os pedaços',
      fazer: [
        ...plano.grupos.flatMap(g => g.placas.map((p, i) => `${MATERIAIS_BRUTOS[g.material.t].un} ${i + 1}${p.comprar ? ' (comprar)' : ''}: ${resumoDosCortes(p)}.`)),
        `Escreva a letra em cada pedaço. ${plano.legenda.map(l => `${l.sigla}: ${minuscula(l.nome)}`).join('; ')}.`,
        ...(plano.emendas.length ? [`O material é menor que a peça: faça com emenda, presa por um sarrafo atrás: ${plano.emendas.map(minuscula).join(', ')}.`] : []),
        ...(tanque && madeira ? ['Quando um lado leva mais de um pedaço, junte-os com as tiras que sobraram, parafusadas pelo lado que não encosta na massa.'] : []),
        ...(isopor ? ['Corte o isopor com estilete de lâmina nova, em duas ou três passadas, com uma régua de guia.'] : []),
        ...(!tanque && chapa && !perto(chapa.e * 5, +ctx.cfg.tt * 5) ? [`O desenho usa tábua de ${fmt(+ctx.cfg.tt)} cm de grossura e a sua tem ${fmt(chapa.e)} cm. Mude a grossura no Cômodo ou desconte a diferença nos encaixes.`] : []),
        ...(plano.semMaterial.length ? [`Falta na lista: ${plano.semMaterial.map(minuscula).join(' e ')}. Sem isso, ela entra na lista de compras normal.`] : []),
      ],
      materiais: material, ferramentas: unicos(['Trena', 'Esquadro', 'Lápis', ...(madeira ? ['Serra circular ou serrote'] : []), ...(isopor ? ['Estilete'] : [])]),
      ...(madeira ? { cuidado: 'Marque um corte, serre e só então meça o próximo: cada passada da serra tira uns milímetros.' } : {}), cortes: plano },
  ];
}
