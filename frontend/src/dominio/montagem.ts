/** Passo a passo da montagem de cada peça e do projeto, como uma receita, com os números da própria peça (Hortiva). */
import { passosDoBruto, planoDoBruto, type PlanoDoBruto } from './bruto';
import { infoDosPes } from './calculos';
import { classeDe, type MaterialBruto } from './materiais-brutos';
import { MOLDE_ISOPOR, TANQUE, TRACO_ANTIGO, TRACOS } from './constantes';
import { porId } from './geometria';
import { temPes } from './pes';
import { canteiroDoMolde, isoporDoMolde, litrosAteABorda, litrosDeMassa, materiaisDoTanque, medidasDoTanque, moldeDeIsopor, pesoDoTanqueVazio, tabuasDoMolde } from './tanque';
import type { Contexto, Parte, Peca, TipoPeca } from './tipos';
import { cortesDasPartes, passosDaPeca, vistaDosPes } from './montagem-pecas';
import { fmt } from './util';

/** O que aparece no corte do tanque em cada passo. `fundo` e `paredes` vão de 0 a 1 (quanto da massa já entrou). */
export interface CorteDoTanque {
  base: 'piso' | 'pes' | 'apoio';
  molde: boolean; lona: boolean; tela: boolean; fundo: number; paredes: number;
  miolo: boolean; balde: boolean; cobertura: boolean; imper: boolean; agua: boolean;
}

export interface PassoDaMontagem {
  id: string;
  titulo: string;
  /** O que fazer, na ordem. */
  fazer: string[];
  /** Produtos com o nome técnico e a quantidade. */
  materiais: string[];
  ferramentas: string[];
  /** Tempo de espera antes do próximo passo. */
  espera?: string;
  cuidado?: string;
  /** Desenho: o corte do tanque de cimento ou as partes da peça, com as que entram neste passo em destaque. */
  corte?: CorteDoTanque;
  vista?: { antes: Parte[]; novas: Parte[] };
  /** Desenho dos cortes em cada tábua ou placa. */
  cortes?: PlanoDoBruto;
}

/** Água da massa, em litros por kg de cimento, por traço. */
const AGUA_CIMENTO: Record<string, number> = { '2': 0.42, '2.5': 0.45, '3': 0.5 };

/** Dias de massa sempre úmida e de espera para tirar o molde de fora. */
export const CURA = { umida: 10, molde: 7 };

export function passosDaMontagem(ctx: Contexto, o: Peca): PassoDaMontagem[] {
  const plano = planoDoBruto(ctx, o);
  if (o.type === 'tanque') {
    const ps = passosDoTanque(ctx, o, plano);
    return plano ? [ps[0], ...passosDoBruto(ctx, o, plano), ...ps.slice(1)] : ps;
  }
  const ps = passosDaPeca(ctx, o);
  if (!plano) return ps;
  // O corte sai do material da pessoa; do passo original fica a proteção da madeira.
  return [...passosDoBruto(ctx, o, plano), ...ps.map(p => p.id !== 'cortar' ? p : { ...p, titulo: 'Proteja a madeira',
    fazer: ['Lixe as arestas dos cortes e tire o pó.', 'Passe duas demãos de stain por fora. Deixe sem produto o lado que encosta na terra.'],
    materiais: ['Lixa para madeira grão 120', 'Stain impregnante para madeira'], ferramentas: ['Pincel'], cuidado: 'Passe o stain em lugar aberto, com luvas.' })];
}

/** Ordem de montar por tipo: o cômodo, as estruturas, os recipientes, a parte hidráulica, a elétrica e as plantas. */
const ORDEM: TipoPeca[] = ['janela', 'isopor', 'lajota', 'churrasqueira', 'palete', 'caixote', 'mesa', 'tampo', 'bancada', 'estante', 'caixa', 'tanque', 'caixad', 'tambor', 'aquario', 'bacia', 'sementeira', 'jardim', 'arco', 'cano', 'chuveiro', 'bomba', 'areia', 'tronco', 'toca', 'plantagua', 'esponja', 'aquecedor', 'sifao', 'timer', 'luz', 'vaso', 'suspenso'];

/** Peças do projeto na ordem de montagem; quem apoia vem antes de quem fica em cima. */
export function ordemDeMontagem(ctx: Contexto): Peca[] {
  const fila = [...ctx.objs].sort((a, b) => ORDEM.indexOf(a.type) - ORDEM.indexOf(b.type)), out: Peca[] = [];
  const por = (o: Peca, d = 0): void => {
    if (out.includes(o)) return;
    const s = o.apoio ? porId(ctx, o.apoio) : undefined;
    if (s && d < 8) por(s, d + 1);
    if (!out.includes(o)) out.push(o);
  };
  fila.forEach(o => por(o));
  return out;
}

/** Ferramentas de todos os passos do projeto, sem repetir. */
export const ferramentasDoProjeto = (ctx: Contexto): string[] =>
  [...new Set(ctx.objs.flatMap(o => passosDaMontagem(ctx, o).flatMap(p => p.ferramentas)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

function passosDoTanque(ctx: Contexto, o: Peca, plano: PlanoDoBruto | null): PassoDaMontagem[] {
  const m = medidasDoTanque(o), q = materiaisDoTanque(o), leve = o.massa === 'leve', contra = o.metodo === 'contramolde';
  const chave = TRACOS[String(o.traco)] ? String(o.traco) : String(TRACO_ANTIGO), aguaDaMassa = q.cimento * (leve ? 0.45 : AGUA_CIMENTO[chave]);
  const canteiro = canteiroDoMolde(ctx, o), doBruto = (nome: string): MaterialBruto | undefined => plano?.grupos.find(g => g.placas.some(p => p.pedacos.some(q => q.nome.startsWith(nome))))?.material,
    deFora = doBruto('Caixa de fora'), deDentro = doBruto('Caixa de dentro'), isopor = deFora ? classeDe(deFora) === 'isopor' : moldeDeIsopor(o), bruta = deFora?.t === 'tabua', apoio = o.apoio ? porId(ctx, o.apoio) : undefined, pes = temPes(o) ? infoDosPes(ctx, o) : null;
  const camadas = contra ? 'uma camada' : 'duas camadas', fundoL = m.L * m.W * m.ef / 1000, partes = fundoL / litrosDeMassa(o);
  const kg = (v: number): string => fmt(v, v < 10 ? 1 : 0), parede = fmt(m.e), fundo = fmt(m.ef), meio = fmt(m.ef / 2);
  const vazio = fmt(pesoDoTanqueVazio(o), 0), umDeCada = m.n > 1 ? ' em cada tanque' : '';
  const corte = (c: Partial<CorteDoTanque>): CorteDoTanque => ({
    base: pes ? 'pes' : apoio ? 'apoio' : 'piso', molde: false, lona: false, tela: false, fundo: 0, paredes: 0,
    miolo: false, balde: false, cobertura: false, imper: false, agua: false, ...c,
  });
  const dosagem = leve ? `${kg(q.cimento)} kg de cimento, ${kg(q.areia)} L de areia, ${kg(q.leve)} L de vermiculita ou pérolas de EPS`
    : `${kg(q.cimento)} kg de cimento e ${kg(q.areia)} L de areia (traço ${chave === '2' ? '1:2' : chave === '3' ? '1:3' : '1:2,5'} em volume)`;
  const passos: PassoDaMontagem[] = [];

  passos.push({
    id: 'base', titulo: pes ? 'Monte a base com pés' : apoio ? `Prepare ${apoio.name}` : 'Prepare o lugar',
    fazer: [
      pes ? `Corte e ${pes.perfil.material === 'ferro' ? 'solde' : 'parafuse'} a base: duas vigas no comprimento, ${pes.arranjo.travessas.length} travessas e ${pes.arranjo.pares * 2} pés, com o centro dos pés das pontas a ${fmt(pes.arranjo.recuo, 0)} cm da borda do tanque.`
        : apoio ? `Confira se ${apoio.name} está firme, sem balançar.` : 'Escolha um piso firme e plano, na sombra e perto do lugar final.',
      'Confira o nível nos dois sentidos com a régua de nível e corrija com calços.',
      ...(pes || apoio ? ['Estenda a manta de EVA ou o isopor de 1 cm em cima, para o fundo apoiar por igual.', `Molde o tanque já aqui em cima: vazio, ele pesa uns ${vazio} kg.`]
        : [`Vazio, o tanque pesa uns ${vazio} kg: se ele for mudar de lugar, separe gente para carregar.`]),
    ],
    materiais: pes ? [pes.perfil.rotulo, ...cortesDasPartes(vistaDosPes(ctx, o).novas, ctx.cfg.tt), pes.perfil.material === 'ferro' ? 'Primer anticorrosivo (zarcão) e esmalte sintético' : 'Parafusos sextavados com arruela e stain para madeira', 'Manta de EVA ou isopor de 1 cm']
      : apoio ? ['Manta de EVA ou isopor de 1 cm'] : ['Lona plástica para forrar o piso'],
    ferramentas: ['Trena', 'Régua de nível', ...(pes ? [pes.perfil.material === 'ferro' ? 'Esmerilhadeira e máquina de solda' : 'Serra e parafusadeira'] : [])],
    ...(pes ? { cuidado: 'Os cálculos da base são estimativas. Teste com peso antes de encher, ou peça a um serralheiro ou marceneiro para conferir.' } : {}),
    ...(pes ? { vista: vistaDosPes(ctx, o) } : { corte: corte({}) }),
  });

  const placas = isoporDoMolde(o) / (ctx.cfg.ipw * ctx.cfg.iph);
  passos.push({
    id: 'molde', titulo: isopor ? 'Monte o molde de isopor' : canteiro ? `Use ${canteiro.name} como molde` : 'Monte o molde de tábuas',
    fazer: [
      isopor ? `${deFora ? 'Junte os pedaços já cortados' : `Corte as placas de ${MOLDE_ISOPOR.e} cm`} e monte uma caixa com o vão de ${fmt(m.L)} × ${fmt(m.W)} × ${fmt(m.H)} cm, a medida do tanque por fora.`
        : canteiro ? `O vão de dentro do canteiro é a medida do tanque por fora: ${fmt(m.L)} × ${fmt(m.W)} × ${fmt(m.H)} cm. Tire os sarrafos dos cantos.`
          : `Monte uma caixa de tábuas com o vão de ${fmt(m.L)} × ${fmt(m.W)} × ${fmt(m.H)} cm, a medida do tanque por fora.`,
      ...(isopor ? ['Prenda os cantos com fita adesiva larga e palitos de churrasco.'] : canteiro ? [] : ['Parafuse por fora, para desmontar sem bater.']),
      'Escore as laterais por fora com sarrafos ou tijolos: a massa molhada empurra as paredes.',
      ...(m.faixa ? [`Molde a faixa de ${fmt(m.faixa)} cm entre os tanques com duas placas a mais.`] : []),
      ...(bruta && !canteiro ? ['A tábua bruta marca o cimento, mesmo lixada: forre com plástico grosso bem esticado, sem dobras, porque cada dobra aparece na parede.', 'Meça as duas diagonais: iguais, a caixa está no esquadro.']
        : contra && !isopor ? ['Para sair liso, o lado que encosta na massa tem que ser liso: compensado plastificado ou MDF revestido, com desmoldante no lugar da lona. A lona deixa marca de dobra.',
        'Meça as duas diagonais: iguais, a caixa está no esquadro. Passe silicone nos cantos e alise com o dedo, para a quina sair arredondada.']
        : ['Forre tudo por dentro com a lona, sem rugas, para a massa não grudar.']),
      'Se o tanque for ter saída de água, atravesse agora a flange ou o pedaço de cano no molde.',
    ],
    materiais: [
      ...(deFora ? ['Pedaços da caixa de fora e a base, já cortados', isopor ? 'Fita adesiva larga e palitos de churrasco' : 'Parafusos para madeira'] : isopor ? [`Placas de EPS (isopor) de ${MOLDE_ISOPOR.e} cm: ${Math.ceil(placas - 1e-9)} de ${fmt(ctx.cfg.ipw)} × ${fmt(ctx.cfg.iph)} cm`, 'Fita adesiva larga e palitos de churrasco']
        : canteiro ? [] : [`Tábuas: ${tabuasDoMolde(ctx, o).length} cortes`, 'Parafusos para madeira']),
      `Lona plástica: ${fmt(q.lona, 1)} m²`,
      ...(contra && !isopor && !bruta ? ['Desmoldante e silicone, para o acabamento liso'] : []),
    ],
    ferramentas: [isopor ? 'Estilete' : 'Parafusadeira', 'Trena', 'Esquadro'],
    corte: corte({ molde: true, lona: true }),
  });

  passos.push({
    id: 'tela', titulo: 'Corte e dobre a armação',
    fazer: [
      `Corte a tela para cobrir o fundo e subir nas paredes, em ${camadas}.`,
      'Nos encontros, passe uma tela 10 cm por cima da outra e amarre com arame a cada 15 cm.',
      'Dobre em forma de caixa, prove dentro do molde e tire. As pontas não podem encostar no molde.',
      `A tela deve ficar no meio da parede de ${parede} cm, com pelo menos 1 cm de massa de cada lado, para não enferrujar.`,
    ],
    materiais: [`Tela hexagonal galvanizada, malha de 1/2 polegada: ${fmt(q.tela, 1)} m²`, 'Arame recozido nº 18', 'Espaçadores plásticos de 1 cm'],
    ferramentas: ['Tesoura de cortar chapa ou alicate', 'Luvas de raspa'],
    corte: corte({ molde: true, lona: true, tela: true }),
  });

  passos.push({
    id: 'massa', titulo: 'Prepare a massa',
    fazer: [
      'Peneire a areia e misture a seco com o cimento até ficar de uma cor só.',
      ...(leve ? ['Junte a vermiculita ou as pérolas de EPS.'] : []),
      `Ponha a água aos poucos, até uns ${kg(aguaDaMassa)} L no total. A massa certa é pastosa e não escorre da colher.`,
      ...(contra ? ['Para descer no vão estreito, deixe a massa mole com aditivo plastificante, na dose da embalagem. Mais água enfraquece e faz vazar.', `Antes do tanque, teste: duas tábuas com ${parede} cm entre elas e um pedaço de tela no meio. Encha, abra no dia seguinte e veja se ficou buraco.`] : []),
      `Faça por partes: uns ${fmt(partes * 100, 0)}% da massa vão no fundo e o resto, nas paredes.`,
      'Prepare só o que usar em cerca de 1 hora e não ponha mais água depois que ela começar a endurecer.',
    ],
    materiais: ['Cimento Portland CP II', 'Areia média lavada e peneirada', ...(leve ? ['Vermiculita expandida ou pérolas de EPS'] : []), ...(contra ? ['Aditivo plastificante para argamassa'] : []), `No total, já com a perda: ${dosagem} e uns ${kg(aguaDaMassa)} L de água limpa`],
    ferramentas: ['Masseira', 'Enxada', 'Peneira', 'Balde graduado'],
    cuidado: 'Cimento queima a pele e irrita os olhos e o pulmão: use luvas de borracha, óculos e máscara PFF2.',
    corte: corte({ molde: true, lona: true }),
  });

  passos.push({
    id: 'fundo', titulo: 'Faça o fundo, com a armação no meio',
    fazer: [
      `Espalhe uma camada de uns ${meio} cm de massa no fundo e aperte bem nos cantos.`,
      'Coloque a armação dentro do molde, em cima dessa massa ainda mole, e assente com a mão.',
      `Complete com massa até ${fundo} cm, apertando para ela atravessar a tela e não deixar vazios.`,
      'Alise com a desempenadeira. Siga para as paredes antes de o fundo endurecer.',
    ],
    materiais: [`Massa: uns ${kg(fundoL * TANQUE.perda)} L`],
    ferramentas: ['Colher de pedreiro', 'Desempenadeira', `Palito marcado em ${fundo} cm, para medir a espessura`],
    corte: corte({ molde: true, lona: true, tela: true, fundo: 1 }),
  });

  if (contra) {
    passos.push({
      id: 'miolo', titulo: 'Coloque o molde de dentro, com o balde no meio',
      fazer: [
        `Monte uma caixa de ${!deDentro ? 'isopor ou madeira' : classeDe(deDentro) === 'isopor' ? 'isopor, com os pedaços já cortados,' : 'madeira, com os pedaços já cortados,'} de ${fmt(m.li)} × ${fmt(m.wi)} × ${fmt(m.hi)} cm${umDeCada} e forre por fora com lona.`,
        `Apoie a caixa no fundo já pronto e deixe ${parede} cm livres em toda a volta, com tacos de massa já seca do mesmo tamanho. Eles podem ficar dentro da parede.`,
        'Trave a caixa por cima com duas ripas parafusadas no molde de fora.',
        deDentro && classeDe(deDentro) === 'isopor' ? 'Trave o isopor por dentro com sobras de madeira, para a massa não empurrar. Na hora de tirar, é só quebrar.'
          : deDentro ? 'Parafuse com as cabeças viradas para o vão de dentro: o cimento encolhe e agarra na caixa, e assim ela desmonta sem bater.'
            : 'Faça a caixa em placas que desmontem para dentro: o cimento encolhe e agarra nela.',
        'Ponha baldes com água ou areia dentro dela: o peso impede que a massa empurre a caixa para cima ou para o lado.',
      ],
      materiais: [deDentro ? 'Pedaços da caixa de dentro, já cortados' : 'Placas de EPS (isopor) ou tábuas', 'Lona plástica', 'Baldes com água ou areia'],
      ferramentas: ['Trena', 'Régua de nível'],
      cuidado: 'Não use só um balde solto como molde num tanque retangular: a parede fica grossa nos cantos e fina no meio.',
      corte: corte({ molde: true, lona: true, tela: true, fundo: 1, miolo: true, balde: true }),
    });
    passos.push({
      id: 'paredes', titulo: 'Encha as paredes',
      fazer: [
        'Tampe a caixa de dentro com uma tábua, ponha a massa em cima e puxe para o vão. Uma calha larga também serve; funil comum entope.',
        'Encha em volta, em camadas de uns 10 cm, por igual em todos os lados.',
        'A cada camada, soque com uma vareta e bata de leve no molde por fora, para o ar sair.',
        'Não pare no meio: se uma camada secar antes da outra, a emenda pode vazar.',
        'Complete até a borda.',
        'Alise a borda com a colher.',
      ],
      materiais: [`Massa: uns ${kg((litrosDeMassa(o) - fundoL) * TANQUE.perda)} L`],
      ferramentas: ['Colher de pedreiro', 'Vareta', 'Martelo de borracha'],
      espera: '24 a 48 horas, coberto com lona, antes de tirar o molde de dentro',
      corte: corte({ molde: true, lona: true, tela: true, fundo: 1, paredes: 1, miolo: true, balde: true }),
    });
  } else {
    passos.push({
      id: 'parede1', titulo: 'Paredes: primeira camada',
      fazer: [
        'Comece de baixo para cima, apertando a massa contra a tela até ela atravessar e encostar no molde.',
        'Cubra a tela toda em volta, sem buracos.',
        'Deixe a superfície áspera, para a próxima camada grudar.',
      ],
      materiais: [`Massa: uns ${kg((litrosDeMassa(o) - fundoL) * TANQUE.perda / 2)} L`],
      ferramentas: ['Colher de pedreiro', 'Luvas de borracha'],
      espera: 'até a massa firmar e não marcar com o dedo, em geral algumas horas',
      corte: corte({ molde: true, lona: true, tela: true, fundo: 1, paredes: 0.5 }),
    });
    passos.push({
      id: 'parede2', titulo: 'Paredes: segunda camada e acabamento',
      fazer: [
        `Umedeça a primeira camada e complete até ${parede} cm.`,
        'Arredonde os cantos de dentro com massa (meia-cana): eles vazam menos e são fáceis de limpar.',
        'Alise com a desempenadeira e uma esponja úmida.',
      ],
      materiais: [`Massa: uns ${kg((litrosDeMassa(o) - fundoL) * TANQUE.perda / 2)} L`],
      ferramentas: ['Desempenadeira', 'Esponja', `Palito marcado em ${parede} cm`],
      corte: corte({ molde: true, lona: true, tela: true, fundo: 1, paredes: 1 }),
    });
  }

  passos.push({
    id: 'cura', titulo: 'Deixe curar, sempre úmido',
    fazer: [
      ...(contra ? ['Depois de 24 a 48 horas, tire os baldes e desmonte a caixa de dentro com cuidado. Tape falhas com massa.'] : []),
      'Cubra com lona, fora do sol e do vento.',
      `Molhe por dentro de duas a três vezes por dia, por pelo menos ${CURA.umida} dias. Se secar rápido, trinca.`,
      'Não apoie peso nem bata no tanque nesses dias.',
    ],
    materiais: ['Água limpa', 'Lona plástica'], ferramentas: ['Borrifador ou regador'],
    espera: `${CURA.umida} dias úmido`,
    corte: corte({ molde: true, lona: true, tela: true, fundo: 1, paredes: 1, cobertura: true }),
  });

  passos.push({
    id: 'desmoldar', titulo: 'Tire o molde de fora',
    fazer: [
      `A partir de ${CURA.molde} dias, solte as escoras e ${isopor ? 'puxe ou corte o isopor' : 'solte as laterais do molde'}, sem fazer alavanca no cimento.`,
      'Procure falhas e pontas de tela aparecendo. Corte a ponta e tape com a mesma massa.',
      `Continue molhando até fechar os ${CURA.umida} dias e espere a cura completa.`,
    ],
    materiais: ['Um pouco de massa para os reparos'], ferramentas: [isopor ? 'Estilete' : 'Parafusadeira', 'Lixa grossa'],
    espera: `completar ${TANQUE.cura} dias desde a massa`,
    corte: corte({ tela: true, fundo: 1, paredes: 1 }),
  });

  passos.push({
    id: 'imper', titulo: 'Impermeabilize por dentro',
    fazer: [
      'Lave, escove e deixe a superfície só úmida, sem poça.',
      'Passe a primeira demão num sentido e a segunda cruzada, no intervalo que o fabricante manda.',
      'Reforce os cantos e a volta da saída de água.',
    ],
    materiais: [`Argamassa polimérica impermeabilizante, atóxica e própria para água potável: ${kg(q.imper)} kg`],
    ferramentas: ['Trincha ou broxa', 'Escova'],
    espera: 'o prazo da embalagem antes de encher',
    cuidado: 'Confira na embalagem se o produto serve para reservatório de água potável. Produto errado mata os peixes.',
    corte: corte({ fundo: 1, paredes: 1, tela: true, imper: true }),
  });

  passos.push({
    id: 'agua', titulo: 'Encha, teste e prepare a água',
    fazer: [
      `Encha devagar, até uns ${fmt(litrosAteABorda(o), 0)} L na borda, e marque o nível. Olhe por 48 horas se baixa ou molha por fora.`,
      'Esvazie e troque a água algumas vezes: o cimento novo deixa a água alcalina.',
      'Meça o pH até ele parar de subir e ficar na faixa da sua espécie (para guppy, uns 7 a 8).',
      'Ligue o filtro e só ponha os peixes quando amônia e nitrito derem zero no teste.',
    ],
    materiais: ['Teste de pH, amônia e nitrito', 'Condicionador que tira o cloro'],
    ferramentas: ['Fita para marcar o nível'],
    espera: 'umas 4 semanas para o filtro maturar',
    corte: corte({ fundo: 1, paredes: 1, tela: true, imper: true, agua: true }),
  });
  return passos;
}
