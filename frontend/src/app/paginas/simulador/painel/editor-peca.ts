import { PreferenciasService } from '../../../nucleo/servicos/preferencias.service';
import { ChangeDetectionStrategy, Component, signal, computed, inject } from '@angular/core';
import {
  ALLOW, MAX_ANDARES_DE_LAJOTA, medidasDaLajota, pesoDasLajotas, calcularMateriaisChurrasqueira, calcularPesoChurrasqueira, medirChurrasqueira, cobreTudo, conterTerra, verificarAguaVista, medirBacia, calcularLitrosBacia, especieDe, ficaNaAgua, litrosDeAreia, medidasNaAgua, CONT, FIELDS, ONDE, PLACE, andaresDoCanteiro, cargasDosAndares, nivelDoChuveiro, oQueRecebe, PREDEFINIDOS, PUMPS, RODS, ROT, ETAPAS_DE_STATUS, STATUS, TYPES, flat, fmt, furInfo, giravel, jw, levels, lista, aguaRetida, capacidadeDeVazao, cargaDaBase, cargasDosNiveis, COM_PES, EMPILHAVEIS, LIMITE_REPETIR, medidasDaMesa, VAI_SOBRE_BASE, infoDosPes, sobraNoApoio, temPes, litrosAteABorda, aquecimento, litrosDeCadaTanque, TARDE, medidasDoTanque, MOLDE_ISOPOR, minFlow, peso, pesoDaSementeira, pesoDoTanqueVazio, pumpOf, rodInfo,
  caberPesMeio, verificarDesmontavel, route, vol, lvIdx, type Peca, type Predefinido, type Projeto, type TipoPeca,
} from '../../../../dominio';
import { MaterialMesaComponent } from './material/material-mesa';
import { ResistenciaMesaComponent } from './resistencia/resistencia-mesa';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';

export interface OpcaoDoCampo { v: string; l: string; desab?: boolean }

export interface CampoDoEditor {
  k: string;
  l: string;
  /** num, numo, chk, sel (lista fixa) ou lista (peças do projeto, apoio e bomba). */
  t: 'num' | 'numo' | 'chk' | 'sel' | 'lista' | 'pump';
  valor: string;
  marcado: boolean;
  opcoes: OpcaoDoCampo[];
  placeholder: string;
  dica?: string;
}

/** Seção do editor e os campos dela, com o rótulo sem a unidade e a unidade à parte (sufixo no campo). */
export interface SecaoDoEditor { titulo: string; campos: Array<CampoDoEditor & { rotulo: string; unidade: string; medida: boolean }> }

const POSICAO = new Set(['apoio', 'x', 'y', 'z', 'rot', 'pos', 'parede', 'fix', 'teto', 'afast', 'dist', 'ry', 'saida', 'alt', 'nivel', 'tq', 'px', 'pz', 'giro']);
const PES = new Set(['pe', 'peh', 'pesm', 'pesf', 'pen', 'perec', 'rod', 'nrod']);
const LIGACOES = new Set(['de', 'para', 'em', 'host', 'sobre', 'cano', 'chuveiro', 'vaso', 'caixa', 'molde']);
/** Unidade no fim do rótulo, como "Comprimento (cm)"; "(0 a 4)" não é unidade. */
const UNIDADE = /\s*\(([A-Za-z/%°]{1,4})\)$/;

export function separarUnidade(rotulo: string): { rotulo: string; unidade: string } {
  const m = UNIDADE.exec(rotulo);
  return m ? { rotulo: rotulo.slice(0, m.index), unidade: m[1] } : { rotulo, unidade: '' };
}

export interface BotaoDoEditor { m: string; rotulo: string; aria?: string; perigo?: boolean; atalho?: string }
export interface DicaDoEditor { texto: string; erro?: boolean }

function descreverChurrasqueira(o: Peca): DicaDoEditor[] {
  const m = medirChurrasqueira(o), q = calcularMateriaisChurrasqueira(o), p = calcularPesoChurrasqueira(o);
  return [
    { texto: `Fica com ${fmt(m.L)} × ${fmt(m.W)} cm e ${fmt(m.H)} cm de altura, com a grelha a ${fmt(m.grelha)} cm do chão e ${fmt(m.grelha - m.piso)} cm acima do piso da brasa.` },
    { texto: `Leva uns ${q.tijolos} tijolos maciços de 5 × 9 × 19 cm, já com a perda. É uma estimativa, com juntas de 1 cm.` },
    { texto: `Pronta, pesa uns ${fmt(p.kg, 0)} kg, ou ${fmt(p.porM2, 0)} kg por m². Faça sobre contrapiso apoiado no chão; em laje ou varanda, só com um engenheiro.` },
    { texto: 'O tijolo comum gasta na parte da brasa e pode trincar com o tempo. O refratário dura mais ali. Confira na embalagem se a argamassa refratária aceita tijolo comum.' },
  ];
}

/** Texto do timer (timerInfo do protótipo). */
function infoDoTimer(S: Projeto, o: any): string {
  const pp: any = S.objs.find(x => x.id === o.cano), rt = pp && route(S, pp);
  if (!rt) return 'Escolha o cano que o timer vai controlar.';
  const cada = Math.max(1, +o.cada || 60), dura = Math.max(0, +o.dura || 0), n = Math.floor(1440 / cada), tot = n * dura;
  const base = `Liga ${n} ${n === 1 ? 'vez' : 'vezes'} por dia, ${fmt(tot, 0)} minutos no total.`;
  if (rt.needPump && rt.pump) {
    const v = pumpOf(rt.pump.vz)[0], l = v * dura / 60;
    return `${base} O timer liga a bomba de ${v} L/h, que manda uns ${fmt(l, 0)} litros em cada ciclo${rt.sh ? ' pelo chuveiro' : ''}.`;
  }
  if (rt.needPump) return `${base} Esse cano precisa de bomba, então coloque uma dentro de ${S.objs.find(x => x.id === pp.de)?.name || 'a peça de saída'} para o timer ligar.`;
  return `${base} Como nesse cano a água desce sozinha, o timer abre uma válvula solenoide no cano, que já entra na lista de compras.`;
}

/** Editor da peça selecionada: os campos de FIELDS, o status e os botões (renderEditor do protótipo). */
@Component({
  selector: 'app-editor-peca',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialMesaComponent, ResistenciaMesaComponent],
  templateUrl: './editor-peca.html',
})
export class EditorPecaComponent {
  private readonly preferencias = inject(PreferenciasService);
  protected readonly store = inject(ProjetoStore);
  protected readonly status = STATUS;
  protected readonly etapas = ETAPAS_DE_STATUS;
  /** Texto que a pessoa está digitando, para o campo não ser reescrito no meio da digitação. */
  private digitado = new Map<string, string>();
  private digitadoDe = '';

  protected readonly peca = computed<Peca | null>(() => {
    const id = this.store.selecionadaId();
    return this.store.normalizado().objs.find(o => o.id === id) ?? null;
  });

  protected readonly desmontavel = computed(() => { const o = this.peca(); return !!o && verificarDesmontavel(o); });

  protected readonly titulo = computed(() => { const o = this.peca(); return o ? TYPES[o.type].label : 'Peça'; });

  protected readonly tamanho = computed(() => {
    const o: any = this.peca(), pr: Predefinido | undefined = o ? PREDEFINIDOS[o.type as TipoPeca] : undefined;
    if (!pr) return null;
    return { opcoes: pr.lista.map((r: number[], i: number) => ({ v: String(i), l: pr.rotulo(r), marcado: +o.vol === r[0] })) };
  });

  protected readonly campos = computed<CampoDoEditor[]>(() => {
    const o: any = this.peca();
    if (!o) return [];
    const S = this.store.normalizado();
    const objs = S.objs as any[];
    const lst = (filtro: (x: any) => boolean, vazio: string): OpcaoDoCampo[] =>
      [{ v: '', l: vazio }, ...objs.filter(filtro).map(x => ({ v: x.id as string, l: x.name as string }))];
    return (FIELDS[o.type as TipoPeca] || [])
      .filter(f => o.type === 'mesa' && o.modelo !== 'pes' ? true : !temPes(o) ? !['peh', 'pesm', 'pesf', 'pen', 'perec'].includes(f[0]) : !['rod', 'nrod', o.pe === 'ferro' ? 'pesm' : 'pesf'].includes(f[0]))
      .filter(f => f[0] !== 'nrod' || (RODS[o.rod] && !RODS[o.rod].base))
      .filter(f => o.dob || !['hq', 'hl', 'hb'].includes(f[0]))
      .filter(f => o.type !== 'jardim' || ((f[0] !== 'col' || o.tipo === 'ripasc') && (f[0] !== 'n' || o.tipo !== 'ripas')
        && (jw(o) ? !['apoio', 'x', 'z', 'rot', 'rod', 'nrod'].includes(f[0]) : !['parede', 'pos'].includes(f[0]))))
      .filter(f => o.type !== 'caixa' || (andaresDoCanteiro(S, o).n
        ? !['cantos', 'tampa'].includes(f[0]) && (o.meio || !['mea', 'meb'].includes(f[0]))
        : !['vao', 'esa', 'esb', 'meio', 'mea', 'meb', 'furo', 'trava'].includes(f[0])))
      .filter(f => o.type !== 'tanque' || (f[0] === 'traco' ? o.massa !== 'leve' : f[0] === 'faixa' ? +o.ntq > 1 : f[0] === 'fborda' ? +o.ntq > 1 && +o.faixa > 0 : true))
      .filter(f => o.type !== 'bacia' || (f[0] === 'peixes' ? verificarAguaVista(o) && o.conteudo !== 'plantas' : !['horta', 'fruta'].includes(f[0]) || conterTerra(o)))
      .filter(f => o.type !== 'mesa' || !(o.modelo === 'pes' ? ['cav', 'montantes', 'maos', 'pesm', 'perec', 'rod', 'nrod'] : ['et', 'ntab', 'tenho', 'cor', 'quadro', 'recl', 'recw', 'pisa', 'pisam', 'pmeio']).includes(f[0]))
      // O que a pessoa já tem fica no quadro Material, ao lado do que falta.
      .filter(f => o.type !== 'mesa' || (f[0] !== 'tenho' && (f[0] !== 'pisam' || +o.pisa > 0)))
      .filter(f => f[0] !== 'pmeio' || caberPesMeio(o))
      .filter(f => !ficaNaAgua(o) || (f[0] === 'tq' ? !cobreTudo(o) && +(objs.find(x => x.id === o.em)?.ntq) > 1
        : o.type !== 'plantagua' || (cobreTudo(o) ? !['n', 'alt', 'px', 'pz'].includes(f[0]) : f[0] !== 'cob')))
      .filter(f => o.type !== 'vaso' || o.formato !== 'pet' || !['D', 'A', 'mat'].includes(f[0]))
      .filter(f => o.type !== 'luz' || ((o.fix === 'andar' || !['nivel', 'afast'].includes(f[0])) && (o.fix === 'estaca' || f[0] !== 'estaca')))
      .filter(f => o.type !== 'arco' || f[0] !== 'nivel' || andaresDoCanteiro(S, objs.find(x => x.id === o.host) ?? o).n > 0)
      .filter(f => o.type !== 'chuveiro' || f[0] !== 'nivel'
        || !!nivelDoChuveiro(S, o, objs.find(x => x.id === objs.find(c => c.id === o.cano)?.para)))
      .filter(f => o.type !== 'chuveiro' || (o.forma === 'furado' ? f[0] !== 'diam' : !['comp', 'esp', 'furo'].includes(f[0])))
      .map(([k, l, t, opts]): CampoDoEditor => {
        const v = o[k];
        const c: CampoDoEditor = { k, l, t: 'num', valor: v === undefined || v === null ? '' : String(v), marcado: !!v, opcoes: [], placeholder: '' };
        if (t === 'numo') {
          const rt = o.type === 'cano' && route(S, o);
          c.t = 'numo';
          c.placeholder = k === 'reg' ? '100, todo aberto' : k === 'espf' ? 'a da parede' : k === 'fd' ? 'sem medir, uns 75% da boca' : k === 'pisa' ? 'sem, travessa a 15 cm' : k === 'recl' ? 'automático, 5' : k === 'recw' ? 'automático, 1' : k === 'alt' && o.type === 'plantagua' ? `da espécie, ${especieDe(o).alt}` : k === 'perec' ? `automático, ${fmt(o.type === 'mesa' ? medidasDaMesa(S, { ...o, perec: '' }).recuo : infoDosPes(S, o)?.arranjo.recuo ?? 0, 0)}` : rt ? 'automático, ' + fmt(rt.auto, 0) : 'automático';
        } else if (t === 'chk') c.t = 'chk';
        else if (t === 'sel') { c.t = 'sel'; c.opcoes = (opts as any[][]).map(([a, b]) => ({ v: String(a), l: String(b) })); c.valor = String(v ?? ''); }
        else if (t === 'obj') { c.t = 'lista'; c.opcoes = lst(x => PLACE.includes(x.type), 'Escolha'); }
        else if (t === 'aquario') { c.t = 'lista'; c.opcoes = lst(verificarAguaVista, 'Escolha'); }
        else if (t === 'cont') { c.t = 'lista'; c.opcoes = lst(x => CONT.includes(x.type) && !conterTerra(x), 'Escolha'); }
        else if (t === 'molde') { c.t = 'lista'; c.opcoes = lst(x => x.type === 'caixa', 'Tábuas novas'); c.opcoes.splice(1, 0, { v: MOLDE_ISOPOR.valor, l: 'Placas de isopor, retiradas depois' }); }
        else if (t === 'host') { c.t = 'lista'; c.opcoes = lst(x => x.type === 'caixa' || x.type === 'bancada', 'Escolha'); }
        else if (t === 'pipe') { c.t = 'lista'; c.opcoes = lst(x => x.type === 'cano', 'Escolha'); }
        else if (t === 'sobre') { c.t = 'lista'; c.opcoes = lst(x => PLACE.includes(x.type), 'Nenhuma, posição livre'); }
        else if (t === 'apoio') {
          c.t = 'lista';
          const sup = o.apoio && objs.find(x => x.id === o.apoio);
          c.valor = o.apoio ? `${o.apoio}:${sup ? lvIdx(S, o, sup) : 0}` : '';
          c.opcoes = [{ v: '', l: 'Chão' }];
          objs.filter(x => PLACE.includes(x.type) && x !== o && x.apoio !== o.id).forEach(x => {
            const L = levels(S, x);
            L.forEach((lv, i) => c.opcoes.push({ v: `${x.id}:${i}`, l: x.name + (L.length > 1 ? ' (' + lv.lab + ')' : '') }));
          });
        } else if (t === 'pump') {
          const h = objs.find(x => x.id === o.em), mf = h ? minFlow(h) : 0;
          c.t = 'pump';
          c.valor = String(+v);
          c.opcoes = PUMPS.map(p => ({ v: String(p[0]), l: `${p[0]} L/h, sobe ${fmt(p[1])} m, ${p[2]} W${p[0] < mf ? ' (fraca)' : ''}`, desab: p[0] < mf }));
          if (h) c.dica = `${h.name} tem uns ${fmt(vol(h), 0)} L, então a vazão mínima é ${fmt(mf, 0)} L/h.`;
        }
        return c;
      });
  });

  protected readonly dicas = computed<DicaDoEditor[]>(() => {
    const o: any = this.peca();
    if (!o) return [];
    const S = this.store.normalizado(), objs = S.objs as any[], out: DicaDoEditor[] = [];
    const porId = (id: string): any => objs.find(x => x.id === id);
    if (o.type === 'timer') out.push({ texto: infoDoTimer(S, o) });
    if (o.type === 'chuveiro' && o.forma === 'furado') {
      const f = furInfo(S, o), n = Math.max(1, Math.floor(f.L / Math.max(2, +o.esp || 10)));
      out.push({ texto: `Cano de ${f.dm} mm com ${fmt(f.L, 0)} cm, fechado nas duas pontas, com ${n} furos de ${+o.furo || 3} mm, um a cada ${+o.esp || 10} cm. A água chega pelo meio, num tê.` });
    }
    if (o.type === 'cano' && route(S, o)) {
      out.push({ texto: 'No 3D, arraste as bolinhas do cano: azul é a saída, amarela é a curva e verde é a chegada. A seta branca acima da curva muda a altura do trecho deitado: arraste para cima ou para baixo.' });
    }
    if (o.type === 'cano' && !route(S, o)) {
      out.push({
        erro: true,
        texto: !porId(o.de) && !porId(o.para) ? 'Este cano não aparece no desenho porque não tem saída nem chegada. Escolha as duas acima ou exclua o cano.'
          : !porId(o.para) ? 'Este cano não aparece no desenho porque falta a chegada. Escolha em "Chega por cima de" ou exclua o cano, se ele sobrou.'
            : !porId(o.de) ? 'Este cano não aparece no desenho porque falta a saída. Escolha em "Sai de" ou exclua o cano.'
              : 'A saída e a chegada são a mesma peça. Escolha peças diferentes.',
      });
    }
    if (o.type === 'sementeira') {
      const q = capacidadeDeVazao(o);
      if (o.recheio === 'partes') out.push({ texto: 'A água entra na manta, passa por baixo da primeira divisória e por cima da segunda, e desce pelo cano em pé da mídia biológica. Lave a manta toda semana.' });
      out.push({ texto: `Segura uns ${fmt(aguaRetida(o), 0)} L de água e pesa uns ${fmt(pesoDaSementeira(o), 0)} kg molhada.${isFinite(q) ? ` O recheio deixa passar uns ${fmt(q, 0)} L/h.` : ''}` });
      if (o.recheio !== 'partes') out.push({ texto: 'Sem cano de saída, a água pinga pelo fundo na bandeja ou no tanque de baixo. Lado a lado, ligue um cano de uma bandeja à outra.' });
    }
    if (vol(o) > 0 && ['aquario', 'caixad', 'tambor'].includes(o.type)) {
      // Com tamanho de fábrica vale o volume nominal; com medidas digitadas, a conta cheia até a borda.
      out.push({ texto: `Cabem uns ${fmt(vol(o), 0)} L${o.vol ? ', o volume de fábrica' : o.type === 'aquario' ? ' até a borda, com as medidas por dentro' : ' com as medidas digitadas'}.` });
    }
    if (o.type === 'bacia') {
      const m = medirBacia(o), cheia = calcularLitrosBacia(m, m.cheio);
      out.push({ texto: `Cabem uns ${fmt(calcularLitrosBacia(m, m.H), 0)} L até a borda e ${fmt(cheia, 0)} L${conterTerra(o) ? ' de terra' : ''} com a folga. Assim pesa uns ${fmt(peso(S, o), 0)} kg. É uma estimativa: meça o fundo quando tiver a bacia em mãos.` });
    }
    if (o.type === 'lajota') {
      const m = medidasDaLajota(o);
      out.push({ texto: `São ${m.total} lajotas: ${m.nx} × ${m.nz} por andar, em ${m.andares} ${m.andares === 1 ? 'andar' : 'andares'}. A base fica com ${fmt(m.H)} cm de altura e pesa uns ${fmt(pesoDasLajotas(o), 0)} kg.` });
      out.push({ texto: 'Ponha isopor ou EVA entre a lajota e o fundo da peça de cima, para apoiar por igual.' });
    }
    if (o.type === 'churrasqueira') out.push(...descreverChurrasqueira(o));
    if (ficaNaAgua(o)) {
      const D: Record<string, string> = {
        areia: 'De 1 a 3 cm bastam. Camada fina junta menos sujeira e é mais fácil de limpar com o sifão.',
        plantagua: `${especieDe(o).dica} A planta quase não esfria a água: ela ajuda fazendo sombra.`,
        tronco: 'Deixe de molho ou ferva antes. O tronco solta uma cor de chá e pode baixar um pouco o pH.',
        toca: 'Esconderijo deixa o peixe mais calmo e salva filhotes. Deixe a entrada larga o bastante para ele virar.',
        aquecedor: `Ele só segura o mínimo: liga abaixo de ${fmt(+o.temp || 25)} °C e desliga ao chegar. No calor, ele não esfria a água. Use tomada com DR.`,
        sifao: 'Tira o cocô e o resto de comida do fundo, sem motor: a água desce sozinha para o balde, que fica mais baixo. Toque no balde e arraste para pôr onde quiser no chão. Ligue "Animar" para ver a sujeira subindo. Ele é usado uma vez por semana e depois guardado.',
        esponja: 'Filtra e põe ar na água, sem sugar filhote nem entupir com a lemna. Precisa de um compressor de ar fora da água.',
      };
      out.push({ texto: D[o.type] });
      if (o.type === 'areia') out.push({ texto: `Leva uns ${fmt(litrosDeAreia(S, o), 1)} L de areia, uns ${fmt(peso(S, o), 0)} kg.` });
      if (o.type === 'aquecedor' && medidasNaAgua(S, o).deitado) out.push({ texto: 'Falta altura de água para ele ficar em pé, então ele aparece deitado. Compre um que possa ficar todo dentro da água.' });
    }
    if (o.type === 'tanque') {
      const g = (v: number): string => fmt(Math.max(1, Math.round(v)), 0), sobe = aquecimento(o), i = TARDE.isopor;
      if (sobe > 0) out.push({ texto: `Calor: numa tarde quente (${TARDE.horas} horas com o ar ${TARDE.ar} °C acima da água), a água sobe uns ${g(sobe)} °C na sombra e uns ${g(aquecimento(o, { sol: 1 }))} °C com sol direto. `
        + `Com isopor de ${i} cm por fora, sobe uns ${g(aquecimento(o, { isopor: i }))} °C na sombra; com o isopor e um sombrite de 70%, uns ${g(aquecimento(o, { isopor: i, sol: TARDE.sombrite }))} °C no sol. É uma estimativa: meça com termômetro.` });
      out.push({ texto: `Cabem uns ${fmt(litrosAteABorda(o), 0)} L até a borda e ${fmt(vol(o), 0)} L com a folga. Vazio pesa uns ${fmt(pesoDoTanqueVazio(o), 0)} kg.` });
      const n = medidasDoTanque(o).n;
      if (n > 1) out.push({ texto: `São ${n} tanques de uns ${fmt(litrosDeCadaTanque(o), 0)} L cada. A água não passa de um para o outro: cada um precisa do próprio filtro. A bomba e a vazão mínima daqui contam o bloco inteiro.` });
      out.push({ texto: 'Espere uns 28 dias de cura, impermeabilize com produto atóxico, troque a água algumas vezes e meça o pH antes de colocar os peixes.' });
      if (o.molde && porId(o.molde)?.cantos) out.push({ texto: 'Os sarrafos dos cantos do canteiro deixam marcas na massa. Tire-os antes de moldar.' });
    }
    const pes = infoDosPes(S, o);
    if (pes) {
      const { arranjo: a, perfil, kg, capacidade, ok } = pes;
      out.push({
        ...(ok ? {} : { erro: true }),
        texto: `Base de ${perfil.material}: ${a.pares * 2} pés de ${fmt(perfil.a)} × ${fmt(perfil.a)} cm, a ${fmt(a.recuo, 0)} cm de cada ponta e com ${fmt(a.vao, 0)} cm entre eles. Leva uns ${fmt(kg, 0)} kg e aguenta uns ${fmt(capacidade, 0)} kg${ok ? '.' : ': reforce antes de montar.'} É uma estimativa, com a carga parada e espalhada.`,
      });
    }
    const propria = cargaDaBase(S, o) ?? (o.type === 'mesa' ? cargasDosNiveis(S, o)[0] : null);
    if (propria) out.push({ ...(propria.ok ? {} : { erro: true }), texto: `Aguenta uns ${fmt(propria.capacidade, 0)} kg em cima, espalhados, e recebe agora uns ${fmt(propria.kg, 0)} kg. É uma estimativa: confira com quem vende e teste antes.` });
    const sobra = COM_PES.includes(o.type) || ['sementeira', 'caixa', 'tampo', 'bacia'].includes(o.type) ? sobraNoApoio(S, o) : null;
    if (sobra) {
      const maior = Math.max(sobra.esq, sobra.dir, sobra.tras, sobra.frente), nome = sobra.nome, carga = cargasDosNiveis(S, sobra.apoios[0]).find(n => n.pecas.some(x => x.id === o.id));
      out.push({
        ...(sobra.ok ? {} : { erro: true }),
        texto: (maior ? `Passa da borda de ${nome}: ${[['esquerda', sobra.esq], ['direita', sobra.dir], ['fundo', sobra.tras], ['frente', sobra.frente]].filter(x => +x[1] > 0).map(x => `${fmt(+x[1])} cm (${x[0]})`).join(', ')}. ` : `Cabe inteiro em cima de ${nome}. `)
          + (o.type === 'aquario' ? 'O vidro não pode passar da borda.' : o.type === 'bacia' ? `A conta é do fundo da bacia, que precisa ficar todo apoiado: pelo menos ${fmt(Math.ceil(sobra.minimoX))} × ${fmt(Math.ceil(sobra.minimoZ))} cm.` : `Pode passar até ${fmt(Math.floor(sobra.limiteX))} cm de cada lado e ${fmt(Math.floor(sobra.limiteZ))} cm na frente e no fundo; o apoio mínimo é de ${fmt(Math.ceil(sobra.minimoX))} × ${fmt(Math.ceil(sobra.minimoZ))} cm.`),
      });
      if (carga) out.push({ ...(carga.ok ? {} : { erro: true }), texto: `${nome} leva uns ${fmt(carga.kg, 0)} kg nesse nível e aguenta uns ${fmt(carga.capacidade, 0)} kg${carga.ok ? '.' : ': reforce ou tire peso.'}` });
    }
    if (ROT.includes(o.type)) {
      const kg = peso(S, o), ri = rodInfo(S, o);
      out.push({
        texto: `Peso cheio estimado: ${fmt(kg, 0)} kg${objs.some(x => x.apoio === o.id) ? ', contando o que está em cima' : ''}.`
          + (ri ? (ri.r.base ? ` O carrinho aguenta ${ri.r.kg} kg${ri.ok ? ', então está bom.' : ', então não aguenta.'}`
            : ` Cada rodízio carrega uns ${fmt(ri.per, 0)} kg e o escolhido aguenta ${ri.r.kg} kg${ri.ok ? ', então está bom.' : ', então não aguenta.'}`)
            + (o.type === 'aquario' ? ' Mova o aquário só vazio, porque o vidro pode trincar com a torção da base.' : '') : ''),
      });
    }
    const cargas = o.type === 'caixa' ? cargasDosAndares(S, o) : [];
    if (cargas.length) {
      out.push({
        texto: 'Carga dos andares (estimativa, com a carga espalhada): '
          + cargas.map(c => `andar ${c.andar} com ${fmt(c.kg, 0)} de ${fmt(c.capacidade, 0)} kg${c.ok ? '' : ' (passou)'}`).join('; ') + '.',
        ...(cargas.some(c => !c.ok) ? { erro: true } : {}),
      });
    }
    const al = ALLOW[o.type as TipoPeca];
    if (al) {
      out.push({
        texto: `Pode ficar ${lista(al.fica.map(k => ONDE[k]))}.`
          + (oQueRecebe(S, o).length ? ' Recebe: ' + lista(oQueRecebe(S, o).map(t => ((TYPES as any)[t]?.label || 'cano com furos').toLowerCase())) + '.' : ''),
      });
    }
    return out;
  });

  protected readonly botoes = computed<{ acoes: BotaoDoEditor[]; rodape: BotaoDoEditor[] }>(() => {
    const o: any = this.peca();
    if (!o) return { acoes: [], rodape: [] };
    const S = this.store.normalizado(), b: BotaoDoEditor[] = [];
    if (o.type === 'cano') b.push({ m: 'pick-de', rotulo: 'Tocar na saída no 3D' }, { m: 'pick-para', rotulo: 'Tocar na chegada no 3D' });
    else if (PLACE.includes(o.type)) b.push({ m: 'pipe', rotulo: 'Ligar um cano daqui' });
    if (COM_PES.includes(o.type) && !o.apoio) b.push({ m: 'embaixo', rotulo: 'Pôr sobre uma bancada nova' });
    if (VAI_SOBRE_BASE.includes(o.type) && !o.apoio) {
      if (o.type !== 'tampo') b.push({ m: 'base:mesa', rotulo: 'Pôr sobre uma mesa' });
      b.push({ m: 'base:caixote', rotulo: 'Pôr sobre caixotes' }, { m: 'base:palete', rotulo: 'Pôr sobre paletes' });
    }
    const sup: any = o.apoio && S.objs.find(x => x.id === o.apoio);
    if (sup && levels(S, sup).length > 1) b.push({ m: 'lv+', rotulo: 'Nível acima' }, { m: 'lv-', rotulo: 'Nível abaixo' });
    if (o.type === 'isopor') {
      b.push({ m: '-x', rotulo: '←', aria: 'Mover para trás ao longo' }, { m: '+x', rotulo: '→', aria: 'Mover para a frente ao longo' },
        { m: '+y', rotulo: 'Subir', aria: 'Subir a placa' }, { m: '-y', rotulo: 'Descer', aria: 'Descer a placa' }, { m: 'full', rotulo: 'Cobrir tudo' });
      if (!flat(o)) b.push({ m: 'isocut', rotulo: 'Recortar em volta das peças' });
    } else if (ficaNaAgua(o)) {
      if (!cobreTudo(o)) b.push({ m: '-x', rotulo: '←', aria: 'Mover para a esquerda' }, { m: '+x', rotulo: '→', aria: 'Mover para a direita' },
        { m: '-z', rotulo: '↑', aria: 'Mover para o fundo' }, { m: '+z', rotulo: '↓', aria: 'Mover para a frente' });
    } else if (PLACE.includes(o.type) || (o.type === 'luz' && !o.sobre && o.fix !== 'parede')) {
      b.push({ m: '-x', rotulo: '←', aria: 'Mover para a esquerda' }, { m: '+x', rotulo: '→', aria: 'Mover para a direita' },
        { m: '-z', rotulo: '↑', aria: 'Mover para o fundo' }, { m: '+z', rotulo: '↓', aria: 'Mover para a frente' },
        { m: '+y', rotulo: 'Subir', aria: 'Subir a peça' }, { m: '-y', rotulo: 'Descer', aria: 'Descer a peça' });
      if (giravel(o)) b.push({ m: 'rot', rotulo: 'Girar' });
    }
    return { acoes: b, rodape: [{ m: 'dup', rotulo: 'Duplicar' }, { m: 'del', rotulo: 'Excluir', perigo: true, atalho: 'Delete' }] };
  });

  /** Valor mostrado: enquanto a pessoa digita, mantém o texto dela (o protótipo não redesenha o campo). */
  protected valorDe(c: CampoDoEditor): string {
    const id = this.store.selecionadaId() ?? '';
    if (id !== this.digitadoDe) { this.digitado.clear(); this.digitadoDe = id; }
    return this.digitado.get(c.k) ?? c.valor;
  }

  protected aoDigitar(c: CampoDoEditor, ev: Event): void {
    const el = ev.target as HTMLInputElement;
    const id = this.store.selecionadaId();
    if (!id) return;
    this.digitado.set(c.k, el.value);
    this.marcarValidade(c, el, POSICAO.has(c.k) || LIGACOES.has(c.k) ? false : true);
    this.store.alterarCampo(id, c.k, el.value, el.type === 'number' ? 'number' : 'texto');
  }

  protected aoDigitarNome(ev: Event): void {
    const id = this.store.selecionadaId();
    if (id) this.store.alterarCampo(id, 'name', (ev.target as HTMLInputElement).value, 'texto');
  }

  protected aoEscolher(c: CampoDoEditor, ev: Event): void {
    const el = ev.target as HTMLSelectElement;
    const id = this.store.selecionadaId();
    if (!id) return;
    this.digitado.delete(c.k);
    this.store.alterarCampo(id, c.k, el.value, 'texto');
  }

  protected aoMarcar(c: CampoDoEditor, ev: Event): void {
    const id = this.store.selecionadaId();
    if (id) this.store.alterarCampo(id, c.k, (ev.target as HTMLInputElement).checked, 'checkbox');
  }

  protected aoSairDoCampo(c: CampoDoEditor): void {
    this.digitado.delete(c.k);
    // Ao sair, o campo volta a mostrar o valor guardado: a marca de inválido sai junto.
    if (this.invalidos().has(c.k)) { const s = new Set(this.invalidos()); s.delete(c.k); this.invalidos.set(s); }
  }

  protected aoEscolherTamanho(ev: Event): void {
    const id = this.store.selecionadaId();
    if (id) this.store.alterarTamanho(id, (ev.target as HTMLSelectElement).value);
  }

  protected aoMudarStatus(ev: Event): void {
    const id = this.store.selecionadaId();
    if (id) this.store.alterarStatus(id, (ev.target as HTMLSelectElement).value);
  }

  /** Campos agrupados em Medidas, Posição e Ligações (a ordem dentro de cada seção é a do protótipo). */
  protected readonly secoes = computed<SecaoDoEditor[]>(() => {
    const comPes = COM_PES.includes(this.peca()?.type as TipoPeca), g: Record<string, SecaoDoEditor['campos']> = { Medidas: [], 'Pés e rodízios': [], 'Posição': [], 'Ligações': [] };
    for (const c of this.campos()) {
      const s = c.k === 'alt' && ficaNaAgua(this.peca()!) ? 'Medidas' : comPes && PES.has(c.k) ? 'Pés e rodízios' : LIGACOES.has(c.k) ? 'Ligações' : POSICAO.has(c.k) ? 'Posição' : 'Medidas';
      g[s].push({ ...c, ...separarUnidade(c.l), medida: s === 'Medidas' || s === 'Pés e rodízios' });
    }
    return Object.entries(g).filter(([, cs]) => cs.length).map(([titulo, campos]) => ({ titulo, campos }));
  });

  /** Campos com valor inválido enquanto a pessoa digita (vazio num campo obrigatório ou medida negativa). */
  protected readonly invalidos = signal<ReadonlySet<string>>(new Set());

  private marcarValidade(c: CampoDoEditor, el: HTMLInputElement, medida: boolean): void {
    const v = el.value, ruim = el.validity?.badInput || (c.t === 'num' && v.trim() === '') || (medida && v !== '' && +v < 0);
    const s = new Set(this.invalidos());
    if (ruim) s.add(c.k); else s.delete(c.k);
    this.invalidos.set(s);
  }

  /** Repetir palete ou caixote: quantos lado a lado e quantos andares, contando o próprio. */
  /** Controle "Pôr sobre lajotas": aparece na peça solta e na que já está em cima de lajotas. */
  protected readonly lajotas = computed<{ andares: number; max: number; tem: boolean } | null>(() => {
    const o = this.peca();
    if (!o || !VAI_SOBRE_BASE.includes(o.type)) return null;
    const s = o.apoio ? this.store.normalizado().objs.find(x => x.id === o.apoio) : undefined;
    if (o.apoio && s?.type !== 'lajota') return null;
    return { andares: s ? medidasDaLajota(s).andares : 2, max: MAX_ANDARES_DE_LAJOTA, tem: !!s };
  });

  protected porSobreLajotas(andares: string): void {
    const o = this.peca();
    if (o) this.store.acaoDoEditor(o.id, `base:lajota:${Math.max(1, Math.round(+andares) || 1)}`);
  }

  protected readonly repete = computed(() => EMPILHAVEIS.includes(this.peca()?.type as TipoPeca));
  protected readonly limites = LIMITE_REPETIR;
  protected repetir(colunas: string, andares: string): void { const id = this.store.selecionadaId(); if (id) this.store.repetirPeca(id, +colunas, +andares); }

  /** Passo dos botões de mover, em cm. */
  protected readonly passo = signal(this.preferencias.tela().passo);
  protected mudarPasso(p: number): void { this.passo.set(p); this.preferencias.lembrar({ passo: p }); }
  protected readonly passos = [1, 5, 10, 25];
  protected readonly temMover = computed(() => this.botoes().acoes.some(b => /^[+-][xyz]$/.test(b.m)));

  protected acao(m: string): void {
    const id = this.store.selecionadaId();
    if (id) this.store.acaoDoEditor(id, m, /^[+-][xyz]$/.test(m) ? this.passo() : 5);
  }
}
