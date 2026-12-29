/**
 * Peças que ficam dentro do aquário e do tanque de cimento (Hortiva, sem equivalente no protótipo):
 * areia, plantas aquáticas, tronco, toca, aquecedor e filtro de esponja. Só tabelas e contas simples;
 * a posição depende do recipiente e fica em `geometria.ts` e `posicionamento.ts`.
 */
import { conterTerra } from './bacia';
import type { Peca, TipoPeca } from './tipos';

export const DENTRO_DA_AGUA: TipoPeca[] = ['areia', 'plantagua', 'tronco', 'toca', 'aquecedor', 'esponja', 'sifao'];
/** Recipientes com água à vista, que recebem essas peças. */
export const COM_PEIXES: TipoPeca[] = ['aquario', 'tanque', 'bacia'];
/** O recipiente tem água à vista agora? A bacia com terra não tem. */
export const verificarAguaVista = (o: Peca | undefined): boolean => !!o && COM_PEIXES.includes(o.type) && !conterTerra(o);

export const ficaNaAgua = (o: Peca): boolean => DENTRO_DA_AGUA.includes(o.type);
/** Areia e lemna tomam o recipiente todo: não têm posição para arrastar. */
export const cobreTudo = (o: Peca): boolean => o.type === 'areia' || (o.type === 'plantagua' && o.especie === 'lemna');

/** Areias: rótulo e cor. */
export const AREIAS: Record<string, [string, string]> = { clara: ['Clara', '#dccba0'], natural: ['Natural, amarelada', '#c4a469'], escura: ['Escura', '#4c4640'] };

export interface Especie { nome: string; compra: string; alt: number; larg: number; cor: string; dica: string }
/** Plantas de pouca luz e fáceis de achar: altura e largura de uma muda, em cm. */
export const ESPECIES: Record<string, Especie> = {
  lemna: { nome: 'Lemna (boia)', compra: 'Lemna', alt: 1, larg: 0, cor: '#7fc241', dica: 'A lemna faz sombra, tira amônia e nitrato da água e serve de comida. Ela dobra em poucos dias: retire o excesso toda semana e deixe pelo menos metade da água aberta. Ela entope a entrada da bomba, então prefira o filtro de esponja.' },
  musgo: { nome: 'Musgo de java', compra: 'Musgo de java', alt: 7, larg: 14, cor: '#4f8a3a', dica: 'O musgo de java vive com pouca luz e esconde os filhotes. Amarre num tronco ou pedra com linha de algodão.' },
  anubia: { nome: 'Anúbia', compra: 'Anúbia', alt: 15, larg: 18, cor: '#2f6e35', dica: 'A anúbia vive na sombra e cresce devagar. Não enterre o rizoma: prenda num tronco ou pedra.' },
  samambaia: { nome: 'Samambaia de java', compra: 'Samambaia de java', alt: 22, larg: 20, cor: '#3f7f3c', dica: 'A samambaia de java vive com pouca luz. Não enterre o rizoma: prenda num tronco ou pedra.' },
  rabo: { nome: 'Rabo-de-raposa', compra: 'Rabo-de-raposa', alt: 40, larg: 14, cor: '#4e9a3f', dica: 'O rabo-de-raposa cresce rápido e tira muito nitrato da água. Pode ficar solto ou com a ponta presa na areia. Pode quando chegar na superfície.' },
  valisneria: { nome: 'Valisnéria', compra: 'Valisnéria', alt: 40, larg: 14, cor: '#6aa84a', dica: 'A valisnéria precisa de areia para enraizar (uns 3 cm ou mais) e de luz média. Espalha mudas sozinha.' },
};
export const especieDe = (o: Peca): Especie => ESPECIES[o.especie] ?? ESPECIES['anubia'];
export const mudasDe = (o: Peca): number => Math.min(9, Math.max(1, Math.round(+o.n || 1)));
/** Parte da superfície coberta pela lemna, de 0,05 a 1. */
export const cobertura = (o: Peca): number => Math.min(100, Math.max(5, +o.cob || 40)) / 100;

export interface Toca { nome: string; compra: string; w: number; h: number; kgPorL: number }
/** Tocas: largura e altura como fração do comprimento e o peso por litro do volume da caixa. */
export const TOCAS: Record<string, Toca> = {
  pedras: { nome: 'Pedras empilhadas', compra: 'Pedras de rio para toca', w: 0.75, h: 0.6, kgPorL: 1.3 },
  coco: { nome: 'Casca de coco', compra: 'Casca de coco furada', w: 0.9, h: 0.75, kgPorL: 0.15 },
  vaso: { nome: 'Vaso de barro deitado', compra: 'Vaso de barro sem verniz para toca', w: 0.8, h: 0.8, kgPorL: 0.5 },
  cano: { nome: 'Pedaço de cano de PVC', compra: 'Pedaço de cano de PVC para toca', w: 0.45, h: 0.45, kgPorL: 0.15 },
};
export const tocaDe = (o: Peca): Toca => TOCAS[o.tipo] ?? TOCAS['pedras'];

/** Aquecedores com termostato: [potência em W, comprimento em cm]. */
export const AQUECEDORES: number[][] = [[25, 16], [50, 20], [100, 25], [150, 28], [200, 31], [300, 35]];
export const comprimentoDoAquecedor = (o: Peca): number => (AQUECEDORES.find(a => a[0] >= (+o.W || 50)) ?? AQUECEDORES[AQUECEDORES.length - 1])[1];
/** Potência sugerida: perto de 1,2 W por litro, na medida que existe à venda. */
export const potenciaSugerida = (litros: number): number => (AQUECEDORES.find(a => a[0] >= litros * 1.2) ?? AQUECEDORES[AQUECEDORES.length - 1])[0];

/** Fração do dia em que o termostato deixa o aquecedor ligado (estimativa para dias frios) e potência do compressor de ar, em W. */
export const AQUECEDOR_LIGADO = 0.3;
export const COMPRESSOR_W = 3;
/** Areia seca espalhada, em kg por litro, e acima de quantos cm o fundo fica sem oxigênio. */
export const AREIA_KG_L = 1.5;
export const AREIA_ALTA = 5;
export const alturaDaAreia = (o: Peca): number => Math.max(0.5, +o.alt || 2);
