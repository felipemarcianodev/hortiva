import { AQUECEDORES, AREIAS, DENTRO_DA_AGUA, ESPECIES, TOCAS } from './aquario';
import { CORES_DO_CAIXOTE, CORES_DO_TAMPO } from './cores';
import { TIJOLOS } from './tijolos';
import { COM_PES, PES_FERRO, PES_MADEIRA } from './pes';
import { FRUTAS, HORTAS } from './plantas-da-horta';
import { CONTEUDOS } from './bacia';
import type { Config, Peca, TipoPeca } from './tipos';

/** Tambores: [litros, diâmetro, altura]. */
export const TAMB: number[][] = [[20,28,38],[30,32,45],[50,38,55],[60,40,60],[100,46,75],[120,50,76],[150,52,85],[200,58,93],[240,60,105]];
/** Aquários: [litros, comprimento, largura, altura]. */
export const AQ: number[][] = [[20,40,20,25],[30,50,25,25],[40,60,25,28],[50,60,30,30],[60,60,30,35],[75,80,30,32],[100,80,35,36]];
/** Caixas d'água: [litros, diâmetro, altura]. */
export const CXD: number[][] = [[250,95,57],[310,103,61],[500,122,72],[1000,152,86],[1500,172,100],[2000,194,104]];
/** Bombas: [vazão L/h, altura máxima em m, potência W]. */
export const PUMPS: number[][] = [[300,0.8,5],[500,1,8],[800,1.5,12],[1000,1.7,15],[1500,2,25],[2000,2.5,35],[3000,3,45],[4000,3.5,60]];
export const FUNC: Record<string, [string, string]> = { agua:['Água','#2f7fd0'], decant:['Decantador','#1d4f8a'], filtro:['Filtro biológico','#3f8f4f'], sump:['Sump (bombeamento)','#6b7680'] };
/**
 * Status de compra e montagem. O projeto guarda o número (`st`, 1 a 8), então os nomes podem mudar sem quebrar JSON
 * antigo. Nomes curtos do Hortiva (o protótipo usa "1. Em cotação", "4. Aguardando montagem" e "5. Em processo de montagem").
 */
export const STATUS: Array<[string, string]> = [['Cotando','#8a8f98'],['Pedido feito','#3b7dd8'],['Comprado','#1f9e89'],['Para montar','#d49b1f'],['Montando','#e0702b'],['Montado','#3f8f4f'],['Guardado','#7a6a9a'],['Em uso','#1f3b2d']];
/** Etapas dos status, para agrupar as listas: os índices de STATUS de cada uma. */
export const ETAPAS_DE_STATUS: Array<{ titulo: string; indices: number[] }> = [
  { titulo: 'Compra', indices: [0, 1, 2] }, { titulo: 'Montagem', indices: [3, 4, 5] }, { titulo: 'Uso', indices: [6, 7] },
];

export const WOOD: TipoPeca[] = ['caixa', 'bancada', 'estante'];
export const CONT: TipoPeca[] = ['aquario', 'caixad', 'tambor', 'tanque', 'sementeira', 'bacia'];
export const PLACE: TipoPeca[] = ['caixa','bancada','estante','tambor','aquario','caixad','jardim','vaso','tanque','sementeira','mesa','palete','caixote','tampo','lajota','churrasqueira','bacia'];

export const TYPES: Record<TipoPeca, { label: string; d: Record<string, any> }> = {
  caixa:{label:'Canteiro',d:{dob:false,name:'Canteiro',L:150,W:40,H:35,fundo:true,cantos:true,tampa:false,pes:3,hq:0,hl:'fora',hb:'tampa'}},
  bancada:{label:'Bancada',d:{dob:false,name:'Bancada',L:120,W:50,H:90,nprat:1,hq:0,hl:'fora',hb:'esq'}},
  estante:{label:'Estante',d:{dob:false,name:'Estante',L:80,W:35,H:150,andares:3,hq:0,hl:'fora',hb:'esq'}},
  arco:{label:'Arco para trepadeira',d:{name:'Arco',host:'',mat:'madeira',alt:120,dir:'comp'}},
  jardim:{label:'Jardim vertical',d:{name:'Jardim vertical',tipo:'ripas',L:60,H:100,n:3,col:2}},
  aquario:{label:'Aquário',d:{name:'Aquário',vol:50,L:60,W:30,H:30}},
  caixad:{label:"Caixa d'água",d:{name:"Caixa d'água",vol:500,D:122,A:72}},
  tambor:{label:'Tambor',d:{name:'Tambor',func:'agua',vol:200,D:58,A:93}},
  bomba:{label:'Bomba submersível',d:{name:'Bomba',em:'',vz:500}},
  cano:{label:'Cano',d:{name:'Cano',de:'',saida:'fundo',para:'',dm:40}},
  luz:{label:'Luz',d:{name:'Luz',W:50,fix:'teto',sobre:'',dist:30,parede:'fundo',pos:100}},
  janela:{label:'Janela',d:{name:'Janela',tipo:'correr',grade:'nao',parede:'fundo',pos:90,L:120,H:100,W:6,y:100}},
  suspenso:{label:'Vaso suspenso',d:{name:'Vaso suspenso',fix:'teto',parede:'fundo',pos:100,D:25,corda:40}},
  chuveiro:{label:'Chuveiro',d:{name:'Chuveiro',cano:'',forma:'crivo',alt:30,diam:15,comp:'',esp:10,furo:3}},
  timer:{label:'Timer',d:{name:'Timer',cano:'',cada:60,dura:5}},
  isopor:{label:'Isopor (placas)',d:{name:'Isopor',parede:'fundo',L:100,H:100,e:2,pos:0,pos2:0}},
  vaso:{label:'Vaso',d:{name:'Vaso',formato:'redondo',D:30,A:25,mat:'plastico'}},
  tanque:{label:'Tanque de cimento',d:{name:'Tanque de cimento',L:138,W:48,H:30,esp:3,espf:'',folga:5,ntq:1,faixa:0,fborda:5,massa:'comum',traco:2,metodo:'ferro',molde:''}},
  sementeira:{label:'Sementeira (filtro)',d:{name:'Sementeira',L:60,W:40,H:18,forma:'bandeja',recheio:'la',camada:9,ripas:false}},
  mesa:{label:'Mesa',d:{name:'Mesa',L:150,W:70,H:75,pesm:'7.5',cav:2,montantes:'juntos',maos:false,perec:''}},
  palete:{label:'Palete',d:{name:'Palete',L:70,W:70,H:7,e:1.5}},
  caixote:{label:'Caixote',d:{name:'Caixote',L:50,W:30,H:30,boca:'frente',cor:'natural',ref:false}},
  tampo:{label:'Tampo envernizado',d:{name:'Tampo',L:150,W:60,H:2.5,cor:'claro'}},
  lajota:{label:'Base de lajotas',d:{name:'Lajotas',L:57,W:57,tijolo:'furado19',andares:2}},
  bacia:{label:'Bacia de plástico',d:{name:'Bacia',L:75,W:71,H:27.6,fd:'',folga:5,conteudo:'peixes'}},
  churrasqueira:{label:'Churrasqueira de tijolos',d:{name:'Churrasqueira',L:100,W:50,fbase:7,fpar:5,fgre:3,ceu:false}},
  areia:{label:'Areia do fundo',d:{name:'Areia',em:'',alt:2,cor:'clara'}},
  plantagua:{label:'Planta aquática',d:{name:'Planta aquática',em:'',especie:'anubia',n:1,alt:'',cob:40,tq:1,px:50,pz:50}},
  tronco:{label:'Tronco',d:{name:'Tronco',em:'',L:25,tq:1,px:50,pz:50,giro:0}},
  toca:{label:'Toca (esconderijo)',d:{name:'Toca',em:'',tipo:'pedras',L:15,tq:1,px:50,pz:50,giro:0}},
  aquecedor:{label:'Aquecedor com termostato',d:{name:'Aquecedor',em:'',W:100,temp:25,tq:1,px:95,pz:5}},
  esponja:{label:'Filtro de esponja',d:{name:'Filtro de esponja',em:'',tq:1,px:5,pz:5}},
  sifao:{label:'Sifão de limpeza',d:{name:'Sifão de limpeza',em:'',lado:'',tq:1,px:50,pz:80}},
};

/** Padrões dos andares de bancada do canteiro (Hortiva). Só entram na peça quando ela ganha andares. */
export const ANDARES_PADRAO = { vao: 40, esa: 7, esb: 7, meio: false, mea: 3.5, meb: 7 };
export const MAX_ANDARES = 4;
/** Capacidade estimada dos tampos dos andares: pinus, com a margem de segurança já embutida (Hortiva). */
/** Furo de drenagem dos andares (diâmetro) e a pingadeira de 2 × 2 cm, com 10 cm além do furo de cada lado. */
export const FURO = { d: 2.5, ping: 2, sobra: 10 };
export const MADEIRA_TAMPO = { tensao: 80, modulo: 100000, flecha: 200 };

/** Vaso: material do vaso vazio, em kg por litro de volume do vaso (Hortiva, não existe no protótipo). */
export const VASO_MAT: Record<string, [rotulo: string, kgPorLitro: number]> = {
  plastico: ['plástico', 0.03], ceramica: ['cerâmica', 0.5], cimento: ['cimento', 1.2],
};
/** Garrafa PET de 2 L cortada, usada como vaso: [diâmetro, altura] em cm, litros de terra e peso vazio. */
export const VASO_PET = { D: 10, A: 18, litros: 1.2, kg: 0.05 };

/**
 * Massas do tanque de cimento (Hortiva): kg por litro da massa pronta e o que entra em cada litro dela
 * (cimento em kg, areia e agregado leve em litros), em estimativa. A comum vale para o traço 1:3; os outros estão em TRACOS.
 */
export const MASSAS: Record<string, { rotulo: string; kgPorLitro: number; cimento: number; areia: number; leve: number }> = {
  comum: { rotulo: 'Comum (cimento e areia)', kgPorLitro: 2.1, cimento: 0.45, areia: 1.05, leve: 0 },
  leve: { rotulo: 'Leve (com vermiculita ou isopor)', kgPorLitro: 1.3, cimento: 0.45, areia: 0.45, leve: 0.6 },
};
/**
 * Traços da massa comum, em volume: cimento (kg) e areia (L) por litro de massa pronta, calculados pelo volume real dos
 * materiais, com água/cimento de 0,42, 0,45 e 0,5. A norma indiana IS 13356:1992, de tanques de ferrocimento, pede de 1:1,5 a
 * 1:2,5 em massa: em volume, o 1:2 fica dentro dela e o 1:3, fora.
 */
export const TRACOS: Record<string, { rotulo: string; cimento: number; areia: number }> = {
  '2': { rotulo: '1:2 (parede fina com água)', cimento: 0.59, areia: 0.92 },
  '2.5': { rotulo: '1:2,5', cimento: 0.51, areia: 1 },
  '3': { rotulo: '1:3 (mais fraca)', cimento: 0.45, areia: 1.05 },
};
/** Traço dos tanques salvos antes de o campo existir. */
export const TRACO_ANTIGO = 3;
/** Molde de isopor: valor do campo `molde`, espessura da placa em cm e perda nos cortes. */
export const MOLDE_ISOPOR = { valor: 'isopor', e: 5, perda: 1.1 };
/** Bloco único: até quantos tanques no mesmo bloco. */
export const MAX_TANQUES = 4;
/** Tanque: padrões, perda de material (10%), impermeabilizante em kg/m² e lâmina de água abaixo da qual sai o aviso. */
export const TANQUE = { esp: 3, folga: 5, perda: 1.1, imper: 3, raso: 25, cura: 28 };

/**
 * Recheios da sementeira usada como filtro (Hortiva): fração de água entre os grãos, kg por litro de recheio seco e
 * vazão que passa por m² de bandeja, em L/h (estimativas; 0 = sem limite).
 */
export const RECHEIOS: Record<string, { rotulo: string; poros: number; kgPorLitro: number; vazao: number }> = {
  vazia: { rotulo: 'Vazia, só água (reservatório)', poros: 1, kgPorLitro: 0, vazao: 0 },
  la: { rotulo: 'Lã de filtro', poros: 0.9, kgPorLitro: 0.03, vazao: 4000 },
  argila: { rotulo: 'Argila expandida', poros: 0.45, kgPorLitro: 0.45, vazao: 6000 },
  midia: { rotulo: 'Mídia biológica (cerâmica)', poros: 0.55, kgPorLitro: 0.6, vazao: 8000 },
  partes: { rotulo: 'Dividida em 3: manta, argila e mídia biológica', poros: 0.63, kgPorLitro: 0.36, vazao: 3600 },
  pedras: { rotulo: 'Pedras', poros: 0.4, kgPorLitro: 1.5, vazao: 10000 },
};
/** Bandeja de plástico: kg por litro de volume; a manta de lã é vendida com 3 cm de espessura. */
export const SEMENTEIRA = { kgPorLitro: 0.04, manta: 3 };

export type CampoDef = [chave: string, rotulo: string, tipo: string, opcoes?: any];

const HINGE: CampoDef[] = [['dob','Tem dobradiças','chk'],['hq','Dobradiças (qtd)','num'],['hl','Dobradiças por','sel',[['fora','Fora'],['dentro','Dentro']]],['hb','Onde','sel',[['tampa','Tampa (borda de trás)'],['esq','Porta (frente esquerda)'],['dir','Porta (frente direita)']]]];
const POS: CampoDef[] = [['apoio','Apoiado em','apoio'],['x','Posição X (cm)','num'],['z','Posição Z (cm)','num'],['y','Altura do chão (cm)','num'],['rot','Girar','sel',[[0,'0°'],[90,'90°']]]];
/** Peças redondas: giram pelos quatro lados, levando a etiqueta e a tampa (Hortiva). */
export const REDONDAS: TipoPeca[] = ['tambor','caixad'];
/** Peças que giram pelos quatro lados: as redondas e a que tem a boca de um lado só (Hortiva). */
export const QUATRO_LADOS: TipoPeca[] = [...REDONDAS,'churrasqueira'];
const POS_REDONDA: CampoDef[] = POS.map(f => f[0] === 'rot' ? ['rot','Girar','sel',[[0,'0°'],[90,'90°'],[180,'180°'],[270,'270°']]] : f);
const WALL3 = [['fundo','Parede do fundo'],['esq','Parede da esquerda'],['dir','Parede da direita']];

export interface DefRodizio { lab: string; kg: number; h: number; d: number; base?: boolean; buy: string; col: string }
export const RODS: Record<string, DefRodizio> = {
  gel50:{lab:'Silicone (gel) 50 mm, 40 kg cada',kg:40,h:6.5,d:5,buy:'Rodízio de silicone (gel) 50 mm com placa e trava',col:'#cfd8dc'},
  pvc75:{lab:'PVC ou borracha 75 mm, 60 kg cada',kg:60,h:10,d:7.5,buy:'Rodízio de PVC ou borracha 75 mm com placa e trava',col:'#e0782f'},
  ind50:{lab:'Industrial 50 mm com trava, 100 kg cada',kg:100,h:7.5,d:5,buy:'Rodízio industrial 50 mm com trava (kit de 400 kg)',col:'#26292c'},
  tart:{lab:'Carrinho tartaruga para tambor, 300 kg',kg:300,h:12,d:7.5,base:true,buy:'Carrinho tartaruga para tambor de 200 L',col:'#26292c'},
};
/** Peças que aceitam rodízios. */
export const ROT: TipoPeca[] = ['caixa','bancada','estante','aquario','jardim','tambor','caixad','tanque','mesa','palete','caixote'];

/** Regras de encaixe: onde cada peça fica e o que ela recebe. */
export const ALLOW: Record<TipoPeca, { fica: string[]; recebe: string[] }> = {
  caixa:{fica:['piso','sobre'],recebe:['vaso','luz','arco']},
  bancada:{fica:['piso'],recebe:['caixa','vaso','aquario','tambor','caixad','tanque','sementeira','bacia','luz','arco']},
  estante:{fica:['piso'],recebe:['caixa','vaso','aquario','tambor','sementeira','luz']},
  jardim:{fica:['piso','parede'],recebe:['luz']},
  aquario:{fica:['piso','sobre'],recebe:['bomba',...DENTRO_DA_AGUA,'luz']},
  caixad:{fica:['piso','sobre'],recebe:['bomba','luz']},
  tambor:{fica:['piso','sobre'],recebe:['bomba','luz']},
  bomba:{fica:['dentro'],recebe:[]},
  cano:{fica:['ligacao'],recebe:['chuveiro','furado','timer']},
  chuveiro:{fica:['cano'],recebe:[]},
  timer:{fica:['cano'],recebe:[]},
  luz:{fica:['teto','parede','sobre'],recebe:[]},
  janela:{fica:['parede'],recebe:[]},
  suspenso:{fica:['teto','parede'],recebe:[]},
  isopor:{fica:['parede','piso','teto'],recebe:[]},
  arco:{fica:['preso'],recebe:[]},
  vaso:{fica:['piso','sobre'],recebe:['luz']},
  tanque:{fica:['piso','sobre'],recebe:['bomba',...DENTRO_DA_AGUA,'sementeira','luz']},
  sementeira:{fica:['piso','sobre'],recebe:['bomba','sementeira','luz']},
  mesa:{fica:['piso'],recebe:['caixa','vaso','aquario','tambor','caixad','tanque','sementeira','bacia','caixote','luz']},
  palete:{fica:['piso','sobre'],recebe:['palete','caixote','tampo','caixa','vaso','aquario','tambor','caixad','tanque','sementeira','bacia','bancada','luz']},
  caixote:{fica:['piso','sobre'],recebe:['caixote','tampo','palete','caixa','vaso','aquario','tanque','sementeira','bacia','luz']},
  tampo:{fica:['sobre','piso'],recebe:['caixa','vaso','aquario','tambor','caixad','tanque','sementeira','bacia','caixote','luz']},
  lajota:{fica:['piso'],recebe:['tampo','caixa','vaso','aquario','tambor','caixad','tanque','sementeira','bacia','caixote','palete','luz']},
  bacia:{fica:['piso','sobre'],recebe:['bomba',...DENTRO_DA_AGUA,'sementeira','luz']},
  churrasqueira:{fica:['piso'],recebe:[]},
  areia:{fica:['dentro'],recebe:[]},
  plantagua:{fica:['dentro'],recebe:[]},
  tronco:{fica:['dentro'],recebe:[]},
  toca:{fica:['dentro'],recebe:[]},
  aquecedor:{fica:['dentro'],recebe:[]},
  esponja:{fica:['dentro'],recebe:[]},
  sifao:{fica:['dentro'],recebe:[]},
};
export const ONDE: Record<string, string> = {piso:'no piso',sobre:'em cima de outra peça',parede:'na parede',teto:'pendurado no teto',dentro:'dentro de um recipiente',ligacao:'ligando duas peças',cano:'num cano',preso:'preso a um canteiro ou bancada'};

/** Campos comuns das peças de dentro da água: onde fica e a posição em % do vão. */
const NA_AGUA: CampoDef = ['em','Fica dentro de','aquario'];
const NO_VAO: CampoDef[] = [['tq','Em qual tanque do bloco','sel',[[1,'1º'],[2,'2º'],[3,'3º'],[4,'4º']]],['px','Da esquerda para a direita (%)','num'],['pz','Do fundo para a frente (%)','num']];
const GIRO: CampoDef = ['giro','Virado','sel',[[0,'Reto'],[45,'45°'],[90,'90°'],[135,'135°'],[180,'180°'],[270,'270°']]];

export const FIELDS: Record<TipoPeca, CampoDef[]> = {
  caixa:[['L','Comprimento (cm)','num'],['W','Largura (cm)','num'],['H','Altura (cm)','num'],['pes','Caibros por baixo','num'],['fundo','Fundo de madeira','chk'],['cantos','Sarrafos nos cantos','chk'],['tampa','Tampa','chk'],['horta','Plantas no desenho','sel',HORTAS.map(([k,l])=>[k,l])],['fruta','Frutífera','sel',FRUTAS],['nband','Andares de bancada (0 a 4)','num'],['vao','Vão entre os andares (cm)','num'],['esa','Estacas: largura (cm)','num'],['esb','Estacas: espessura (cm)','num'],['meio','Reforço no meio','chk'],['mea','Reforço: largura (cm)','num'],['meb','Reforço: espessura (cm)','num'],['furo','Furo de drenagem com pingadeira','chk'],['trava','Travamento em X no fundo','chk'],...HINGE,...POS],
  bancada:[['L','Comprimento (cm)','num'],['W','Profundidade (cm)','num'],['H','Altura do tampo (cm)','num'],['nprat','Prateleiras embaixo (0 a 3)','num'],...HINGE,...POS],
  estante:[['L','Comprimento (cm)','num'],['W','Profundidade (cm)','num'],['H','Altura (cm)','num'],['andares','Andares','num'],...HINGE,...POS],
  arco:[['host','Preso em','host'],['nivel','No andar (0 = na terra do canteiro)','numo'],['mat','Material','sel',[['madeira','Madeira (caibro)'],['ferro','Ferro']]],['alt','Altura acima da peça (cm)','num'],['dir','Sentido','sel',[['comp','Ao longo do comprimento'],['larg','Ao longo da largura']]]],
  jardim:[['tipo','Tipo','sel',[['ripas','Painel de ripas sem suporte'],['ripasc','Painel de ripas com cachepôs'],['pvc','Canos de PVC com furos'],['pet','Torre de garrafas PET']]],['L','Largura (cm)','num'],['H','Altura (cm)','num'],['n','Níveis (fileiras)','num'],['col','Cachepôs por fileira','num'],['parede','Qual parede','sel',WALL3],['pos','Posição na parede (cm)','num'],...POS],
  aquario:[['L','Comprimento (cm)','num'],['W','Largura (cm)','num'],['H','Altura (cm)','num'],['peixes','Peixes na animação','numo'],...POS],
  caixad:[['D','Diâmetro (cm)','num'],['A','Altura (cm)','num'],...POS_REDONDA],
  tambor:[['func','Função','sel',Object.entries(FUNC).map(([k,v])=>[k,v[0]])],['D','Diâmetro (cm)','num'],['A','Altura (cm)','num'],...POS_REDONDA],
  bomba:[['em','Fica dentro de','cont'],['vz','Vazão','pump'],['reg','Registro aberto (%)','numo']],
  cano:[['de','Sai de','obj'],['saida','Saída','sel',[['fundo','Pelo fundo'],['topo','Pelo ladrão, perto da borda']]],['para','Chega por cima de','obj'],['dm','Diâmetro','sel',[[20,'20 mm'],[25,'25 mm'],[32,'32 mm'],[40,'40 mm'],[50,'50 mm']]],['ry','Altura da passagem (cm)','numo']],
  luz:[['W','Potência (W, mínimo 20)','num'],['fix','Presa em','sel',[['teto','Teto, com fio extensor'],['parede','Parede'],['andar','Embaixo de um andar do canteiro'],['estaca','Numa estaca do canteiro']]],['sobre','Acima de','sobre'],['nivel','Embaixo do andar','num'],['afast','Afastada do centro (cm)','num'],['estaca','Estaca','sel',[[1,'1 (fundo, esquerda)'],[2,'2 (fundo, direita)'],[3,'3 (frente, esquerda)'],[4,'4 (frente, direita)'],[5,'5 (meio, fundo)'],[6,'6 (meio, frente)']]],['dist','Distância acima da peça (cm)','num'],['parede','Qual parede','sel',WALL3],['pos','Posição na parede (cm)','num'],['x','Posição X (cm)','num'],['z','Posição Z (cm)','num'],['y','Altura do chão (cm)','num']],
  janela:[['tipo','Tipo','sel',[['correr','De correr (2 folhas)'],['basculante','Basculante'],['maximar','Maxim-ar'],['fixa','Fixa']]],['grade','Grade','sel',[['nao','Sem grade'],['sim','Com grade']]],['parede','Qual parede','sel',WALL3],['L','Largura (cm)','num'],['H','Altura (cm)','num'],['pos','Posição na parede (cm)','num'],['y','Altura do peitoril (cm)','num']],
  suspenso:[['fix','Preso em','sel',[['teto','Teto, com corda'],['parede','Parede, com suporte']]],['D','Tamanho do vaso','sel',[[20,'20 cm'],[25,'25 cm'],[30,'30 cm']]],['corda','Corda até o teto (cm)','num'],['parede','Qual parede','sel',WALL3],['pos','Posição na parede (cm)','num'],['x','Posição X (cm)','num'],['z','Posição Z (cm)','num'],['y','Altura do chão (cm)','num']],
  chuveiro:[['forma','Tipo','sel',[['crivo','Chuveiro (crivo)'],['furado','Cano com furos']]],['cano','No fim do cano','pipe'],['nivel','Molha (0 = terra do canteiro, 1 a 4 = andar)','num'],['alt','Altura acima da peça (cm)','num'],['diam','Tamanho do crivo','sel',[[10,'10 cm'],[15,'15 cm'],[20,'20 cm']]],['comp','Comprimento do cano furado (cm)','numo'],['esp','Distância entre furos (cm)','num'],['furo','Furo','sel',[[2,'2 mm'],[3,'3 mm'],[4,'4 mm'],[5,'5 mm']]]],
  timer:[['cano','Controla o cano','pipe'],['cada','Liga a cada (minutos)','num'],['dura','Fica ligado (minutos)','num']],
  vaso:[['formato','Formato','sel',[['redondo','Redondo'],['quadrado','Quadrado'],['pet','Garrafa PET cortada']]],['D','Diâmetro ou lado (cm)','num'],['A','Altura (cm)','num'],['mat','Material','sel',Object.entries(VASO_MAT).map(([k,v])=>[k,v[0][0].toUpperCase()+v[0].slice(1)])],...POS],
  tanque:[['L','Comprimento por fora (cm)','num'],['W','Largura por fora (cm)','num'],['H','Altura por fora (cm)','num'],['esp','Espessura das paredes (cm)','num'],['espf','Espessura do fundo (cm)','numo'],['folga','Folga da água até a borda (cm)','num'],['ntq','Tanques no bloco','sel',[[1,'1 tanque'],[2,'2 tanques'],[3,'3 tanques'],[4,'4 tanques']]],['faixa','Faixa para vasos entre os tanques (cm, 0 = só a divisória)','num'],['fborda','Mureta na frente e atrás da faixa (cm)','num'],['massa','Massa','sel',Object.entries(MASSAS).map(([k,v])=>[k,v.rotulo])],['traco','Traço (cimento e areia, em volume)','sel',['2','2.5','3'].map(k=>[k,TRACOS[k].rotulo])],['metodo','Como moldar','sel',[['ferro','Ferrocimento (à mão, sobre tela)'],['contramolde','Contramolde (caixa por dentro)']]],['molde','Molde','molde'],['peixes','Peixes na animação','numo'],...POS],
  sementeira:[['L','Comprimento (cm)','num'],['W','Largura (cm)','num'],['H','Altura (cm)','num'],['recheio','Recheio','sel',Object.entries(RECHEIOS).map(([k,v])=>[k,v.rotulo])],['camada','Altura do recheio ou da água (cm)','num'],['forma','Formato','sel',[['bandeja','Bandeja, de lados retos'],['jardineira','Jardineira, mais estreita embaixo']]],['ripas','Sobre duas ripas, na borda do tanque','chk'],...POS],
  mesa:[['modelo','Modelo','sel',[['','Cavaletes'],['pes','Quatro pés, desmontável']]],['L','Comprimento (cm)','num'],['W','Largura (cm)','num'],['H','Altura do tampo (cm)','num'],['et','Espessura das tábuas (cm)','num'],['ntab','Tábuas no tampo','num'],['quadro','Quadro embaixo do tampo','sel',[['','Ripa de 2,5 × 10 cm, em pé'],['5','Caibro de 5 × 5 cm'],['7.5','Perna de 3 (7,5 × 7,5 cm)']]],['recl','Recuo do quadro em cada ponta (cm)','numo'],['recw','Recuo do quadro em cada lado (cm)','numo'],['pisa','Ripa no chão, na largura (cm)','numo'],['pisam','Madeira do suporte no chão','sel',[['','Ripa de 3 × 5 cm'],['5','A mesma dos pés, 5 × 5 cm']]],['pmeio','Mais dois pés no meio','chk'],['tenho','Já tenho as tábuas e os caibros','chk'],['cor','Acabamento do tampo','sel',Object.entries(CORES_DO_TAMPO).map(([k,v])=>[k,v[0]])],['pesm','Madeira dos cavaletes','sel',Object.entries(PES_MADEIRA).map(([k,v])=>[k,v.rotulo])],['cav','Cavaletes','sel',[[2,'2'],[3,'3, com um no meio']]],['montantes','Montantes do cavalete','sel',[['juntos','Juntos, no meio'],['separados','Separados, mais firme']]],['maos','Mãos-francesas embaixo do tampo','chk'],['perec','Da ponta até o cavalete (cm)','numo'],...POS],
  palete:[['L','Comprimento (cm)','num'],['W','Largura (cm)','num'],['H','Altura (cm)','num'],['e','Espessura das ripas (cm)','num'],...POS],
  caixote:[['L','Comprimento (cm)','num'],['W','Profundidade (cm)','num'],['H','Altura (cm)','num'],['boca','Lado aberto','sel',[['frente','Para a frente, como prateleira'],['tras','Para trás'],['cima','Para cima, como caixa'],['baixo','Para baixo']]],['cor','Cor','sel',Object.entries(CORES_DO_CAIXOTE).map(([k,v])=>[k,v[0]])],['ref','Reforço: tampo e caibros nos cantos','chk'],...POS],
  tampo:[['L','Comprimento (cm)','num'],['W','Largura (cm)','num'],['H','Espessura (cm)','num'],['cor','Acabamento','sel',Object.entries(CORES_DO_TAMPO).map(([k,v])=>[k,v[0]])],...POS],
  lajota:[['andares','Andares de lajota','num'],['tijolo','Lajota','sel',Object.entries(TIJOLOS).map(([k,v])=>[k,v.nome])],['L','Comprimento da base (cm)','num'],['W','Largura da base (cm)','num'],...POS],
  bacia:[['conteudo','O que vai dentro','sel',Object.entries(CONTEUDOS)],['L','Comprimento na boca (cm)','num'],['W','Largura na boca (cm)','num'],['H','Altura (cm)','num'],['fd','Comprimento do fundo (cm)','numo'],['folga','Folga até a borda (cm)','num'],['peixes','Peixes na animação','numo'],['horta','Plantas no desenho','sel',HORTAS.map(([k,l])=>[k,l])],['fruta','Frutífera','sel',FRUTAS],...POS_REDONDA],
  churrasqueira:[['L','Largura, de 10 em 10 (cm)','num'],['W','Profundidade, de 10 em 10 (cm)','num'],['fbase','Fiadas da base (6 cm cada)','num'],['fpar','Fiadas das paredes (6 cm cada)','num'],['fgre','Fiadas do piso da brasa até a grelha','num'],['ceu','Fica ao ar livre','chk'],...POS_REDONDA],
  areia:[NA_AGUA,['alt','Altura da camada (cm)','num'],['cor','Cor','sel',Object.entries(AREIAS).map(([k,v])=>[k,v[0]])]],
  plantagua:[NA_AGUA,['especie','Espécie','sel',Object.entries(ESPECIES).map(([k,v])=>[k,v.nome])],['n','Mudas juntas (1 a 9)','num'],['alt','Altura (cm)','numo'],['cob','Superfície coberta (%)','num'],...NO_VAO],
  tronco:[NA_AGUA,['L','Comprimento (cm)','num'],...NO_VAO,GIRO],
  toca:[NA_AGUA,['tipo','Tipo','sel',Object.entries(TOCAS).map(([k,v])=>[k,v.nome])],['L','Comprimento (cm)','num'],...NO_VAO,GIRO],
  aquecedor:[NA_AGUA,['W','Potência','sel',AQUECEDORES.map(([w])=>[w,w+' W'])],['temp','Liga abaixo de (°C)','num'],...NO_VAO],
  esponja:[NA_AGUA,...NO_VAO],
  sifao:[NA_AGUA,['lado','Balde','sel',[['','Onde couber'],['frente','Na frente'],['dir','À direita'],['esq','À esquerda'],['fundo','Atrás'],['livre','Onde arrastei']]],...NO_VAO],
  isopor:[['parede','Onde','sel',[...WALL3,['teto','Teto'],['chao','Chão']]],['L','Comprimento (cm)','num'],['H','Altura, ou profundidade no teto e chão (cm)','num'],['e','Espessura','sel',[[1,'1 cm'],[2,'2 cm'],[3,'3 cm'],[5,'5 cm']]],['pos','Posição ao longo (cm)','num'],['pos2','Posição Z no teto e chão (cm)','num'],['y','Altura do chão (cm)','num']],
};
// Rodízios acrescentados aos campos das peças que rodam, como no protótipo.
ROT.forEach(t => {
  if (!FIELDS[t].some(f => f[0] === 'rod')) {
    FIELDS[t].push(
      ['rod','Rodízios','sel',[['','Sem rodízios'],...Object.entries(RODS).filter(([k])=>k!=='tart'||t==='tambor'||t==='caixad').map(([k,v])=>[k,v.lab])]],
      ['nrod','Quantidade de rodízios','sel',[[4,'4'],[6,'6'],[8,'8']]],
    );
  }
});

// Pés de madeira ou de ferro (Hortiva).
COM_PES.forEach(t => FIELDS[t].push(
  ['pe','Pés','sel',[['','Sem pés'],['madeira','Pés de madeira'],['ferro','Pés de ferro (metalon)']]],
  ['peh','Altura dos pés (cm)','num'],
  ['pesm','Madeira dos pés','sel',Object.entries(PES_MADEIRA).map(([k,v])=>[k,v.rotulo])],
  ['pesf','Ferro dos pés','sel',Object.entries(PES_FERRO).map(([k,v])=>[k,v.rotulo])],
  ['pen','Quantidade de pés','sel',[['','Automática, pelo peso'],['4','4'],['6','6'],['8','8'],['10','10'],['12','12']]],
  ['perec','Da ponta até o pé (cm)','numo'],
));

export const CFG: Array<[string, string]> = [['rw','Cômodo: comprimento (cm)'],['rd','Cômodo: profundidade (cm)'],['rh','Cômodo: pé-direito (cm)'],['th','Tábua: comprimento (cm)'],['tw','Tábua: largura (cm)'],['tt','Tábua: espessura (cm)'],['ch','Caibro: comprimento (cm)'],['cs','Caibro: seção (cm)'],['pb','Cano: barra (cm)'],['ipw','Isopor: largura da placa (cm)'],['iph','Isopor: altura da placa (cm)'],['kerf','Corte da serra (mm)']];

/** Projeto de exemplo do protótipo. */
export const example = (): { cfg: Config; seq: number; sel: string; objs: Peca[] } => ({
  cfg: {rw:300,rd:200,rh:260,th:300,tw:30,tt:2.5,tp:35,ch:300,cs:5,cp:25,pb:600,pp:40,hp:8,kerf:3,ipw:100,iph:50,ipp:15} as Config,
  seq: 8,
  sel: 'o1',
  objs: ([
    {id:'o1',type:'caixa',...TYPES.caixa.d,x:20,z:10,y:0},
    {id:'o2',type:'bancada',...TYPES.bancada.d,name:'Bancada sobre o canteiro',L:170,W:60,H:120,nprat:0,x:10,z:0,y:0},
    {id:'o3',type:'tambor',...TYPES.tambor.d,x:220,z:20,y:0},
    {id:'o4',type:'jardim',...TYPES.jardim.d,x:235,z:0,y:100,H:140,n:5},
    {id:'o5',type:'cano',...TYPES.cano.d,name:'Retorno do jardim',de:'o4',para:'o3'},
    {id:'o6',type:'cano',...TYPES.cano.d,name:'Subida para o jardim',de:'o3',para:'o4',dm:20},
    {id:'o7',type:'bomba',...TYPES.bomba.d,name:'Bomba do tambor',em:'o3',vz:3000},
    {id:'o8',type:'luz',...TYPES.luz.d,name:'Luz da bancada',sobre:'o2',x:0,z:0,y:0},
  ] as Array<Record<string, any>>).map(o => ({ rot: 0, st: 1, ...o }) as unknown as Peca),
});
