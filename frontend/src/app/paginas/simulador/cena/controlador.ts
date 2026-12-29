/**
 * Controlador da cena: junta o Palco (desenho) com o ponteiro (seleção, arraste, menus, modo de escolha).
 * Mantém o rascunho do arraste (cópia do projeto que só existe durante o gesto) e emite UM `alterar` no fim.
 * Roda fora da zona do Angular e volta a ela só para emitir eventos.
 */
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Intersection, Material, Mesh } from 'three';
import { tocouNoBalde, calcular, cobreTudo, verificarAguaVista, CONT, ficaNaAgua, flat, PLACE, porId } from '../../../../dominio';
import type { Peca, Projeto, Resultado } from '../../../../dominio';
import {
  alcaTocada, ehMovivel, alternarGiro, gradeDasTeclas, iniciarGiro, moverGiro, iniciarArrasteCano, iniciarArrastePeca, moverCano, moverPeca, patchDoArraste,
  type EstadoArraste, type Raio,
} from './arraste';
import type { VisualArraste, Vet } from './descricao';
import type { EventoCena, VistaDaCamera, ModoEscolha, OpcoesDaCena } from './eventos';
import { instalarGanchoSeAtivo } from './gancho-e2e';
import { Palco, type EstadoDeCena } from './palco';
import { superficieNoRaio, type NomeDaVista } from './superficie';

export interface Entradas {
  resultado: Resultado;
  selId: string | null;
  opcoes: OpcoesDaCena;
  escolha: ModoEscolha | null;
}

interface Arraste {
  peca: Peca;
  st: EstadoArraste;
  iniciado: boolean;
}

const TOQUE_LONGO_MS = 550;
/** O anel do toque longo aparece depois deste tempo, para não piscar num toque comum. */
const ANEL_APOS_MS = 200;
const LIMITE_TOQUE_PX = 5;
/** Com o dedo, o limite entre toque e arraste é maior. */
const LIMITE_DEDO_PX = 10;
const DUPLO_CLIQUE_MS = 350;
const LIMITE_TOQUE_LONGO_PX = 8;
const QUADROS_DE_QUEDA = 6;
const ALTURA_FLUTUANDO = 20;

/** Dica mostrada sobre cada alça do cano. */
export const NOMES_DAS_ALCAS = {
  a: 'Saída do cano (arraste)', w: 'Curva do cano (arraste para os lados)', b: 'Chegada do cano (arraste)',
  y: 'Altura da curva (arraste para cima ou para baixo)',
  g: 'Girar a peça (arraste em volta ou toque para girar 90°)',
} as const;

/** Alcance do dedo em volta do toque, em px; faixa da borda, que faz a vista andar durante o arraste de uma peça, e quanto ela anda por quadro. */
const DEDO_PX = 24, BORDA_PX = 44, PASSO_NA_BORDA_PX = 7;

interface BotaoDireito { x: number; y: number; solto: boolean; puxou: boolean; menu: boolean }

export class ControladorCena {
  private readonly palco: Palco;
  private readonly raycaster = new Raycaster();
  private readonly pt = new Vector3();
  private entradas: Entradas | null = null;

  private rascunho: { base: Resultado; projeto: Projeto; res: Resultado } | null = null;
  private viz: VisualArraste | null = null;
  private elevacao: { id: string; lift: number } | null = null;
  private arraste: Arraste | null = null;
  private abaixo: [number, number] | null = null;
  /** Botão direito do mouse apertado: puxar mexe na vista e o clique parado abre o menu. */
  private direito: BotaoDireito | null = null;
  private toqueNoVazio = false;
  /** Distância entre o dedo e o ponto da peça que ele pegou por aproximação, para a peça não pular ao arrastar. */
  private desvio: [number, number] = [0, 0];
  private toqueLongo: { x: number; y: number; t: ReturnType<typeof setTimeout>; disparou: boolean } | null = null;
  private pendente: { x: number; y: number } | null = null;
  private recuo: ReturnType<typeof setTimeout> | null = null;
  private precisaEnquadrar = true;
  private removerGancho: (() => void) | null = null;
  /** Limite entre toque e arraste do gesto atual (5 px no mouse, 10 px no dedo). */
  private limite = LIMITE_TOQUE_PX;
  /** Peça selecionada antes do clique e a peça acertada nele (para passar à peça de trás). */
  private selAntes: string | null = null;
  private idPressionado: string | null = null;
  private passagemPendente: { x: number; y: number } | null = null;
  /** Último toque sem arraste, para reconhecer o duplo clique (que foca a peça em vez de passar para a de trás). */
  private ultimoToque: { t: number; x: number; y: number } | null = null;
  private troca: ReturnType<typeof setTimeout> | null = null;
  /** Toque numa peça ainda não selecionada: seleciona ao soltar, e o dedo arrastando gira a câmera. */
  private selecionarAoSoltar: string | null = null;
  private readonly anel: HTMLDivElement;
  private anelT: ReturnType<typeof setTimeout> | null = null;

  constructor(
    host: HTMLElement,
    private readonly emitir: (e: EventoCena) => void,
    fora: <T>(fn: () => T) => T,
    private readonly dentro: <T>(fn: () => T) => T,
  ) {
    this.palco = new Palco(host, fora, vista => this.dentro(() => this.emitir({ tipo: 'vista', vista })));
    const cv = this.palco.tela;
    this.anel = document.createElement('div');
    this.anel.className = 'anel-toque';
    this.anel.setAttribute('aria-hidden', 'true');
    host.appendChild(this.anel);
    cv.addEventListener('pointerleave', this.aoSair);
    // Captura: roda antes do OrbitControls, que precisa já estar desligado quando começa um arraste.
    cv.addEventListener('pointerdown', this.aoPressionar, { capture: true });
    // Captura: o zoom precisa saber até onde pode ir antes de o OrbitControls andar.
    cv.addEventListener('wheel', this.rolarZoom, { capture: true, passive: true });
    cv.addEventListener('pointermove', this.aoMover);
    cv.addEventListener('pointerup', this.aoSoltar);
    cv.addEventListener('pointercancel', this.aoCancelar);
    cv.addEventListener('contextmenu', this.aoMenuDoNavegador);
    // Só publica algo quando o Playwright liga a chave de teste (ver gancho-e2e.ts).
    this.removerGancho = instalarGanchoSeAtivo(globalThis, {
      camera: this.palco.camera, tela: cv, raiz: this.palco.grp, resultado: () => this.entradas?.resultado ?? null,
    });
  }

  // ---- entradas --------------------------------------------------------------------------------

  atualizar(e: Entradas): void {
    this.entradas = e;
    this.palco.umDedoGira(!!e.opcoes.girarComUmDedo);
    // Chegou um resultado novo (a store aplicou o `alterar`): o rascunho cumpriu o papel.
    if (!this.arraste && this.rascunho && e.resultado !== this.rascunho.base) this.descartarRascunho();
    this.redesenhar();
  }

  /** Enquadra o cômodo ou volta à câmera guardada. */
  enquadrar(vista: VistaDaCamera | null = null): void {
    this.precisaEnquadrar = false;
    if (vista) this.palco.irPara(vista); else this.palco.vista('iso');
  }

  vista(v: NomeDaVista): void { this.palco.vista(v); }

  /** Leva a câmera até a peça e pisca o realce (seleção pela lista, por um aviso ou peça nova). */
  focar(id: string): void { this.palco.focar(id); }

  destruir(): void {
    const cv = this.palco.tela;
    cv.removeEventListener('pointerdown', this.aoPressionar, { capture: true });
    cv.removeEventListener('wheel', this.rolarZoom, { capture: true });
    cv.removeEventListener('pointermove', this.aoMover);
    cv.removeEventListener('pointerup', this.aoSoltar);
    cv.removeEventListener('pointercancel', this.aoCancelar);
    cv.removeEventListener('contextmenu', this.aoMenuDoNavegador);
    cv.removeEventListener('pointerleave', this.aoSair);
    this.esconderAnel();
    this.anel.remove();
    this.removerGancho?.();
    this.pararToqueLongo();
    if (this.recuo) clearTimeout(this.recuo);
    if (this.troca) clearTimeout(this.troca);
    this.palco.destruir();
  }

  // ---- desenho ---------------------------------------------------------------------------------

  private get resultadoAtual(): Resultado { return this.rascunho?.res ?? this.entradas!.resultado; }
  private get contexto(): Projeto { return this.resultadoAtual.projeto; }
  private porId(id: unknown): Peca | undefined { return porId(this.contexto, id); }

  private redesenhar(): void {
    const e = this.entradas;
    if (!e) return;
    const estado: EstadoDeCena = {
      resultado: this.resultadoAtual, selId: e.selId, opcoes: e.opcoes, viz: this.viz, escolha: e.escolha, elevacao: this.elevacao,
      arrastando: !!this.arraste?.iniciado,
    };
    const enquadrar = this.precisaEnquadrar;
    this.precisaEnquadrar = false;
    this.palco.reconstruir(estado, enquadrar);
  }

  private descartarRascunho(): void {
    this.rascunho = null;
    this.viz = null;
  }

  // ---- raio ------------------------------------------------------------------------------------

  private apontar(x: number, y: number): void {
    const rc = this.palco.tela.getBoundingClientRect();
    this.raycaster.setFromCamera(new Vector2((x - rc.left) / rc.width * 2 - 1, -(y - rc.top) / rc.height * 2 + 1), this.palco.camera);
  }

  private acertos(): Intersection[] {
    return this.raycaster.intersectObjects(this.palco.grp.children, true);
  }

  /** Acertos que são de uma peça e que recebem toque (sem os fantasmas). */
  private acertosDePeca(): Intersection[] {
    return this.acertos().filter(h => h.object.userData['id'] && !h.object.userData['ghost']);
  }

  /**
   * Acertos do dedo: o ponto exato ou, se ali só há fundo, a peça mais próxima em volta (de longe, a peça é menor
   * que o dedo). A peça selecionada tem preferência, para ser fácil pegá-la e arrastar.
   */
  private acertosPertoDoDedo(x: number, y: number): Intersection[] {
    const deFundo = (h: Intersection): boolean => { const o = this.porId(this.idDe(h)); return !o || (o.type === 'isopor' && !flat(o)); };
    const exatos = this.acertosDePeca();
    if (exatos.length && !deFundo(exatos[0])) return exatos;
    let perto: { hits: Intersection[]; d: [number, number] } | null = null;
    for (const r of [DEDO_PX / 2, DEDO_PX]) for (let k = 0; k < 8; k++) {
      const d: [number, number] = [r * Math.cos(k * Math.PI / 4), r * Math.sin(k * Math.PI / 4)];
      this.apontar(x + d[0], y + d[1]);
      const hits = this.acertosDePeca();
      if (!hits.length || deFundo(hits[0])) continue;
      const daSelecionada = this.idDe(hits[0]) === this.entradas?.selId;
      if (!perto || daSelecionada) perto = { hits, d };
      if (daSelecionada) { this.desvio = d; return hits; }
    }
    if (perto) { this.desvio = perto.d; return perto.hits; }
    this.apontar(x, y);
    return exatos;
  }

  private idDe(h: Intersection | undefined): string | undefined {
    return h?.object.userData['id'] as string | undefined;
  }

  /** Prefere a bomba dentro do recipiente e o chuveiro ou timer no fim do cano, como o `pref` do protótipo. */
  private preferir(hs: Intersection[]): Intersection | undefined {
    const f = hs[0];
    if (!f) return f;
    const fo = this.porId(this.idDe(f));
    // O balde do sifão fica fora da água: na frente do aquário, o toque é nele, e não numa planta atrás.
    if (fo && tocouNoBalde(this.contexto, fo, f.point.toArray())) return f;
    const agua = fo && ficaNaAgua(fo) ? this.porId(fo.em) : fo && verificarAguaVista(fo) ? fo : undefined;
    if (agua && fo) {
      // Pela água ou pelo vidro, o toque vai para a peça de dentro. A areia e a lemna tomam tudo: só contam com o recipiente (ou algo dele) já selecionado.
      const sel = this.porId(this.entradas?.selId ?? undefined), dentro = sel?.id === agua.id || (!!sel && sel.em === agua.id);
      let cobre: Intersection | undefined, dono: Intersection | undefined, visivel: Intersection | undefined, area: Intersection | undefined;
      for (const h of hs) {
        const o = this.porId(this.idDe(h));
        if (o?.id === agua.id) dono ??= h;
        const m = h.object as Mesh, interna = !!o && ficaNaAgua(o) && o.em === agua.id;
        if (interna && cobreTudo(o)) cobre ??= h;
        else if (interna) {
          // A peça já selecionada ganha; depois, o que se vê; por último, a área de toque em volta de uma planta ou galho.
          if (o.id === sel?.id) return h;
          if (m.visible) visivel ??= h; else area ??= h;
        }
        if (m.visible && !(m.material as Material).transparent && !interna) break;
      }
      if (visivel ?? area) return visivel ?? area;
      if (cobre && (dentro || !dono)) return cobre;
      if (dono && ficaNaAgua(fo)) return dono;
    }
    if (fo && (CONT as string[]).includes(fo.type)) {
      const pb = hs.find(h => { const o = this.porId(this.idDe(h)); return !!o && o.type === 'bomba' && o.em === fo.id; });
      if (pb) return pb;
    }
    if (fo && fo.type === 'cano') {
      const a = hs.find(h => { const o = this.porId(this.idDe(h)); return !!o && ['chuveiro', 'timer'].includes(o.type) && h.distance - f.distance < 25; });
      if (a) return a;
    }
    return f;
  }

  private raio(x: number, y: number): Raio {
    this.apontar(x, y);
    const rc = this.palco.tela.getBoundingClientRect();
    const cam = this.palco.camera;
    return {
      clienteY: y,
      plano: (eixo, valor) => {
        const n = new Vector3(eixo === 'x' ? 1 : 0, eixo === 'y' ? 1 : 0, eixo === 'z' ? 1 : 0);
        const p = this.raycaster.ray.intersectPlane(new Plane(n, -valor), this.pt);
        return p ? [p.x, p.y, p.z] : null;
      },
      acertos: () => this.acertos().filter(h => !h.object.userData['alvo']).map(h => ({ id: this.idDe(h), fantasma: !!h.object.userData['ghost'], ponto: [h.point.x, h.point.y, h.point.z] as Vet })),
      faceDe: id => {
        const h = this.acertos().find(a => a.object.userData['id'] === id && !a.object.userData['h'] && !a.object.userData['alvo'] && a.face);
        if (!h || !h.face) return null;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        return { ponto: [h.point.x, h.point.y, h.point.z], normal: [n.x, n.y, n.z] };
      },
      vertical: p => {
        const n = cam.getWorldDirection(new Vector3());
        n.y = 0;
        if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
        n.normalize();
        const q = this.raycaster.ray.intersectPlane(new Plane().setFromNormalAndCoplanarPoint(n, new Vector3(p[0], p[1], p[2])), this.pt);
        return q ? [q.x, q.y, q.z] : null;
      },
      telaY: p => {
        const v = new Vector3(p[0], p[1], p[2]).project(cam);
        return rc.top + (1 - v.y) / 2 * rc.height;
      },
    };
  }

  // ---- ponteiro --------------------------------------------------------------------------------

  private selecionar(id: string): void {
    if (this.entradas && this.entradas.selId !== id) {
      this.entradas.selId = id;
      this.dentro(() => this.emitir({ tipo: 'selecionar', pecaId: id }));
    }
  }

  private pararToqueLongo(): void {
    if (this.toqueLongo) { clearTimeout(this.toqueLongo.t); this.toqueLongo = null; }
    this.esconderAnel();
  }

  /** Anel de progresso do toque longo, no ponto do dedo. */
  private mostrarAnel(x: number, y: number): void {
    this.esconderAnel();
    this.anelT = setTimeout(() => {
      this.anelT = null;
      const r = this.palco.tela.getBoundingClientRect();
      this.anel.style.left = `${x - r.left}px`;
      this.anel.style.top = `${y - r.top}px`;
      this.anel.style.setProperty('--duracao', `${TOQUE_LONGO_MS - ANEL_APOS_MS}ms`);
      this.anel.classList.add('ativo');
    }, ANEL_APOS_MS);
  }

  private esconderAnel(): void {
    if (this.anelT) { clearTimeout(this.anelT); this.anelT = null; }
    this.anel?.classList.remove('ativo');
  }

  /** Hover com o mouse: cursor conforme o que está embaixo e realce fraco na peça. */
  private processarPassagem(): void {
    const p = this.passagemPendente;
    this.passagemPendente = null;
    if (!p || this.arraste || !this.entradas) return;
    this.apontar(p.x, p.y);
    const hits = this.acertosDePeca();
    const hh = alcaTocada(hits);
    const hit = hh ?? this.preferir(hits);
    const o = hit ? this.porId(this.idDe(hit)) : undefined;
    const cv = this.palco.tela;
    const escolha = this.entradas.escolha;
    if (hh) {
      const h = hh.object.userData['h'] as keyof typeof NOMES_DAS_ALCAS;
      cv.style.cursor = h === 'y' ? 'ns-resize' : h === 'g' ? 'grab' : 'pointer';
      cv.title = NOMES_DAS_ALCAS[h];
    } else {
      cv.title = '';
      cv.style.cursor = !o ? '' : escolha ? (escolha.elegiveis.includes(o.id) ? 'pointer' : 'not-allowed') : o.type === 'cano' || (o.type === 'chuveiro' && !!o.cano) || ehMovivel(o) ? 'grab' : 'pointer';
    }
    this.palco.passarSobre(o && o.type !== 'cano' && !(o.type === 'isopor' && !flat(o)) ? o.id : null);
  }

  private readonly aoSair = (): void => {
    this.passagemPendente = null;
    if (!this.arraste) { this.palco.tela.style.cursor = ''; this.palco.tela.title = ''; }
    this.palco.passarSobre(null);
  };

  private readonly aoPressionar = (e: PointerEvent): void => {
    this.direito = e.button === 2 ? { x: e.clientX, y: e.clientY, solto: false, puxou: false, menu: false } : null;
    if (!this.entradas || e.button === 2) return;
    if (this.troca) { clearTimeout(this.troca); this.troca = null; }
    if (e.pointerType === 'touch' && !e.isPrimary) {
      // Segundo dedo: o gesto é da câmera (zoom e mover a vista). A peça que o primeiro dedo pegou fica onde estava.
      this.pararToqueLongo();
      this.terminarArraste(false);
      const [x, y] = this.abaixo ?? [e.clientX, e.clientY];
      const mx = (x + e.clientX) / 2, my = (y + e.clientY) / 2;
      this.apontar(mx, my);
      this.prenderZoom(this.acertosPertoDoDedo(mx, my));
      this.abaixo = null;
      this.toqueNoVazio = false;
      this.idPressionado = null;
      this.selecionarAoSoltar = null;
      return;
    }
    this.abaixo = [e.clientX, e.clientY];
    this.limite = e.pointerType === 'mouse' ? LIMITE_TOQUE_PX : LIMITE_DEDO_PX;
    this.selAntes = this.entradas.selId;
    this.idPressionado = null;
    this.selecionarAoSoltar = null;
    this.desvio = [0, 0];
    this.apontar(e.clientX, e.clientY);
    this.toqueNoVazio = false;
    const escolha = this.entradas.escolha;

    if (e.pointerType !== 'mouse' && !escolha) {
      this.pararToqueLongo();
      const tl = {
        x: e.clientX, y: e.clientY, disparou: false,
        t: setTimeout(() => {
          if (this.toqueLongo !== tl) return;
          tl.disparou = true;
          if (this.arraste?.iniciado) return;
          if (this.abrirMenuEm(tl.x, tl.y)) {
            // Com o menu aberto, mover o dedo não arrasta mais a peça.
            this.terminarArraste(false);
            navigator.vibrate?.(15);
          }
          setTimeout(() => { if (this.toqueLongo === tl) this.toqueLongo = null; }, 400);
        }, TOQUE_LONGO_MS),
      };
      this.toqueLongo = tl;
      this.mostrarAnel(e.clientX, e.clientY);
    }

    if (escolha) {
      const h = this.acertos().find(x => {
        const t = this.porId(this.idDe(x));
        return !!t && (PLACE as string[]).includes(t.type) && !x.object.userData['ghost'];
      });
      const id = this.idDe(h);
      if (id && escolha.elegiveis.includes(id)) this.dentro(() => this.emitir({ tipo: 'escolhida', pecaId: id }));
      return;
    }

    const hits = e.pointerType === 'touch' ? this.acertosPertoDoDedo(e.clientX, e.clientY) : this.acertosDePeca();
    const hh = alcaTocada(hits);
    const hit = hh ?? this.preferir(hits);
    const ho = hit ? this.porId(this.idDe(hit)) : undefined;
    this.prenderVista(hit?.point);
    // Ctrl (Command no Mac) com o mouse arrasta a tela, mesmo começando em cima de uma peça.
    if (e.pointerType === 'mouse' && (e.ctrlKey || e.metaKey)) return;
    this.toqueNoVazio = !hit || !!(ho && ho.type === 'isopor' && !flat(ho));
    if (!hit || !ho) return;
    const o = ho;
    if (!hh) this.idPressionado = o.id;
    // No dedo, só a peça já selecionada se arrasta: noutra, o toque seleciona ao soltar e o arraste é da câmera.
    if (e.pointerType !== 'mouse' && !hh && o.id !== this.entradas.selId) { this.selecionarAoSoltar = o.id; return; }
    const cv = this.palco.tela;

    if (hh && hh.object.userData['h'] === 'g') {
      // Anel de giro da peça selecionada.
      this.comecarArraste(o.id, iniciarGiro(this.contexto, o, [hit.point.x, hit.point.y, hit.point.z]), e);
      return;
    }
    if (o.type === 'cano') {
      this.selecionar(o.id);
      const alca = (hh ? hh.object.userData['h'] : 'w') as 'a' | 'w' | 'b' | 'y';
      // A alça pode estar desenhada afastada do ponto real (ver posicaoDaAlcaDaCurva).
      const c = hh?.object.getWorldPosition(new Vector3());
      const st = iniciarArrasteCano(this.contexto, o, alca, [hit.point.x, hit.point.y, hit.point.z], this.raio(e.clientX, e.clientY), c && [c.x, c.y, c.z]);
      if (!st) return;
      this.comecarArraste(o.id, st, e);
      return;
    }
    const canoDoChuveiro = o.type === 'chuveiro' ? this.porId(o.cano) : undefined;
    if (canoDoChuveiro) {
      // Chuveiro e cano com furos seguem a ponta do cano: arrastar o corpo deles move a chegada do cano.
      this.selecionar(o.id);
      const st = iniciarArrasteCano(this.contexto, canoDoChuveiro, 'b', [hit.point.x, hit.point.y, hit.point.z], this.raio(e.clientX, e.clientY));
      if (st) this.comecarArraste(canoDoChuveiro.id, st, e);
      return;
    }
    this.selecionar(o.id);
    if (!ehMovivel(o)) return;
    this.comecarArraste(o.id, iniciarArrastePeca(this.contexto, o, [hit.point.x, hit.point.y, hit.point.z]), e);
    cv.style.cursor = 'grabbing';
  };

  /** O arraste da vista segue o que está debaixo do dedo: a peça, a parede, o piso ou, fora do cômodo, o meio dele. */
  private prenderVista(tocado?: Vector3): void {
    const c = this.contexto.cfg, p = this.superficie()?.p ?? [c.rw / 2, c.rh / 2, c.rd / 2];
    this.palco.prenderArraste(tocado ?? new Vector3(p[0], p[1], p[2]));
  }

  private readonly rolarZoom = (e: WheelEvent): void => { this.apontar(e.clientX, e.clientY); this.prenderZoom(this.acertosDePeca()); };

  /** O zoom vai até a peça, a parede ou o piso apontado. Fora do cômodo, vai até o que está no meio da tela. */
  private prenderZoom(pecas: Intersection[]): void {
    if (!this.entradas) return;
    const c = this.contexto.cfg, apontado = pecas[0]?.point ?? this.obterPontoLiso();
    if (apontado) { this.palco.prenderZoom(apontado, !!pecas.length, true); return; }
    this.raycaster.setFromCamera(new Vector2(0, 0), this.palco.camera);
    const noMeio = this.acertosDePeca()[0]?.point;
    this.palco.prenderZoom(noMeio ?? this.obterPontoLiso() ?? new Vector3(c.rw / 2, c.rh / 2, c.rd / 2), !!noMeio, false);
  }

  /** Parede ou piso no raio atual. */
  private obterPontoLiso(): Vector3 | null {
    const p = this.superficie()?.p;
    return p ? new Vector3(p[0], p[1], p[2]) : null;
  }

  private comecarArraste(id: string, st: EstadoArraste, e: PointerEvent): void {
    const res = this.resultadoAtual;
    if (this.recuo) { clearTimeout(this.recuo); this.recuo = null; }
    const projeto = structuredClone(res.projeto);
    const peca = projeto.objs.find(x => x.id === id)!;
    this.rascunho = { base: this.rascunho?.base ?? res, projeto, res };
    this.arraste = { peca, st, iniciado: false };
    // No dedo, a câmera continua contando os toques, para o segundo dedo virar zoom.
    if (e.pointerType === 'touch') this.palco.controles.enableRotate = this.palco.controles.enablePan = false;
    else this.palco.controles.enabled = false;
    this.palco.tela.style.cursor = 'grabbing';
    try { this.palco.tela.setPointerCapture(e.pointerId); } catch { /* ponteiro já liberado */ }
  }

  private liberarCamera(): void {
    this.palco.controles.enabled = true;
    this.palco.controles.enableRotate = this.palco.controles.enablePan = true;
  }

  private readonly aoMover = (e: PointerEvent): void => {
    const d = this.direito;
    if (d && !d.solto && Math.hypot(e.clientX - d.x, e.clientY - d.y) >= LIMITE_TOQUE_PX) d.puxou = true;
    const tl = this.toqueLongo;
    if (tl && Math.hypot(e.clientX - tl.x, e.clientY - tl.y) > Math.max(LIMITE_TOQUE_LONGO_PX, this.limite)) this.pararToqueLongo();
    const a = this.arraste;
    if (!a && e.pointerType === 'mouse' && e.buttons === 0) {
      const novo = !this.passagemPendente;
      this.passagemPendente = { x: e.clientX, y: e.clientY };
      if (novo) this.palco.noProximoQuadro(() => this.processarPassagem());
      return;
    }
    if (!a || !this.abaixo) return;
    if (!a.iniciado) {
      if (Math.hypot(e.clientX - this.abaixo[0], e.clientY - this.abaixo[1]) < this.limite) return;
      a.iniciado = true;
    }
    a.st.grade = gradeDasTeclas(e);
    const novo = !this.pendente;
    this.pendente = { x: e.clientX + this.desvio[0], y: e.clientY + this.desvio[1] };
    if (novo) this.palco.noProximoQuadro(() => this.processarMovimento());
  };

  private processarMovimento(): void {
    const p = this.pendente, a = this.arraste;
    this.pendente = null;
    if (!p || !a || !this.rascunho) return;
    const raio = this.raio(p.x, p.y);
    const ctx = this.rascunho.projeto;
    let moveu = false;
    if (a.st.giro) moveu = moverGiro(ctx, a.peca, a.st, raio);
    else if (a.st.cano) moveu = moverCano(ctx, a.peca, a.st, raio);
    else { const r = moverPeca(ctx, a.peca, a.st, raio); moveu = r.moveu; if (r.moveu) this.viz = r.viz; }
    if (moveu) {
      a.st.moved = true;
      this.rascunho.res = calcular(ctx);
      this.redesenhar();
    }
    if (!a.st.giro && !a.st.cano) this.acompanharNaBorda(p);
  }

  /** Peça arrastada até a borda da tela: a vista anda junto enquanto o dedo ou o mouse ficar ali. */
  private acompanharNaBorda(p: { x: number; y: number }): void {
    const r = this.palco.tela.getBoundingClientRect();
    const forca = (v: number, min: number, max: number): number =>
      v < min + BORDA_PX ? -Math.min(1, (min + BORDA_PX - v) / BORDA_PX) : v > max - BORDA_PX ? Math.min(1, (v - max + BORDA_PX) / BORDA_PX) : 0;
    const dx = forca(p.x, r.left, r.right), dy = forca(p.y, r.top, r.bottom);
    if (!dx && !dy) return;
    this.palco.deslocar(dx * PASSO_NA_BORDA_PX, dy * PASSO_NA_BORDA_PX);
    if (!this.pendente) { this.pendente = p; this.palco.noProximoQuadro(() => this.processarMovimento()); }
  }

  private readonly aoSoltar = (e: PointerEvent): void => {
    if (this.direito && e.button === 2) { this.soltarDireito(this.direito); return; }
    const tl = this.toqueLongo;
    const longo = !!tl?.disparou;
    if (tl && !longo) this.pararToqueLongo();

    let focou = false;
    // Toque no anel sem arrastar: gira 90°.
    const giroParado = this.arraste?.st.giro && !this.arraste.st.moved ? this.arraste : null;
    const aSelecionar = this.selecionarAoSoltar;
    this.selecionarAoSoltar = null;
    const toque = !longo && !this.entradas?.escolha && !!this.abaixo && !!this.entradas
      && Math.hypot(e.clientX - this.abaixo[0], e.clientY - this.abaixo[1]) < this.limite;
    if (toque && giroParado) {
      const id = giroParado.peca.id, patch = alternarGiro(this.contexto, giroParado.peca, giroParado.st);
      this.terminarArraste(false);
      this.dentro(() => this.emitir({ tipo: 'alterar', pecaId: id, patch }));
    } else if (toque && aSelecionar) {
      this.selecionar(aSelecionar);
      this.palco.centralizarSeNoCanto(aSelecionar);
    } else if (toque && this.toqueNoVazio) {
      this.apontar(e.clientX, e.clientY);
      const h = this.preferir(this.acertosDePeca());
      const ho = h ? this.porId(this.idDe(h)) : undefined;
      if (!ho || (ho.type === 'isopor' && !flat(ho))) {
        const sf = this.superficie();
        if (sf && sf.kind === 'parede') {
          if (ho) sf.iso = ho.id;
          const s = sf;
          this.dentro(() => this.emitir({ tipo: 'menuSuperficie', superficie: s, clienteX: e.clientX, clienteY: e.clientY }));
        } else if (!ho && this.entradas!.selId) {
          // Clique ou toque no vazio (piso, fora do cômodo): tira a seleção.
          this.entradas!.selId = null;
          this.dentro(() => this.emitir({ tipo: 'selecionar', pecaId: null }));
        }
      }
    } else if (toque && this.idPressionado && this.idPressionado === this.selAntes) {
      const u = this.ultimoToque;
      if (this.troca) { clearTimeout(this.troca); this.troca = null; }
      if (u && e.timeStamp - u.t < DUPLO_CLIQUE_MS && Math.hypot(e.clientX - u.x, e.clientY - u.y) < this.limite * 2) {
        // Duplo clique: leva a câmera até a peça.
        this.terminarArraste(false);
        this.focar(this.idPressionado);
        this.ultimoToque = null;
        focou = true;
      } else {
        // Novo clique numa peça já selecionada: passa para a peça seguinte sob o cursor (a de trás ou a de dentro).
        // Espera o tempo do duplo clique: se vier o segundo clique, foca a peça em vez de trocar.
        const seguinte = this.pecaSeguinte(e.clientX, e.clientY, this.idPressionado);
        if (seguinte) this.troca = setTimeout(() => { this.troca = null; this.selecionar(seguinte); }, DUPLO_CLIQUE_MS);
      }
    }
    if (toque && !focou) this.ultimoToque = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    this.toqueNoVazio = false;
    this.terminarArraste(true);
  };

  private readonly aoCancelar = (): void => { this.direito = null; this.pararToqueLongo(); this.terminarArraste(false); };

  /** Próxima peça (por distância) sob o ponto, depois de `atual`; null se só há uma. */
  private pecaSeguinte(x: number, y: number, atual: string): string | null {
    this.apontar(x, y);
    const hits = this.acertosDePeca().filter(h => !h.object.userData['h']);
    const prim = this.idDe(this.preferir(hits));
    const ids: string[] = [];
    for (const id of [prim, ...hits.map(h => this.idDe(h))]) {
      if (!id || ids.includes(id)) continue;
      const o = this.porId(id);
      if (o && !(o.type === 'isopor' && !flat(o))) ids.push(id);
    }
    if (ids.length < 2) return null;
    const i = ids.indexOf(atual);
    return ids[(i + 1) % ids.length];
  }

  /** Fim do gesto: emite UM `alterar` se a peça mexeu e anima a queda. */
  private terminarArraste(confirmar: boolean): void {
    const a = this.arraste;
    if (!a) return;
    this.arraste = null;
    this.pendente = null;
    this.liberarCamera();
    this.palco.tela.style.cursor = '';
    if (!(confirmar && a.st.moved)) {
      this.descartarRascunho();
      this.redesenhar();
      return;
    }
    const patch = patchDoArraste(a.peca, a.st);
    const viz = this.viz;
    this.viz = null;
    if (viz) this.soltar(viz.id);
    this.dentro(() => this.emitir({ tipo: 'alterar', pecaId: a.peca.id, patch, ...(viz ? { sobre: viz.target } : {}) }));
    // Se a store não trouxer resultado novo (alteração recusada), volta ao estado salvo.
    this.recuo = setTimeout(() => {
      this.recuo = null;
      if (this.rascunho && !this.arraste && this.entradas && this.entradas.resultado === this.rascunho.base) {
        this.descartarRascunho();
        this.redesenhar();
      }
    }, 250);
  }

  /** Animação de soltar: a peça desce de 20 cm até o lugar em 6 quadros (função `drop` do protótipo). */
  private soltar(id: string): void {
    this.elevacao = { id, lift: ALTURA_FLUTUANDO };
    this.redesenhar();
    let k = 0;
    const passo = (): void => {
      k++;
      const el = this.elevacao;
      if (!el || el.id !== id) return;
      el.lift = ALTURA_FLUTUANDO * (1 - k / QUADROS_DE_QUEDA);
      this.palco.aplicarElevacao(id, el.lift);
      if (k < QUADROS_DE_QUEDA) this.palco.noProximoQuadro(passo);
      else { this.elevacao = null; this.redesenhar(); }
    };
    this.palco.noProximoQuadro(passo);
  }

  // ---- menus -----------------------------------------------------------------------------------

  private superficie() {
    const o = this.raycaster.ray.origin, d = this.raycaster.ray.direction;
    return superficieNoRaio(this.contexto.cfg, [o.x, o.y, o.z], [d.x, d.y, d.z]);
  }

  private readonly aoMenuDoNavegador = (e: MouseEvent): void => {
    e.preventDefault();
    if (this.entradas?.escolha || this.toqueLongo?.disparou) return;
    const d = this.direito;
    // No Linux e no Mac o pedido vem ao apertar: espera soltar, para saber se era um clique ou a vista sendo puxada.
    if (d && !d.solto) { d.menu = true; return; }
    this.direito = null;
    if (!d?.puxou) this.abrirMenuEm(e.clientX, e.clientY);
  };

  /** Fim do botão direito: abre o menu que ficou esperando, se a vista não foi puxada. No Windows, o pedido vem depois daqui. */
  private soltarDireito(d: BotaoDireito): void {
    d.solto = true;
    if (!d.menu) return;
    this.direito = null;
    if (!d.puxou) this.abrirMenuEm(d.x, d.y);
  }

  /** Botão direito ou dedo segurado: menu da peça tocada ou da superfície (parede e piso). */
  private abrirMenuEm(x: number, y: number): boolean {
    if (!this.entradas) return false;
    this.apontar(x, y);
    const h = this.preferir(this.acertosDePeca());
    const o = h ? this.porId(this.idDe(h)) : undefined;
    if (this.arraste) {
      // O gesto virou menu: abandona o arraste sem gravar nada.
      this.arraste = null;
      this.pendente = null;
      this.liberarCamera();
      this.palco.tela.style.cursor = '';
      this.descartarRascunho();
      this.redesenhar();
    }
    if (!o) {
      this.apontar(x, y);
      const sf = this.superficie();
      if (!sf) return false;
      this.dentro(() => this.emitir({ tipo: 'menuSuperficie', superficie: sf, clienteX: x, clienteY: y }));
      return true;
    }
    this.selecionar(o.id);
    this.dentro(() => this.emitir({ tipo: 'menuPeca', pecaId: o.id, clienteX: x, clienteY: y }));
    return true;
  }
}

