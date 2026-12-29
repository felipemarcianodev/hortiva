/** Passos de montagem das peças que não são o tanque de cimento, montados a partir das partes que a peça já tem (Hortiva). */
import { conterTerra } from './bacia';
import { route } from './canos';
import { infoDosPes, litrosDeAreia, pesoNaAgua, litrosDoVaso, minFlow, pumpOf, vol } from './calculos';
import { especieDe, mudasDe, tocaDe } from './aquario';
import { medidasDaLajota } from './tijolos';
import { calcularMateriaisChurrasqueira, calcularPesoChurrasqueira, medirChurrasqueira, medirGrelha } from './churrasqueira';
import { RODS } from './constantes';
import { andaresDoCanteiro, flat, furInfo, medidasNaAgua, porId, temRipas } from './geometria';
import type { PassoDaMontagem } from './montagem';
import { CAIXOTE, medidasDaMesa } from './bases';
import { parts } from './partes';
import { calcularCargaDesmontavel, contarCantoneiras, descreverParafusos, listarCortesDesmontavel, verificarDesmontavel, medirDesmontavel, medirFlechaTeste } from './mesa-desmontavel';
import { temPes } from './pes';
import { medidasDaSementeira, peDaSementeira, temAguaLivre } from './sementeira';
import type { Contexto, Parte, Peca } from './tipos';
import { fmt } from './util';

type Dados = Omit<PassoDaMontagem, 'vista' | 'corte' | 'materiais' | 'ferramentas'> & { materiais?: string[]; ferramentas?: string[] };

/** Lista de corte: "4 × Pé: 5 × 5 × 87,5 cm". Partes iguais somam. */
export function cortesDasPartes(ps: Parte[], espessura: number): string[] {
  const g = new Map<string, number>();
  for (const p of ps) {
    if (!p.name || !(p.len! > 0) || !['tabua', 'caibro', 'metalon'].includes(p.k)) continue;
    const secao = p.k === 'tabua' ? `${fmt(p.wid!)} × ${fmt(espessura)}` : p.sec ? `${fmt(p.sec[0])} × ${fmt(p.sec[1])}` : `${fmt(p.wid!)} × ${fmt(p.wid!)}`;
    const k = `${p.name}: ${secao} × ${fmt(p.len!)} cm`;
    g.set(k, (g.get(k) ?? 0) + 1);
  }
  return [...g].map(([k, n]) => `${n} × ${k}`);
}

const ehBase = (p: Parte): boolean => / da base$/.test(p.name ?? '');

export function vistaDosPes(ctx: Contexto, o: Peca): { antes: Parte[]; novas: Parte[] } {
  return { antes: [], novas: parts(ctx, o).filter(ehBase) };
}

/** Junta os passos de uma peça; cada um destaca as partes que `entra` escolhe entre as que ainda não apareceram. */
class Receita {
  readonly passos: PassoDaMontagem[] = [];
  private antes: Parte[] = [];
  private readonly partes: Parte[];
  constructor(private readonly ctx: Contexto, readonly o: Peca, partes?: Parte[]) { this.partes = partes ?? parts(ctx, o); }

  acha(re: RegExp): Parte[] { return this.partes.filter(p => re.test(`${p.k}:${p.name ?? ''}`)); }
  cortes(re: RegExp): string[] { return cortesDasPartes(this.acha(re), this.ctx.cfg.tt); }

  passo(entra: RegExp | null, d: Dados): void {
    const novas = entra ? this.acha(entra).filter(p => !this.antes.includes(p)) : [];
    this.passos.push({ ...d, materiais: d.materiais ?? [], ferramentas: d.ferramentas ?? [], vista: { antes: this.antes, novas } });
    this.antes = [...this.antes, ...novas];
  }
}

/** Jardineira dividida em 3: furos, saída em pé, divisórias e recheios (Hortiva). */
function passosDaDividida(o: Peca, R: Receita, sai: Peca | undefined): void {
  const m = medidasDaSementeira(o), dentro = m.H - peDaSementeira(o), dm = sai ? +sai.dm : 25;
  R.passo(/^bandeja:/, { id: 'furos', titulo: 'Feche os furos e faça a saída', fazer: ['Feche cada furo de drenagem com tampão de borracha ou bujão com anel de vedação.', `Na ponta da saída, fure o fundo e ponha uma flange de ${dm} mm com vedação.`, `Encaixe na flange um cano em pé, com a boca ${fmt(dentro - 5)} cm acima do fundo: é ele que segura o nível da água. Embaixo, deixe o cano pingar no tanque.`, 'Encha de água e espere 24 horas em cima de papel seco. Só siga se não vazar.'],
    materiais: ['Jardineira de plástico: 1', 'Tampão de borracha ou bujão com anel: 1 por furo', `Flange de PVC de ${dm} mm: 1`], ferramentas: ['Furadeira', 'Serra-copo'], cuidado: 'Silicone gruda mal em polipropileno e polietileno, o plástico de quase toda jardineira. Não conte só com ele para fechar furo.', espera: '24 horas de teste' });
  R.passo(/^divisoria:/, { id: 'divisorias', titulo: 'Ponha as duas divisórias', fazer: ['Faça um molde de papelão no formato da jardineira e corte as duas placas bem justas.', `Primeira, a ${fmt(m.L / 3, 0)} cm da ponta da entrada: deixe 2 cm abertos embaixo e o topo 1,5 cm abaixo da borda. Se a manta entupir, a água passa por cima dela em vez de cair fora.`, `Segunda, ${fmt(m.L / 3, 0)} cm depois: encostada no fundo e com ${fmt(4)} cm livres em cima.`, 'Prenda cada placa com dois parafusos de nylon ou de inox pela lateral, acima da água, e calafete as beiradas com silicone de aquário.', 'Ponha tela plástica na passagem de baixo e em volta do cano em pé.'],
    materiais: ['Placa rígida de PVC ou plástico de 3 a 5 mm: 2', 'Silicone para aquário, acético e sem fungicida: 1 tubo', 'Parafuso de nylon ou inox com porca: 4', 'Tela plástica fina'], ferramentas: ['Estilete ou serra', 'Lixa', 'Pistola para silicone', 'Álcool isopropílico'], espera: 'A cura do silicone que estiver na embalagem, em geral de 48 a 72 horas' });
  R.passo(/^recheio:/, { id: 'recheio', titulo: 'Coloque os três recheios', fazer: ['Lave a argila e a mídia até a água sair limpa.', `Na ordem da água: manta, argila e mídia biológica, com uns ${fmt(m.camada)} cm de altura. Usar um saquinho de tela para cada uma facilita a limpeza.`, 'Ligue a bomba com o registro quase fechado e abra aos poucos, olhando o nível nas três partes.'], materiais: ['Manta acrílica (perlon)', 'Argila expandida', 'Mídia biológica de cerâmica (anéis)', 'Saquinho de tela: 3'], ferramentas: ['Balde', 'Peneira'], espera: 'Umas 4 semanas para as bactérias crescerem', cuidado: 'Lave a manta toda semana. A argila e a mídia, só com água do próprio tanque: a da torneira mata as bactérias.' });
}

/** Churrasqueira de tijolo maciço: base, piso da brasa, paredes, cura e os primeiros fogos (Hortiva). */
function descreverObraChurrasqueira(o: Peca, R: Receita): void {
  const m = medirChurrasqueira(o), q = calcularMateriaisChurrasqueira(o), p = calcularPesoChurrasqueira(o), g = medirGrelha(o);
  const PEDREIRO = ['Colher de pedreiro', 'Régua de nível', 'Prumo', 'Linha de pedreiro'], tijolos = `Tijolo maciço de 5 × 9 × 19 cm: ${q.tijolos} ao todo, já com a perda`, refrataria = `Argamassa refratária: uns ${fmt(q.refrataria, 0)} kg ao todo`;
  R.passo(null, { id: 'lugar', titulo: 'Escolha o lugar e confira o piso', fazer: ['Escolha um lugar ao ar livre, longe de madeira, isopor, plástico e telhado baixo.', `Pronta, ela pesa uns ${fmt(p.kg, 0)} kg, ou ${fmt(p.porM2, 0)} kg por m²: faça sobre contrapiso firme, apoiado no chão.`, `Risque no piso um retângulo de ${fmt(m.L)} × ${fmt(m.W)} cm e confira se as duas diagonais são iguais.`], ferramentas: ['Trena', 'Giz', 'Régua de nível'], cuidado: 'Não construa sobre laje ou varanda sem um engenheiro conferir.' });
  if (m.fbase > 1) R.passo(/:(Tijolo|Massa) da base$/, { id: 'base', titulo: `Levante a base, com ${m.fbase === 2 ? '1 fiada' : `${m.fbase - 1} fiadas`}`, fazer: ['Misture 1 parte de cimento, 2 de cal e 8 de areia, em volume, e ponha água aos poucos.', 'Molhe os tijolos antes de assentar, sem encharcar.', 'Assente a primeira fiada cheia, com 1 cm de massa entre os tijolos.', 'Atravesse os tijolos na fiada seguinte, para as juntas não ficarem uma em cima da outra.', 'Confira o nível e o prumo a cada fiada.'], materiais: [tijolos, `Cimento: ${fmt(q.cimento, 0)} kg`, `Cal hidratada: ${fmt(q.cal, 0)} kg`, `Areia média lavada: ${fmt(q.areia, 0)} L`], ferramentas: [...PEDREIRO, 'Talhadeira', 'Marreta'], cuidado: 'Use luvas: o cimento queima a pele. Use óculos para cortar tijolo.' });
  R.passo(/:(Piso do braseiro|Massa da base)$/, { id: 'piso', titulo: 'Faça o piso da brasa', fazer: ['Assente a última fiada da base com argamassa refratária, porque a massa de cimento esfarela com o calor.', 'Deixe as juntas cheias e o piso liso, para a cinza sair fácil.'], materiais: [...(m.fbase > 1 ? [] : [tijolos]), refrataria], ferramentas: PEDREIRO });
  R.passo(/:(Parede até a grelha|Massa da parede)$/, { id: 'paredes', titulo: 'Suba as paredes até a grelha', fazer: ['Continue com a argamassa refratária: fundo, dois lados e uma fiada na frente, que segura a brasa.', 'Amarre os cantos: numa fiada passa o fundo, na outra passam os lados.', `Suba junto quatro pilaretes de meio tijolo, dois de cada lado, desde o piso até a ${m.fgre}ª fiada: são o apoio da grelha.`, 'Na 2ª fiada, e depois a cada quatro, atravesse um tijolo inteiro para amarrar o pilarete na parede.'], materiais: ['Argamassa refratária'], ferramentas: PEDREIRO, cuidado: 'Não apoie a grelha em tijolo saindo da parede sem nada embaixo: ele pode soltar.' });
  if (m.fpar > m.fgre) R.passo(/:(Parede|Massa) acima da grelha$/, { id: 'alto', titulo: 'Termine as paredes', fazer: [`Suba mais ${m.fpar - m.fgre === 1 ? '1 fiada' : `${m.fpar - m.fgre} fiadas`} em volta da grelha, para cortar o vento.`, 'Limpe a massa que sobrou nos tijolos antes de secar.'], materiais: ['Argamassa refratária'], ferramentas: [...PEDREIRO, 'Esponja'] });
  R.passo(null, { id: 'cura', titulo: 'Espere e faça os primeiros fogos', fazer: ['Proteja da chuva e do sol forte enquanto a massa seca.', 'Depois da espera, faça três fogos pequenos em dias diferentes, cada um um pouco maior.'], espera: 'a cura que a embalagem da argamassa refratária manda; na dúvida, 7 dias', cuidado: 'Fogo forte antes da hora faz a água presa virar vapor e trinca a massa.' });
  R.passo(/^(brasa|grelha):/, { id: 'grelha', titulo: 'Coloque a grelha e use', fazer: [`Apoie a grelha, de até ${fmt(g.L)} × ${fmt(g.W)} cm, nos quatro pilaretes.`, 'Tijolo comum gasta com o fogo: confira o braseiro antes de usar e troque o que trincar ou soltar lasca.'], materiais: ['Grelha: 1', 'Carvão'], cuidado: 'Não apague a brasa com água: o choque de temperatura trinca o tijolo. Deixe apagar sozinha.' });
}

/** Mesa de quatro pés desmontável: tampo, quadro, pés, travessas baixas e teste de carga (Hortiva). */
function descreverMontagemDesmontavel(o: Peca, R: Receita): void {
  const m = medirDesmontavel(o), kg = calcularCargaDesmontavel(o), carga = kg >= 20 ? Math.floor(kg / 10) * 10 : Math.max(1, Math.floor(kg)), pes = 2 * m.pares.length, meio = pes > 4, envernizar = o.cor !== 'sem', caibro = m.quadro.caibro, FURAR = ['Parafusadeira', 'Broca de 3 mm para madeira', 'Broca de 6 mm para madeira', 'Esquadro', 'Trena'];
  R.passo(null, { id: 'cortar', titulo: 'Confira e corte a madeira', fazer: ['Aperte as manchas escuras com uma chave de fenda: madeira que afunda está podre e não serve.', 'Não use caibro com furinhos que soltam pó: pode ser broca.', 'Tire pregos e grampos antes de serrar.', `Corte os ${meio ? 'seis' : 'quatro'} pés com ${fmt(m.alturaPe)} cm, todos iguais, e depois as ripas.`],
    materiais: listarCortesDesmontavel(o), ferramentas: ['Serrote ou serra circular', 'Esquadro', 'Trena', 'Lápis'], cuidado: 'Use óculos e máscara PFF2 para serrar e lixar.' });
  R.passo(/:Tábua do tampo$/, { id: 'tampo', titulo: m.tabuas > 1 ? 'Junte as tábuas do tampo' : 'Prepare o tampo', fazer: [...(m.tabuas > 1 ? ['Lixe até a madeira crua as bordas que vão se encostar: a cola não segura no verniz.', 'Passe cola nas duas bordas, aperte com grampos e limpe o que escorrer.'] : []), envernizar ? 'Envernize também embaixo e nas bordas: só de um lado, a tábua empena.' : 'Lixe os dois lados. Sem verniz, seque logo qualquer respingo.'],
    materiais: [`Tábua de ${fmt(m.L)} × ${fmt(m.W / m.tabuas)} × ${fmt(m.e)} cm: ${m.tabuas}`, ...(m.tabuas > 1 ? ['Cola para madeira resistente à água'] : []), ...(envernizar ? ['Verniz marítimo'] : [])], ferramentas: ['Lixa grão 120 e 220', 'Sargento (grampo): 3', ...(envernizar ? ['Pincel'] : [])], espera: 'a secagem que as embalagens mandam' });
  R.passo(/:(Ripa comprida|Ripa curta|Travessa do tampo)$/, { id: 'quadro', titulo: 'Monte o quadro', fazer: [`${caibro ? 'Com os caibros' : 'Com as ripas em pé'}, feche um retângulo de ${fmt(m.qL)} × ${fmt(m.qW)} cm.`, ...(m.travessas.length > 2 ? [`Ponha as travessas do meio a cada ${fmt(m.travessas[1] - m.travessas[0], 0)} cm, rentes em cima.`] : []), 'Meça as duas diagonais: iguais, o quadro está no esquadro.', 'Prenda no tampo por baixo, com cantoneiras de furo comprido e sem cola, para a madeira poder dilatar.'],
    materiais: [...listarCortesDesmontavel(o, /^(Ripa comprida|Ripa curta|Travessa do tampo)$/), ...descreverParafusos(o, 'quadro'), 'Cantoneira de furo oblongo, com parafuso menor que a espessura do tampo'], ferramentas: FURAR });
  R.passo(/:(Pé|Calço)$/, { id: 'pes', titulo: 'Prenda os pés', fazer: [`Encaixe ${meio ? 'quatro pés nos cantos' : 'cada pé no canto'}, por dentro do quadro.`, ...(meio ? [`Os outros dois vão no meio, com o centro a ${fmt(m.qL / 2 + m.pares[1])} cm de uma ponta do quadro e a ${fmt(m.qL / 2 - m.pares[1])} cm da outra. Eles encostam numa travessa e são presos nela do mesmo jeito.`] : []), 'Cole e parafuse o calço no pé, encostado embaixo da peça comprida do quadro: é ele que segura o peso.', ...(caibro ? ['Fure e passe 3 parafusos por pé, sem um cruzar o outro: um pela peça comprida, a 1,9 cm do topo, um pela curta, a 3,1 cm, e um pelo calço, a 8 cm ou mais do topo dele.', 'Ponha duas cantoneiras de 10 cm no alto de cada pé, uma para cada lado do quadro: um parafuso só funciona como dobradiça e deixa balançar.'] : ['Fure e passe 3 parafusos por pé: dois pela ripa comprida, a 3,5 e 7,5 cm do topo, e um pela curta, a 5,5 cm.']), 'Numere cada pé e o canto dele, para remontar igual.'],
    materiais: [...descreverParafusos(o, 'pes'), ...descreverParafusos(o, 'calco'), ...(caibro ? [`Cantoneira de aço reforçada de 10 cm: ${2 * pes}`] : []), ...listarCortesDesmontavel(o, /^Calço$/), `Sapata plástica: ${pes}`], ferramentas: [...FURAR, 'Chave de 10 mm'] });
  R.passo(/:(Travessa baixa|Ripa do chão)/, { id: 'travas', titulo: 'Trave embaixo', fazer: [m.pisa ? `Prenda uma ripa de ${fmt(m.pisa)} cm em cada par de pés, apoiada no chão e com a mesma sobra dos dois lados: ela evita que a mesa tombe. Use um parafuso M6 e dois chipboard em cada pé.` : `Prenda uma travessa curta em cada par de pés, a ${fmt(m.trava)} cm do chão, com 2 parafusos em cada pé.`, ...(meio ? ['Nos pés das pontas, a peça curta fica do lado de dentro. Nos do meio, fica do mesmo lado da travessa de cima.', 'Una os três pares com os dois pedaços da travessa comprida, usando cantoneiras. O pedaço maior vai no vão maior. Na peça curta do meio, desencontre os parafusos dos dois lados.'] : ['Una as duas com a travessa comprida, usando cantoneiras.']), ...(meio ? ['No piso, confira se os seis pés encostam no chão. Calce o que ficar solto: pé do meio no ar não segura peso.'] : []), 'Empurre de lado: não pode balançar.'],
    materiais: [...listarCortesDesmontavel(o, /^(Travessa baixa|Ripa do chão)/), ...descreverParafusos(o, 'embaixo'), `Cantoneira de aço zincado de 5 cm: ${contarCantoneiras(m)}`], ferramentas: [...FURAR, 'Chave de 10 mm'] });
  R.passo(null, { id: 'testar', titulo: 'Teste antes de usar', fazer: ['Ponha calços de segurança embaixo do quadro, 1 a 2 cm abaixo dele.', `Carregue aos poucos até ${fmt(carga * 1.5, 0)} kg, com sacos ou galões, e deixe 48 horas.`, `Se descer mais de ${medirFlechaTeste(o)} mm, continuar descendo, estalar ou afrouxar, não use.`, `No uso, fique em até ${fmt(carga, 0)} kg, contando a água. Ponha o recipiente pesado ${meio ? 'em cima dos pés do meio' : 'perto de uma ponta'}, com o fundo inteiro apoiado.`],
    materiais: ['Bandeja para a água que escorrer'], ferramentas: ['Barbante', 'Trena'], cuidado: 'A carga é uma estimativa, sem ensaio. Não arraste a mesa cheia nem deixe ninguém se apoiar nela. A água que escorre da madeira não pode cair onde há peixe.' });
}

export function passosDaPeca(ctx: Contexto, o: Peca): PassoDaMontagem[] {
  const c = ctx.cfg, tabuaEmCaibro = `4,5 × ${Math.max(40, Math.round((c.tt * 10 + 25) / 10) * 10)} mm`, caibroEmCaibro = `5 × ${Math.round((c.cs * 10 + 30) / 10) * 10} mm`;
  const chip = (n: number, bitola: string, uso: string): string => `Parafuso chipboard cabeça chata de ${bitola}: ${Math.ceil(n)}, ${uso}`;
  const MARCENARIA = ['Parafusadeira', 'Broca de 3 mm para madeira', 'Esquadro', 'Trena'], id = porId(ctx, o.apoio), local = id ? `em cima de ${id.name}` : 'no lugar final';
  const R = new Receita(ctx, o, o.type === 'cano' ? trechosDoCano(ctx, o) : undefined);

  const preparar = (re: RegExp): void => R.passo(null, {
    id: 'cortar', titulo: 'Corte, lixe e proteja a madeira',
    fazer: ['Marque cada corte com o esquadro e confira a medida duas vezes antes de serrar.', 'Escreva o nome em cada peça com lápis.', 'Lixe as arestas e passe duas demãos de stain por fora. Deixe sem produto o lado que encosta na terra.'],
    materiais: [...R.cortes(re), 'Lixa para madeira grão 120', 'Stain impregnante para madeira'], ferramentas: ['Serra circular ou serrote', 'Esquadro', 'Trena', 'Lápis', 'Pincel'],
    espera: 'a secagem do stain que a embalagem manda', cuidado: 'Use óculos e máscara PFF2 para serrar e lixar.',
  });
  const dobradicas = (): void => {
    const n = R.acha(/^metal:Dobradiça/).length;
    if (n) R.passo(/^metal:/, { id: 'dobradicas', titulo: 'Coloque as dobradiças', fazer: ['Marque a posição com a peça fechada e as bordas alinhadas.', 'Fure o guia, parafuse um lado, confira se abre livre e só então parafuse o outro.'], materiais: [`Dobradiça de aço inox ou zincada: ${n}`, `Parafuso de 3,5 × 16 mm: ${n * 6}`], ferramentas: ['Parafusadeira', 'Broca de 2 mm para madeira'] });
  };
  const rodizios = (): void => {
    const n = R.acha(/^roda:/).length, r = RODS[o.rod];
    if (!n || !r) return;
    R.passo(/^(roda|rodap|tartbase):/, r.base
      ? { id: 'rodizios', titulo: 'Ponha em cima do carrinho', fazer: ['Trave ou calce as rodas.', 'Centralize a peça vazia no carrinho e só depois encha.'], materiais: [r.buy] }
      : { id: 'rodizios', titulo: 'Coloque os rodízios', fazer: ['Vire a peça de cabeça para baixo em cima de um pano.', 'Marque os furos com a placa do rodízio, perto dos cantos, em cima da madeira grossa.', 'Fure o guia e parafuse. Desvire com ajuda e teste as travas.'], materiais: [`${r.buy}: ${n}`, `Parafuso sextavado soberbo de 6 × 40 mm com arruela: ${n * 4}`], ferramentas: ['Parafusadeira', 'Broca de 4 mm para madeira', 'Chave de 10 mm'] });
  };
  const conferir = (texto: string[], materiais: string[] = []): void => R.passo(null, { id: 'conferir', titulo: 'Leve ao lugar e confira', fazer: [`Coloque ${local} e confira o nível nos dois sentidos.`, ...texto], materiais: ['Calços de madeira ou borracha', ...materiais], ferramentas: ['Régua de nível'] });

  switch (o.type) {
    case 'caixa': {
      const an = andaresDoCanteiro(ctx, o), madeira = /^(tabua|caibro):/;
      preparar(madeira);
      const cruz = R.acha(/:Caibro por baixo/).length * R.acha(/:Fundo/).length;
      if (R.acha(/:(Caibro por baixo|Fundo)/).length) R.passo(/:(Caibro por baixo|Fundo)/, {
        id: 'fundo', titulo: 'Monte o fundo', fazer: ['Deite os caibros no chão, em esquadro, com a mesma distância entre eles.', 'Ponha as tábuas do fundo por cima, com 3 a 5 mm de folga entre elas para a água sair.', 'Fure o guia e ponha 2 parafusos em cada encontro de tábua com caibro.'],
        materiais: [...R.cortes(/:(Caibro por baixo|Fundo)/), ...(cruz ? [chip(cruz * 2, tabuaEmCaibro, 'da tábua no caibro')] : [])], ferramentas: MARCENARIA,
      });
      const lat = R.acha(/:Lateral/).length, sar = R.acha(/:Sarrafo de canto/).length;
      R.passo(/:(Lateral|Sarrafo de canto)/, {
        id: 'laterais', titulo: 'Monte as laterais', fazer: [...(sar ? ['Junte as tábuas de cada lado com os sarrafos dos cantos, por dentro.'] : ['Encoste as laterais curtas entre as compridas.']), 'Levante as laterais em volta do fundo e confira os cantos com o esquadro.', 'Parafuse os cantos de cima para baixo e depois o fundo nas laterais, a cada 25 cm.'],
        materiais: [...R.cortes(/:(Lateral|Sarrafo de canto)/), chip(lat * 4 + sar * 4 + (o.fundo ? 2 * (o.L + o.W) / 25 : 0), tabuaEmCaibro, 'nos cantos, nos sarrafos e no fundo'), 'Cantoneira de aço zincado de 5 cm: 8, para reforçar os cantos'], ferramentas: [...MARCENARIA, 'Sargento (grampo)'],
      });
      if (an.n) {
        const est = R.acha(/:Estaca/).length;
        R.passo(/:Estaca/, { id: 'estacas', titulo: 'Levante as estacas', fazer: ['Ponha as estacas por dentro, em pé em cima dos caibros de baixo.', 'Prenda provisoriamente com um grampo, confira o prumo e aperte.'], materiais: [...R.cortes(/:Estaca/), `Parafuso francês de 8 × 100 mm com porca e arruela: ${est * 2}`], ferramentas: [...MARCENARIA, 'Broca de 8 mm para madeira', 'Régua de nível', 'Chave de 13 mm'] });
        for (let k = 1; k <= an.n; k++) {
          const re = new RegExp(`( do andar ${k}$)`), tr = R.acha(new RegExp(`^caibro:Travessa.* do andar ${k}$`)).length, tp = R.acha(new RegExp(`:Tampo do andar ${k}$`)).length;
          R.passo(re, { id: 'andar' + k, titulo: `Monte o andar ${k}`, fazer: [`Marque nas estacas a altura do andar, ${fmt(an.tampos[k - 1])} cm do chão até o tampo.`, 'Parafuse as travessas entre as estacas, em nível.', 'Deite as tábuas do tampo por cima e parafuse.', ...(an.furo ? ['Faça o furo de drenagem de 25 mm e prenda as duas pingadeiras embaixo, uma de cada lado.'] : [])],
            materiais: [...R.cortes(re), chip(tr * 4, caibroEmCaibro, 'nas travessas'), chip(tp * (an.meio ? 6 : 4), tabuaEmCaibro, 'no tampo')], ferramentas: [...MARCENARIA, 'Régua de nível', ...(an.furo ? ['Serra-copo de 25 mm'] : [])] });
        }
        if (an.trava) R.passo(/:Travamento em X/, { id: 'trava', titulo: 'Trave em X', fazer: ['Cruze as duas peças por trás das estacas.', 'Com a estrutura no prumo, parafuse as pontas e o meio do X.'], materiais: [...R.cortes(/:Travamento em X/), chip(10, caibroEmCaibro, 'nas pontas e no meio')], ferramentas: MARCENARIA });
      }
      if (R.acha(/:Tampa/).length) R.passo(/:Tampa/, { id: 'tampa', titulo: 'Monte a tampa', fazer: ['Junte as tábuas da tampa com duas ripas por baixo.', 'Confira se ela fecha sem raspar.'], materiais: R.cortes(/:Tampa/), ferramentas: MARCENARIA });
      dobradicas(); rodizios();
      conferir(['Se ainda não há saída de água, faça furos de 10 mm no fundo, a cada 20 cm.']);
      const terra = Math.max(0, (o.L - 2 * c.tt) * (o.W - 2 * c.tt) * (o.H - (o.fundo ? c.tt : 0))) / 1000;
      R.passo(/^terra:/, { id: 'plantar', titulo: 'Forre, encha e plante', fazer: ['Forre por dentro com lona, grampeie na borda e fure a lona em cima dos furos do fundo.', 'Ponha uns 5 cm de argila expandida e cubra com a manta de drenagem.', 'Complete com o substrato até uns 3 cm da borda, regue e espere assentar.'],
        materiais: ['Lona plástica grossa ou manta de PEAD', 'Manta geotêxtil (bidim)', `Argila expandida: uns ${fmt((o.L - 2 * c.tt) * (o.W - 2 * c.tt) * 5 / 1000, 0)} L`, `Substrato para horta: até ${fmt(terra, 0)} L`], ferramentas: ['Grampeador de tapeceiro', 'Broca de 10 mm para madeira', 'Pá de jardim'] });
      break;
    }
    case 'bancada': {
      preparar(/^(tabua|caibro):/);
      const tr = R.acha(/:Travessa$/).length, tp = R.acha(/:(Tampo|Prateleira)/).length;
      R.passo(/:(Pé|Travessa)$/, { id: 'quadro', titulo: 'Monte a estrutura', fazer: ['Monte primeiro os dois lados: dois pés e as travessas curtas, deitados no chão.', 'Levante os dois lados e una com as travessas compridas.', 'Meça as duas diagonais do quadro: se forem iguais, está em esquadro. Só então aperte tudo.'], materiais: [...R.cortes(/:(Pé|Travessa)$/), chip(tr * 4, caibroEmCaibro, '2 em cada ponta de travessa'), 'Cantoneira de aço zincado de 5 cm: 8, embaixo do tampo'], ferramentas: [...MARCENARIA, 'Sargento (grampo)'] });
      if (R.acha(/:Prateleira/).length) R.passo(/:Prateleira/, { id: 'prateleiras', titulo: 'Ponha as prateleiras', fazer: ['Apoie as tábuas em cima das travessas de baixo.', 'Parafuse 2 pontos em cada ponta de tábua.'], materiais: [...R.cortes(/:Prateleira/), chip(R.acha(/:Prateleira/).length * 4, tabuaEmCaibro, 'nas prateleiras')], ferramentas: MARCENARIA });
      R.passo(/:Tampo/, { id: 'tampo', titulo: 'Feche o tampo', fazer: ['Deite as tábuas do tampo, com 2 a 3 mm entre elas.', 'Comece pelas duas da borda, alinhadas com os pés, e depois encaixe as do meio.', 'Esconda a cabeça dos parafusos, para não arranhar o que ficar em cima.'], materiais: [...R.cortes(/:Tampo/), chip(R.acha(/:Tampo/).length * 6, tabuaEmCaibro, `no tampo (${tp} tábuas na bancada toda)`)], ferramentas: [...MARCENARIA, 'Escareador'] });
      dobradicas(); rodizios();
      conferir(['Balance com a mão: se mexer, reaperte e ponha uma cantoneira a mais em cada canto.', 'Ponha o peso aos poucos e veja se o tampo não cede.']);
      break;
    }
    case 'estante': {
      preparar(/^(tabua|caibro):/);
      const ap = R.acha(/:Apoio do andar/).length, tb = R.acha(/^tabua:Andar/).length;
      R.passo(/:(Pé|Apoio do andar)$/, { id: 'lados', titulo: 'Monte os dois lados', fazer: ['Deite dois pés e marque neles a altura de cada andar.', 'Parafuse os apoios entre os pés, em esquadro. Repita no outro lado, conferindo se as marcas batem.'], materiais: [...R.cortes(/:(Pé|Apoio do andar)$/), chip(ap * 4, caibroEmCaibro, '2 em cada ponta de apoio')], ferramentas: MARCENARIA });
      R.passo(/^tabua:Andar/, { id: 'andares', titulo: 'Una os lados com os andares', fazer: ['Com os lados em pé, parafuse primeiro o andar de baixo e o de cima.', 'Confira o prumo e as diagonais e ponha os andares do meio.'], materiais: [...R.cortes(/^tabua:Andar/), chip(tb * 4, tabuaEmCaibro, '2 em cada ponta de tábua')], ferramentas: [...MARCENARIA, 'Régua de nível'] });
      dobradicas(); rodizios();
      conferir(['Prenda na parede pelo andar de cima, para não tombar.'], ['Cantoneira de aço: 2', 'Bucha de nylon de 8 mm com parafuso: 4']);
      break;
    }
    case 'mesa': {
      if (verificarDesmontavel(o)) { descreverMontagemDesmontavel(o, R); break; }
      const m = medidasDaMesa(ctx, o), cav = m.xs.length;
      preparar(/^(tabua|caibro):/);
      R.passo(/:(Pé do cavalete|Montante|Travessa de cima|Travessa baixa)$/, { id: 'cavaletes', titulo: `Monte os ${cav} cavaletes`, fazer: [
        m.juntos ? `Deite os dois montantes lado a lado, com ${fmt(c.cs)} cm entre eles: é o vão onde a travessa comprida vai entrar.` : 'Deite os dois montantes nas pontas do pé, no esquadro.',
        'Parafuse o pé embaixo e a travessa em cima, os dois centralizados. Passe cola de madeira em cada encontro.', ...(m.juntos ? [] : ['Parafuse a travessa baixa entre os montantes.']), 'Confira se os cavaletes ficaram iguais, um em cima do outro.'],
        materiais: [...R.cortes(/:(Pé do cavalete|Montante|Travessa de cima|Travessa baixa)$/), `Parafuso sextavado soberbo de 8 × 120 mm com arruela: ${cav * 8}`, 'Cola para madeira à prova d\'água'], ferramentas: [...MARCENARIA, 'Broca de 5 mm para madeira', 'Chave de 13 mm', 'Sargento (grampo)'] });
      R.passo(/:(Travessa comprida|Mão-francesa)$/, { id: 'travessa', titulo: 'Una os cavaletes', fazer: [`Ponha os cavaletes em pé, com o meio de cada um a ${fmt(m.recuo, 0)} cm da ponta do tampo.`, m.juntos ? 'Passe a travessa comprida pelo vão entre os montantes e parafuse dos dois lados.' : 'Apoie a travessa comprida em cima das travessas baixas e parafuse.', ...(o.maos ? ['Corte as pontas das mãos-francesas em 45° e prenda no cavalete e, depois, no tampo.'] : []), 'Meça as diagonais para a mesa não ficar torta.'],
        materiais: [...R.cortes(/:(Travessa comprida|Mão-francesa)$/), `Parafuso francês de 8 × ${m.juntos ? fmt((2 * m.a + c.cs) * 10 + 20, 0) : fmt(2 * c.cs * 10 + 20, 0)} mm com porca e arruela: ${cav * (m.juntos ? 1 : 2)}`, ...(o.maos ? [chip(R.acha(/:Mão-francesa/).length * 4, caibroEmCaibro, 'nas mãos-francesas')] : [])], ferramentas: [...MARCENARIA, 'Broca de 8 mm para madeira', 'Chave de 13 mm', 'Régua de nível'] });
      R.passo(/^tabua:Tampo/, { id: 'tampo', titulo: 'Feche o tampo', fazer: ['Comece pelas tábuas das bordas e acerte as pontas numa linha só.', 'Deixe 2 a 3 mm entre as tábuas e ponha 2 parafusos em cada encontro com o cavalete.', 'Esconda a cabeça dos parafusos.'], materiais: [...R.cortes(/^tabua:Tampo/), chip(R.acha(/^tabua:Tampo/).length * cav * 2, tabuaEmCaibro, 'no tampo')], ferramentas: [...MARCENARIA, 'Escareador'] });
      rodizios();
      R.passo(null, { id: 'acabamento', titulo: 'Dê o acabamento e teste', fazer: ['Lixe o tampo no sentido da madeira e tire o pó.', 'Passe três demãos de verniz, lixando de leve entre elas.', `Coloque ${local}, confira o nível e empurre de lado: não pode balançar.`, 'Ponha o peso aos poucos, no meio da largura.'], materiais: ['Lixa grão 120 e 220', 'Verniz marítimo'], ferramentas: ['Pincel ou rolo de espuma', 'Régua de nível'], espera: 'a secagem que a embalagem manda entre as demãos' });
      break;
    }
    case 'lajota': {
      const m = medidasDaLajota(o);
      R.passo(null, { id: 'lugar', titulo: 'Prepare o piso', fazer: ['Varra o lugar e confira o nível do piso nos dois sentidos.', 'Se o piso tiver caimento, espalhe uma camada fina de areia peneirada e nivele com a régua.', 'Separe lajotas inteiras, sem trinca e da mesma altura.'], materiais: ['Areia peneirada, só se o piso não for plano'], ferramentas: ['Vassoura', 'Régua de nível'] });
      for (let j = 1; j <= m.andares; j++) R.passo(new RegExp(`^tijolo:Lajota do andar ${j}$`), {
        id: 'andar' + j, titulo: `Assente o ${j}º andar`,
        fazer: [`Deite ${m.nx} × ${m.nz} lajotas, encostadas umas nas outras.`, j % 2 ? 'Confira se nenhuma balança e calce as que ficarem baixas.' : 'Desencontre as juntas em meia lajota do andar de baixo, cortando as das pontas.', 'Confira o nível antes de seguir.'],
        materiais: [`${m.t.compra}: ${m.nx * m.nz}`], ferramentas: ['Régua de nível', 'Martelo de borracha', ...(j % 2 ? [] : ['Talhadeira'])],
      });
      R.passo(null, { id: 'forrar', titulo: 'Forre antes de pôr o peso', fazer: ['Estenda isopor de 2 cm ou manta de EVA em cima, para o fundo apoiar por igual.', 'Desça a peça vazia, com duas pessoas, e só então encha.', 'Balance de leve: se mexer, tire e nivele de novo.'], materiais: ['Isopor de 2 cm ou manta de EVA'], ferramentas: ['Estilete'], cuidado: 'Lajota solta não prende nada: se passa criança ou bicho por perto, assente com argamassa.' });
      break;
    }
    case 'churrasqueira': descreverObraChurrasqueira(o, R); break;
    case 'palete': case 'caixote': {
      const pal = o.type === 'palete', vizinhos = ctx.objs.filter(x => x !== o && (x.type === 'palete' || x.type === 'caixote')).length;
      R.passo(null, { id: 'conferir', titulo: pal ? 'Escolha e confira o palete' : 'Escolha e confira o caixote', fazer: [...(pal ? ['Procure o carimbo na lateral: HT é tratado com calor e pode usar. MB é brometo de metila, veneno: não use.'] : ['Prefira caixote novo ou de fruta, sem mancha de produto químico.']), 'Descarte ripa rachada, mofo e cupim.', 'Bata os pregos soltos e troque por parafuso os que não firmarem.'], materiais: [`${pal ? 'Palete' : 'Caixote'} de ${fmt(+o.L)} × ${fmt(+o.W)} × ${fmt(+o.H)} cm: 1`, 'Parafuso chipboard de 3,5 × 30 mm'], ferramentas: ['Martelo', 'Parafusadeira'] });
      R.passo(/^pronta:/, { id: 'lixar', titulo: 'Lixe e proteja', fazer: ['Lixe tudo, com atenção às bordas onde a mão passa.', 'Tire o pó e passe duas demãos de stain ou tinta à base de água.', 'Capriche no fundo, que pega umidade do piso.'], materiais: ['Lixa grão 80 e 120', o.type === 'caixote' && o.cor && o.cor !== 'natural' ? 'Tinta esmalte à base de água' : 'Stain impregnante para madeira'], ferramentas: ['Lixadeira ou taco de lixa', 'Pincel'], espera: 'a secagem que a embalagem manda', cuidado: 'Use óculos e máscara PFF2 para lixar.' });
      if (o.ref) R.passo(/^(caibro|tabua):/, { id: 'reforco', titulo: 'Reforce', fazer: ['Ponha um caibro em pé em cada canto de dentro, encostado no fundo e no topo.', 'Parafuse de fora para dentro, 2 por lado.', 'Parafuse o tampo em cima, preso nos quatro caibros.'], materiais: [...R.cortes(/^(caibro|tabua):/), chip(16, `4,5 × ${Math.round(CAIXOTE.ripa * 10 + 28)} mm`, 'nos cantos'), chip(8, tabuaEmCaibro, 'no tampo')], ferramentas: MARCENARIA });
      rodizios();
      R.passo(null, { id: 'juntar', titulo: 'Coloque e prenda nos outros', fazer: [`Coloque ${local}${pal ? '' : `, com a abertura ${o.boca === 'cima' ? 'para cima' : o.boca === 'baixo' ? 'para baixo' : 'para fora'}`}.`, 'Confira o nível e calce antes de empilhar.', ...(vizinhos ? ['Encoste nos vizinhos, prenda com grampos e ponha 2 parafusos de união em cada lado que encosta.', 'Prenda também o de cima no de baixo.'] : []), 'Se a pilha passar de 90 cm, prenda na parede.'], materiais: [...(vizinhos ? ['Parafuso de união com porca (M6 × 40 mm): 4 por vizinho'] : []), 'Calços de madeira ou borracha'], ferramentas: ['Régua de nível', ...(vizinhos ? ['Broca de 6 mm para madeira', 'Chave de 10 mm', 'Sargento (grampo)'] : [])] });
      break;
    }
    case 'tampo':
      R.passo(null, { id: 'lixar', titulo: 'Corte e lixe a tábua', fazer: ['Corte na medida e arredonde os cantos.', 'Lixe no sentido da madeira, com grão 80, 120 e 220.', 'Tire o pó com pano quase seco.'], materiais: [`Painel de madeira maciça ou tábua colada de ${fmt(+o.L)} × ${fmt(+o.W)} × ${fmt(+o.H)} cm`, 'Lixa grão 80, 120 e 220'], ferramentas: ['Serra circular', 'Lixadeira ou taco de lixa', 'Trena'], cuidado: 'Use óculos e máscara PFF2.' });
      if (o.cor !== 'sem') R.passo(/^pronta:/, { id: 'verniz', titulo: 'Envernize os dois lados', fazer: ['Passe a primeira demão diluída, como manda a embalagem.', 'Dê mais duas demãos, com lixa 220 de leve entre elas.', 'Envernize também embaixo e nas bordas: só de um lado, a tábua empena.'], materiais: [`Verniz marítimo: uns ${fmt(Math.max(0.1, 2 * o.L * o.W / 1e4 * 3 / 10), 1)} L`], ferramentas: ['Rolo de espuma', 'Pincel'], espera: 'a secagem que a embalagem manda; uns 7 dias antes de pôr peso com água' });
      R.passo(o.cor === 'sem' ? /^pronta:/ : null, { id: 'fixar', titulo: 'Apoie e prenda', fazer: [`Coloque ${local}, com a mesma sobra dos dois lados.`, 'Prenda por baixo, com furo mais largo que o parafuso, para a madeira poder dilatar.', 'Confira o nível antes de pôr peso.'], materiais: ['Cantoneira de aço zincado de 5 cm: 6', `Parafuso de 4 × ${Math.max(16, Math.round(+o.H * 10 * 0.7))} mm: 12`], ferramentas: ['Parafusadeira', 'Broca de 3 mm para madeira', 'Régua de nível'] });
      break;
    case 'arco': {
      const h = porId(ctx, o.host)?.name ?? 'o canteiro', ferro = R.acha(/^ferro:/);
      if (ferro.length) R.passo(/^ferro:/, { id: 'arco', titulo: 'Dobre e prenda o arco', fazer: ['Dobre o vergalhão em volta de um gabarito redondo, aos poucos.', `Prenda as pontas por dentro de ${h}, na mesma altura dos dois lados.`], materiais: [`Vergalhão ou tubo: ${fmt(ferro.reduce((s, p) => s + p.len!, 0) / 100, 1)} m`, 'Abraçadeira tipo U de aço zincado: 4', 'Parafuso de 4 × 25 mm: 8'], ferramentas: ['Arco de serra', 'Parafusadeira', 'Luvas de raspa'] });
      else { preparar(/^caibro:/); R.passo(/^caibro:/, { id: 'arco', titulo: 'Monte e prenda o arco', fazer: ['Parafuse a travessa em cima dos dois postes, no chão, em esquadro.', `Levante e prenda os postes por dentro de ${h}, no prumo.`], materiais: [chip(4, caibroEmCaibro, 'na travessa'), 'Parafuso francês de 8 × 100 mm com porca e arruela: 4'], ferramentas: [...MARCENARIA, 'Broca de 8 mm para madeira', 'Régua de nível', 'Chave de 13 mm'] }); }
      const fio = R.acha(/^fio:/);
      if (fio.length) R.passo(/^fio:/, { id: 'fios', titulo: 'Amarre os fios', fazer: ['Amarre um fio a cada 20 cm, do arco até a borda.', 'Deixe esticado, sem puxar o arco.'], materiais: [`Barbante ou arame encapado: ${fmt(fio.reduce((s, p) => s + p.len!, 0) / 100, 1)} m`], ferramentas: ['Tesoura'] });
      break;
    }
    case 'jardim': {
      const n = Math.max(1, Math.round(o.n)), pots = R.acha(/^cachep:/).length;
      if (o.tipo === 'pet') {
        R.passo(/^caibro:/, { id: 'haste', titulo: 'Prepare a haste', fazer: ['Lixe e pinte a haste.', 'Fixe em pé numa base firme ou na parede.'], materiais: [...R.cortes(/^caibro:/), 'Cantoneira de aço com parafusos: 2'], ferramentas: MARCENARIA });
        R.passo(/^pet:/, { id: 'garrafas', titulo: 'Encaixe as garrafas', fazer: ['Corte o fundo das garrafas e faça furos de 5 mm na tampa.', 'Encaixe uma na outra, com o gargalo para baixo, e prenda na haste.', 'Abra uma janela na lateral de cada uma, encha de substrato e plante.'], materiais: [`Garrafa PET de 2 L: ${R.acha(/^pet:/).length}`, 'Abraçadeira de nylon: 2 por garrafa', 'Substrato para horta'], ferramentas: ['Estilete', 'Broca de 5 mm'] });
      } else if (o.tipo === 'pvc') {
        R.passo(/^ripa:/, { id: 'suportes', titulo: 'Prenda os suportes na parede', fazer: ['Marque a altura de cada fileira, com a régua de nível.', 'Fure a parede, ponha as buchas e parafuse os suportes.'], materiais: ['Ripas verticais: 2', 'Bucha de nylon de 8 mm com parafuso: 6'], ferramentas: ['Furadeira de impacto', 'Broca de 8 mm para concreto', 'Régua de nível'] });
        R.passo(/^pvcj:/, { id: 'canos', titulo: 'Fure e pendure os canos', fazer: ['Marque uma linha reta no cano e abra um furo a cada 15 cm.', 'Feche as pontas com cap e deixe um furo de 10 mm para a água sair.', 'Prenda os canos com duas abraçadeiras cada.'], materiais: [`Cano de PVC de 100 mm: ${n} de ${fmt(+o.L)} cm`, `Cap de 100 mm: ${n * 2}`, `Abraçadeira de 100 mm: ${n * 2}`], ferramentas: ['Serra-copo de 60 mm', 'Arco de serra', 'Lixa grão 120'] });
      } else {
        R.passo(/^ripa:/, { id: 'painel', titulo: 'Monte e prenda o painel', fazer: ['Parafuse as ripas verticais em cima das horizontais, com o mesmo espaço entre elas.', 'Passe stain e espere secar.', 'Prenda na parede em pelo menos 4 pontos.'], materiais: [`Ripas: ${R.acha(/^ripa:/).length}`, 'Parafuso de 3,5 × 30 mm: 2 por encontro', 'Bucha de nylon de 8 mm com parafuso: 4', 'Stain impregnante para madeira'], ferramentas: ['Furadeira de impacto', 'Broca de 8 mm para concreto', 'Parafusadeira', 'Régua de nível'] });
        if (pots) R.passo(/^cachep:/, { id: 'cachepos', titulo: 'Pendure os cachepôs', fazer: ['Comece pela fileira de baixo.', 'Deixe cada um firme antes de pôr terra.'], materiais: [`Cachepô com gancho: ${pots}`], ferramentas: ['Trena'] });
      }
      if (o.tipo === 'ripasc' || o.tipo === 'pvc') R.passo(/^(terra|planta):/, { id: 'plantar', titulo: 'Plante', fazer: ['Ponha argila expandida no fundo e complete com substrato.', 'Regue de cima para baixo e veja por onde a água sai.'], materiais: ['Argila expandida', 'Substrato para horta', 'Mudas'], ferramentas: ['Pá de jardim'] });
      break;
    }
    case 'aquario': {
      if (temPes(o)) {
        const i = infoDosPes(ctx, o)!;
        R.passo(/ da base$/, { id: 'base', titulo: 'Monte a base com pés', fazer: [`${i.perfil.material === 'ferro' ? 'Solde' : 'Parafuse'} as vigas, as travessas e os pés, em esquadro.`, 'Confira o nível nos dois sentidos e corrija nos calços.'], materiais: [...R.cortes(/ da base$/), i.perfil.material === 'ferro' ? 'Primer anticorrosivo (zarcão) e esmalte sintético' : 'Parafuso sextavado soberbo de 8 × 120 mm com arruela: 2 por encontro'], ferramentas: ['Trena', 'Esquadro', 'Régua de nível', i.perfil.material === 'ferro' ? 'Máquina de solda e esmerilhadeira' : 'Parafusadeira'], cuidado: 'Os cálculos da base são estimativas. Teste com peso antes de encher.' });
      }
      rodizios();
      R.passo(/^(vidro):/, { id: 'apoiar', titulo: 'Apoie o aquário vazio', fazer: [`Coloque ${local}, longe do sol direto.`, 'Ponha a manta por baixo do vidro todo. Nenhum pedaço do fundo pode ficar no ar.', 'Confira o nível: desnível força o vidro.'], materiais: ['Manta de EVA ou isopor de 1 cm, do tamanho do fundo'], ferramentas: ['Régua de nível'], cuidado: 'Nunca carregue o aquário com água.' });
      R.passo(/^agua:/, { id: 'encher', titulo: 'Encha e teste', fazer: [`Encha até a metade, espere 1 hora e complete (uns ${fmt(vol(o), 0)} L).`, 'Olhe as colagens de silicone por 24 horas.', `Ligue o filtro ou a bomba, de pelo menos ${fmt(minFlow(o), 0)} L/h.`, 'Só ponha peixes quando amônia e nitrito derem zero.'], materiais: ['Condicionador que tira o cloro', 'Teste de pH, amônia e nitrito'], ferramentas: ['Balde limpo, sem sabão'], espera: 'umas 4 semanas para o filtro maturar' });
      break;
    }
    case 'bacia': {
      const terra = conterTerra(o);
      R.passo(/^bacia:/, { id: 'apoiar', titulo: 'Lave e apoie a bacia vazia', fazer: ['Lave a bacia nova só com água e escova, sem sabão.', `Coloque ${local}, com o fundo inteiro apoiado.`, 'Confira o nível nos dois sentidos.'], materiais: ['Bacia de plástico: 1'], ferramentas: ['Escova', 'Régua de nível'], cuidado: 'Não use bacia que já guardou produto químico e nunca carregue a bacia cheia.' });
      if (terra) R.passo(/^terra:/, { id: 'plantar', titulo: 'Fure e plante', fazer: ['Faça uns 8 furos de 10 mm no fundo, para a água da rega sair.', 'Ponha uma camada de argila expandida e uma tela por cima.', 'Complete com terra adubada e plante as mudas.'], materiais: ['Argila expandida', 'Tela plástica', 'Terra adubada', 'Mudas'], ferramentas: ['Furadeira', 'Broca de 10 mm', 'Pá de jardim'], cuidado: 'Bacia furada não volta a guardar água.' });
      else R.passo(/^agua:/, { id: 'encher', titulo: 'Encha e teste', fazer: [`Encha aos poucos, até ${fmt(+o.folga || 0)} cm da borda (uns ${fmt(vol(o), 0)} L).`, 'Deixe 24 horas cheia. Veja se a parede não abre e se não há vazamento.', 'Tire o cloro da água e só então coloque as plantas.', ...(o.conteudo === 'plantas' ? [] : ['Ligue o filtro e só ponha peixes quando amônia e nitrito derem zero.'])], materiais: ['Condicionador que tira o cloro', ...(o.conteudo === 'plantas' ? [] : ['Teste de pH, amônia e nitrito'])], ferramentas: ['Balde limpo, sem sabão'], espera: '24 horas' });
      break;
    }
    case 'caixad': case 'tambor': {
      const f = o.type === 'tambor' ? o.func : '', de = ctx.objs.filter(x => x.type === 'cano' && x.de === o.id), para = ctx.objs.filter(x => x.type === 'cano' && x.para === o.id);
      rodizios();
      R.passo(/^(tambor|caixad):/, { id: 'posicionar', titulo: 'Lave e posicione', fazer: ['Use recipiente de origem alimentar. Nunca um que guardou produto químico.', 'Lave com água e escova, sem sabão, e enxágue bem.', `Coloque ${local}, em nível: cheio, ele leva uns ${fmt(vol(o), 0)} L, ou ${fmt(vol(o), 0)} kg só de água.`], materiais: [`${o.type === 'tambor' ? 'Tambor (bombona) de polietileno' : "Caixa d'água de polietileno"} de ${fmt(vol(o), 0)} L`], ferramentas: ['Escova', 'Régua de nível'] });
      if (de.length + para.length) R.passo(null, { id: 'furar', titulo: 'Fure e coloque as flanges', fazer: [...de.map(x => `Saída de "${x.name}": ${x.saida === 'topo' ? 'fure perto da borda, uns 10 cm abaixo dela, para o nível se manter' : 'fure perto do fundo'}.`), ...para.map(x => `Chegada de "${x.name}": ${f === 'decant' ? 'leve o cano até o meio do tambor, para a sujeira descer' : 'por cima, com o cano solto da parede'}.`), 'Tire a rebarba, ponha a vedação por dentro e aperte a flange à mão mais meia volta.'],
        materiais: [...de.map(x => `Flange (adaptador com anel de vedação) de ${x.dm} mm: 1`), 'Fita veda-rosca'], ferramentas: ['Furadeira', ...new Set(de.map(x => `Serra-copo do diâmetro da flange de ${x.dm} mm`)), 'Lixa fina'], cuidado: 'Confira o diâmetro do furo na embalagem da flange antes de cortar.' });
      if (f === 'filtro') R.passo(null, { id: 'midia', titulo: 'Coloque a mídia do filtro', fazer: ['Ponha uma tela ou grade no fundo, para a sujeira não entupir a saída.', 'Encha com a mídia lavada e complete com água.', 'Mantenha a água sempre passando: é ali que vivem as bactérias.'], materiais: ['Mídia biológica: argila expandida, brita ou bioballs', 'Tela plástica'], ferramentas: ['Balde'] });
      if (f === 'decant') R.passo(null, { id: 'decantador', titulo: 'Prepare a limpeza do decantador', fazer: ['Ponha um registro de descarga no fundo.', 'Abra por alguns segundos toda semana para sair a sujeira.'], materiais: ['Registro esfera de PVC com flange: 1'], ferramentas: ['Chave ajustável'] });
      R.passo(null, { id: 'testar', titulo: 'Encha e teste', fazer: ['Encha aos poucos e procure vazamento em volta de cada flange.', 'Deixe 24 horas cheio antes de ligar o resto.'], materiais: ['Água'], ferramentas: ['Pano seco'], espera: '24 horas' });
      break;
    }
    case 'sementeira': {
      const jard = o.forma === 'jardineira', sai = ctx.objs.filter(x => x.type === 'cano' && x.de === o.id && x.para);
      if (temRipas(o)) R.passo(/Ripa de apoio/, { id: 'ripas', titulo: 'Apoie as duas ripas', fazer: ['Corte as ripas do tamanho do tanque e passe stain.', 'Ponha uma tira de EVA embaixo de cada ponta, para não riscar nem escorregar.', 'Deite as duas na borda do tanque, na parte de trás, sem parafusar no cimento nem no vidro.'], materiais: [...R.cortes(/Ripa de apoio/), 'Tira de EVA: 4 pedaços'], ferramentas: ['Serra', 'Lixa', 'Trena'], cuidado: 'Não encaixe a jardineira direto na boca do tanque: ela afina para baixo e forçaria as paredes como uma cunha.' });
      if (o.recheio === 'partes') { passosDaDividida(o, R, sai[0]); break; }
      R.passo(/^bandeja:/, { id: 'bandeja', titulo: jard ? 'Prepare a jardineira' : 'Prepare a bandeja', fazer: [`Lave a ${jard ? 'jardineira' : 'bandeja'}.`, sai.length ? `${jard ? 'Feche os furos de drenagem com tampão de borracha. Depois fure' : 'Fure'} o fundo e ponha ${sai.length === 1 ? 'uma flange' : `${sai.length} flanges`} de ${sai[0].dm} mm, com vedação.` : jard ? 'Abra os furos de drenagem que já vêm nela e faça outros de 5 a 6 mm, espalhados, para a água pingar por igual.' : 'Fure o fundo todo com furos de 5 a 6 mm, para a água pingar por igual.', ...(jard ? ['Forre o fundo com tela plástica, para o recheio não sair pelos furos.', 'Faça um ladrão: um furo de 20 mm a 2 cm da borda, com um cano que desce até o tanque. Se o recheio entupir, a água sai por ali.'] : []), `Coloque ${local}, em nível.`], materiais: [jard ? 'Jardineira de plástico' : 'Bandeja plástica atóxica', 'Flange ou bucha de borracha para o cano', ...(jard ? ['Tela plástica fina', ...(sai.length ? ['Tampão de borracha para os furos'] : [])] : [])], ferramentas: ['Furadeira', 'Serra-copo', 'Régua de nível'] });
      R.passo(/^(recheio|agua):/, { id: 'recheio', titulo: 'Coloque o recheio', fazer: ['Lave o recheio até a água sair limpa.', `Espalhe por igual, com ${fmt(+o.camada || 0)} cm de altura, e deixe 3 cm livres até a borda.`, 'Ligue a água devagar e veja se ela não transborda.'], materiais: [o.recheio === 'argila' ? 'Argila expandida' : o.recheio === 'midia' ? 'Mídia biológica de cerâmica (anéis)' : o.recheio === 'pedras' ? 'Pedra ou brita lavada, que não solte pó' : o.recheio === 'la' ? 'Lã acrílica (perlon) para filtro' : 'Só água, sem recheio'], ferramentas: ['Balde', 'Peneira'], ...(temAguaLivre(o) ? {} : { cuidado: o.recheio === 'la' ? 'Lave a manta toda semana: é ela que segura a sujeira.' : 'Lave só com água do próprio tanque: a da torneira mata as bactérias.' }) });
      break;
    }
    case 'cano': passosDoCano(ctx, o, R); break;
    case 'areia':
      R.passo(/^areia:/, { id: 'areia', titulo: 'Lave e espalhe a areia', fazer: ['Lave a areia num balde, mexendo, até a água sair limpa.', `Com o recipiente ainda sem peixes, espalhe uns ${fmt(+o.alt || 2)} cm por igual.`, 'Ponha um prato em cima da areia e despeje a água nele, devagar, para não levantar o fundo.'], materiais: [`Areia fina lavada: uns ${fmt(litrosDeAreia(ctx, o), 1)} L (${fmt(pesoNaAgua(ctx, o), 0)} kg)`], ferramentas: ['Balde', 'Prato'], cuidado: 'Não use areia de praia nem de obra sem lavar. Para testar, pingue vinagre num pouco dela: se borbulhar, ela altera o pH.' });
      break;
    case 'tronco':
      R.passo(/^tronco:/, { id: 'tronco', titulo: 'Prepare o tronco', fazer: ['Escove o tronco sem sabão e ferva por uma hora, ou deixe de molho por uma ou duas semanas.', 'Troque a água do molho até ela parar de sair escura.', 'Quando ele afundar sozinho, apoie na areia. Se ainda boiar, prenda numa pedra.'], materiais: ['Tronco vendido para aquário ou galho seco sem resina'], ferramentas: ['Escova', 'Balde'], espera: 'Uma a duas semanas de molho' });
      break;
    case 'toca':
      R.passo(/^toca:/, { id: 'toca', titulo: 'Monte a toca', fazer: [o.tipo === 'pedras' ? 'Apoie as pedras maiores direto no fundo, antes da areia, e confira se nenhuma balança.' : 'Lave bem, sem sabão, e lixe as bordas que cortam.', 'Deixe a entrada larga o bastante para o peixe entrar e virar.', 'Vire a entrada para o lado mais calmo da água.'], materiais: [tocaDe(o).compra], ferramentas: ['Escova', 'Lixa'], cuidado: o.tipo === 'pedras' ? 'Pedra que borbulha com vinagre altera o pH: não use.' : 'Não use peça pintada, envernizada ou que já levou produto químico.' });
      break;
    case 'plantagua': {
      const e = especieDe(o), lemna = o.especie === 'lemna', preso = ['musgo', 'anubia', 'samambaia'].includes(o.especie);
      R.passo(/^(plantagua|lemna):/, { id: 'plantar', titulo: lemna ? 'Solte a lemna' : 'Plante', fazer: ['Lave as mudas em água limpa e tire folhas podres e caramujos.', lemna ? 'Solte um punhado na superfície e desligue a queda de água forte por perto.' : preso ? 'Amarre a muda num tronco ou pedra com linha de algodão, sem enterrar o rizoma.' : 'Enterre só a raiz ou a ponta na areia.', 'Espere uma semana de adaptação antes de colocar os peixes.'], materiais: [lemna ? 'Lemna: 1 porção' : `${e.compra}: ${mudasDe(o)}`, ...(preso ? ['Linha de algodão'] : [])], ferramentas: ['Tesoura', 'Balde'] });
      break;
    }
    case 'esponja':
      R.passo(/^esponja:/, { id: 'esponja', titulo: 'Instale o filtro de esponja', fazer: ['Lave a esponja só com água.', 'Encaixe a mangueira de ar, com a válvula de retenção no caminho, e ponha o filtro no fundo.', 'Deixe o compressor acima do nível da água, ligue e confira as bolhas.', 'Espere de três a quatro semanas para as bactérias crescerem antes de colocar todos os peixes.'], materiais: ['Filtro de esponja: 1', 'Compressor de ar: 1', 'Mangueira de ar de 4 mm: uns 2 m', 'Válvula de retenção: 1'], ferramentas: ['Tesoura'], espera: 'Três a quatro semanas', cuidado: 'Lave a esponja sempre na água tirada do próprio aquário: a água da torneira mata as bactérias.' });
      break;
    case 'sifao':
      R.passo(/^sifao:/, { id: 'encher', titulo: 'Comece o sifão', fazer: ['Desligue da tomada o aquecedor e o compressor.', 'Ponha o balde no chão, mais baixo que o aquário.', 'Mergulhe o tubo e a mangueira até sair todo o ar e tampe a ponta com o dedo. Com bomba de apertar, basta deixar o tubo na água e apertar algumas vezes.', 'Leve a ponta tampada até o balde e solte: a água desce sozinha, porque o balde está mais baixo.'], materiais: ['Sifão para aquário: 1', 'Balde só para o aquário, sem resto de sabão: 1'], ferramentas: [], cuidado: 'Não puxe com a boca: a água suja pode ir junto.' });
      R.passo(null, { id: 'limpar', titulo: 'Limpe o fundo', fazer: ['Passe o tubo logo acima da areia fina, sem enfiar: a sujeira leve sobe e a areia fica.', 'Quando a areia subir demais, aperte a mangueira com os dedos para a água correr mais devagar.', 'Limpe metade do fundo por vez, para manter as bactérias boas.', 'Pare quando sair de 20% a 25% da água. Para parar, tire o tubo da água.'], materiais: [], ferramentas: ['Balde'], cuidado: 'Com filhote no aquário, ponha um pedaço de tela fina na boca do tubo e olhe o balde antes de jogar fora.' });
      R.passo(null, { id: 'repor', titulo: 'Reponha a água', fazer: ['Aproveite a água do balde para lavar a esponja do filtro e regar as plantas.', 'Ponha água sem cloro, com temperatura parecida, devagar.', 'Confira se o aquecedor está coberto e só então ligue tudo de novo.'], materiais: ['Condicionador que tira o cloro'], ferramentas: ['Balde', 'Termômetro'] });
      break;
    case 'aquecedor':
      R.passo(/^aquecedor:/, { id: 'aquecedor', titulo: 'Instale o aquecedor', fazer: [`Prenda o aquecedor ${medidasNaAgua(ctx, o).deitado ? 'deitado, perto do fundo' : 'em pé'}, coberto de água, sem encostar na areia nem nas plantas.`, `Gire o termostato para ${fmt(+o.temp || 25)} °C.`, 'Espere 20 minutos dentro da água e só então ligue na tomada.', 'Confira com um termômetro do outro lado no dia seguinte e ajuste.'], materiais: [`Aquecedor com termostato de ${fmt(+o.W || 100, 0)} W, submersível`, 'Termômetro de aquário'], ferramentas: [], cuidado: 'Use tomada com DR (dispositivo diferencial residual). Tire da tomada antes de pôr a mão na água ou baixar o nível: fora da água, o vidro estoura.' });
      break;
    case 'bomba': {
      const p = pumpOf(o.vz);
      R.passo(null, { id: 'bomba', titulo: 'Instale a bomba', fazer: [`Ponha a bomba no fundo de ${porId(ctx, o.em)?.name ?? 'o recipiente'}, sempre coberta de água.`, 'Encaixe a mangueira ou o cano na saída e aperte a abraçadeira.', 'Faça uma alça no fio abaixo da tomada, para a água pingar antes de chegar nela.', 'Ligue e confira se a água chega ao outro lado.'], materiais: [`Bomba submersível de ${p[0]} L/h, que sobe ${fmt(p[1])} m`, 'Mangueira ou adaptador da bomba para o cano', 'Abraçadeira de rosca sem fim de aço inox: 1'], ferramentas: ['Chave de fenda'], cuidado: 'Use tomada com DR (dispositivo diferencial residual) e tire da tomada antes de pôr a mão na água. Bomba a seco queima.' });
      break;
    }
    case 'chuveiro': {
      const cano = porId(ctx, o.cano)?.name ?? 'cano';
      if (o.forma === 'furado') { const f = furInfo(ctx, o); R.passo(null, { id: 'furar', titulo: 'Fure o cano e monte', fazer: [`Corte o cano com ${fmt(f.L, 0)} cm e risque uma linha reta nele.`, `Faça furos de ${+o.furo || 3} mm a cada ${+o.esp || 10} cm.`, `Ligue a "${cano}" com o tê e feche as pontas.`, 'Teste com os furos para baixo.'], materiais: [`Cano de PVC de ${f.dm} mm: ${fmt(f.L, 0)} cm`, `Tê de ${f.dm} mm: 1`, `Cap de ${f.dm} mm: 2`, 'Adesivo plástico para PVC'], ferramentas: ['Arco de serra', 'Furadeira', `Broca de ${+o.furo || 3} mm`] }); }
      else R.passo(null, { id: 'crivo', titulo: 'Coloque o chuveiro', fazer: [`Passe veda-rosca e rosqueie o crivo na ponta de "${cano}".`, 'Prenda o cano perto da ponta, para não balançar.', 'Ligue a água e ajuste a altura.'], materiais: [`Chuveiro (crivo) de ${+o.diam || 15} cm: 1`, 'Adaptador soldável com rosca: 1', 'Fita veda-rosca'], ferramentas: ['Chave ajustável'] });
      break;
    }
    case 'timer':
      R.passo(null, { id: 'timer', titulo: 'Programe o timer', fazer: [`Ajuste para ligar a cada ${+o.cada || 60} min, por ${+o.dura || 0} min.`, 'Ligue a bomba ou a válvula nele.', 'Acompanhe dois ciclos inteiros antes de deixar sozinho.'], materiais: ['Timer cíclico digital de tomada: 1'], ferramentas: ['Relógio'], cuidado: 'Fixe acima do nível da água e longe de respingos.' });
      break;
    case 'luz':
      R.passo(null, { id: 'luz', titulo: 'Instale a luz', fazer: [`Fixe ${o.fix === 'parede' ? 'na parede, com bucha' : o.fix === 'andar' ? 'embaixo do andar, longe do furo de drenagem' : o.fix === 'estaca' ? 'na estaca, com o fio descendo por ela' : 'no teto, com gancho e corda regulável'}.`, 'Passe o fio preso, com uma alça abaixo da tomada para a água pingar.', 'Comece com 12 horas por dia e afaste se as folhas queimarem.'], materiais: [`Luminária de LED para plantas de ${o.W} W: 1`, 'Bucha com gancho ou parafuso: 2', 'Cabo com tomada e prensa-fios'], ferramentas: ['Furadeira', 'Broca de 8 mm', 'Trena'], cuidado: 'Desligue o disjuntor para mexer nos fios e use luminária própria para lugar úmido (IP65).' });
      break;
    case 'janela':
      R.passo(null, { id: 'vao', titulo: 'Prepare o vão', fazer: [`Confira o vão: ${fmt(+o.L)} × ${fmt(+o.H)} cm, mais 1 a 1,5 cm de folga em volta.`, 'Limpe, nivele o peitoril e deixe uma leve queda para fora.'], materiais: ['Argamassa para acertar o vão'], ferramentas: ['Trena', 'Régua de nível', 'Colher de pedreiro'], cuidado: 'Abrir vão em parede precisa de verga e de um profissional: a parede pode ser estrutural.' });
      R.passo(/^(jmold|vidro):/, { id: 'fixar', titulo: 'Fixe a janela', fazer: ['Calce o marco no vão e confira prumo, nível e diagonais.', 'Parafuse nas laterais e preencha a folga com espuma.', 'Depois de seca, corte a sobra e vede por fora com silicone.'], materiais: ['Janela pronta com marco', 'Bucha de nylon de 8 mm com parafuso: 6', 'Espuma expansiva de poliuretano', 'Silicone neutro'], ferramentas: ['Furadeira de impacto', 'Broca de 8 mm para concreto', 'Régua de nível', 'Estilete'], espera: 'a cura da espuma, conforme a embalagem' });
      if (R.acha(/^grade:/).length) R.passo(/^grade:/, { id: 'grade', titulo: 'Prenda a grade', fazer: ['Apoie a grade e marque os furos.', 'Fixe com chumbador e confira se está firme.'], materiais: ['Grade pronta', 'Chumbador de 8 mm: 4'], ferramentas: ['Furadeira de impacto', 'Chave de 13 mm'] });
      break;
    case 'isopor': {
      const n = R.acha(/^isopor:/).length;
      R.passo(null, { id: 'preparar', titulo: 'Prepare a superfície', fazer: ['Limpe a poeira e conserte mofo e infiltração antes de cobrir.', 'Risque uma linha de nível para a primeira fileira.'], materiais: ['Pano úmido', 'Lixa grossa'], ferramentas: ['Régua de nível', 'Escova'] });
      R.passo(/^isopor:/, { id: 'colar', titulo: 'Corte e cole as placas', fazer: ['Corte com o estilete novo, em várias passadas leves.', 'Passe a cola em pontos, encoste a placa e segure por alguns segundos.', ...(flat(o) && o.parede === 'teto' ? ['No teto, reforce com bucha e arruela larga.'] : []), 'Feche as emendas com fita.'], materiais: [`Placa de EPS (isopor) de ${o.e} cm: ${n} partes`, 'Cola própria para isopor, sem solvente', 'Fita aluminizada ou adesiva larga'], ferramentas: ['Estilete', 'Régua metálica'], cuidado: 'Isopor pega fogo fácil: mantenha longe de lâmpada quente e tomada.' });
      break;
    }
    case 'vaso':
      R.passo(/^(vaso):/, { id: 'vaso', titulo: 'Prepare o vaso', fazer: ['Confira se o fundo tem furos. Se não, faça 4 de 10 mm.', 'Ponha 3 cm de argila expandida e cubra com a manta.'], materiais: [o.formato === 'pet' ? 'Garrafa PET de 2 L' : 'Vaso', 'Argila expandida', 'Manta geotêxtil (bidim)'], ferramentas: ['Furadeira', 'Broca de 10 mm'] });
      R.passo(/^terra:/, { id: 'plantar', titulo: 'Plante', fazer: ['Encha com o substrato até 2 cm da borda.', 'Plante, regue até a água sair por baixo e coloque no lugar.'], materiais: [`Substrato: uns ${fmt(litrosDoVaso(o), 1)} L`, 'Muda'], ferramentas: ['Pá de jardim'] });
      break;
    case 'suspenso':
      R.passo(/^suspenso:/, { id: 'pendurar', titulo: 'Fixe e pendure', fazer: [`Fure ${o.fix === 'parede' ? 'a parede e fixe a mão francesa' : 'a laje e fixe o gancho'}, com bucha do tamanho certo.`, 'Puxe com força para testar antes de pendurar.', 'Pendure o vaso já plantado e regado, que é o peso máximo.'], materiais: [o.fix === 'parede' ? 'Mão francesa: 1' : 'Gancho de teto com corda ou corrente: 1', 'Bucha de nylon de 8 mm com parafuso: 2'], ferramentas: ['Furadeira de impacto', 'Broca de 8 mm para concreto'], cuidado: 'Em forro de gesso, fixe na laje ou no perfil metálico, nunca só na placa.' });
      break;
  }
  return R.passos;
}

/** Trechos do cano como barras, em coordenadas do cômodo, para o desenho do passo. */
function trechosDoCano(ctx: Contexto, o: Peca): Parte[] {
  const r = route(ctx, o), e = Math.max(2, (+o.dm || 25) / 10);
  return r ? r.segs.map(([a, b]) => ({ k: 'cano', name: 'Trecho', len: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), size: [0, 1, 2].map(i => Math.abs(b[i] - a[i]) + e), pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] })) : [];
}

function passosDoCano(ctx: Contexto, o: Peca, R: Receita): void {
  const r = route(ctx, o), de = porId(ctx, o.de)?.name, para = porId(ctx, o.para)?.name;
  if (!r) { R.passo(null, { id: 'ligar', titulo: 'Escolha a saída e a chegada', fazer: ['Este cano ainda não tem as duas pontas. No editor, escolha de onde ele sai e onde chega.', 'Depois volte aqui para ver os cortes.'] }); return; }
  const trechos = R.acha(/^cano:/).map(p => p.len!).filter(l => l > 0.5), luvas = trechos.reduce((s, l) => s + Math.max(0, Math.ceil(l / ctx.cfg.pb) - 1), 0);
  R.passo(null, { id: 'cortar', titulo: 'Corte os trechos', fazer: ['Marque a medida e corte reto.', 'Tire a rebarba e lixe as pontas por fora, até perder o brilho.', 'Os comprimentos são de centro a centro da curva: desconte o encaixe do joelho.'], materiais: trechos.map((l, i) => `Trecho ${i + 1}: cano de PVC soldável de ${o.dm} mm com ${fmt(l, 0)} cm`), ferramentas: ['Arco de serra ou tesoura para PVC', 'Lixa grão 100', 'Trena'] });
  R.passo(/^cano:/, { id: 'montar', titulo: 'Monte a seco e depois cole', fazer: [`Monte sem cola, de "${de}" até "${para}", e marque a posição de cada joelho com um risco.`, 'Desmonte, limpe as pontas e passe adesivo no cano e no encaixe.', 'Encaixe até o risco e segure por 30 segundos.', ...(r.needPump ? [] : ['Deixe uma leve queda no sentido da água, de uns 2 cm por metro.'])], materiais: [`Joelho de 90° de ${o.dm} mm: ${r.elbows}`, ...(luvas ? [`Luva de emenda de ${o.dm} mm: ${luvas}`] : []), 'Adesivo plástico para PVC', 'Solução limpadora'], ferramentas: ['Pincel do adesivo', 'Pano', 'Lápis'], espera: 'o prazo da embalagem do adesivo antes de passar água', cuidado: 'Trabalhe com a janela aberta: o adesivo solta vapor forte.' });
  R.passo(null, { id: 'fixar', titulo: 'Fixe e teste', fazer: ['Prenda na parede ou na estrutura a cada 80 cm, para o cano não pesar na flange.', r.needPump ? 'Ligue a bomba e procure vazamento em cada junta.' : 'Solte a água aos poucos e procure vazamento em cada junta.', 'Enxágue por alguns minutos antes de ligar aos peixes.'], materiais: [`Abraçadeira para cano de ${o.dm} mm: ${Math.max(2, Math.ceil(r.len / 80))}`, `Bucha de nylon de 6 mm com parafuso: ${Math.max(2, Math.ceil(r.len / 80))}`], ferramentas: ['Furadeira', 'Broca de 6 mm', 'Régua de nível'] });
}
