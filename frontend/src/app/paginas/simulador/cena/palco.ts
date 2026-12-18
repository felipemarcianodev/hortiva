/**
 * Palco do three.js: renderizador, câmera, luzes, OrbitControls e a (re)construção da cena a partir do
 * Resultado do domínio. Renderiza sob demanda: só pede quadro quando algo mudou ou ainda há movimento
 * (amortecimento da câmera, animação de soltar a peça).
 */
import {
  BoxHelper, Color, ColorManagement, DirectionalLight, LinearSRGBColorSpace, EdgesGeometry, BoxGeometry, GridHelper, Group, HemisphereLight, LineSegments,
  Mesh, Object3D, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/*
 * O protótipo usa o three.js r128, que não tinha gerenciamento de cor nem luzes em unidades físicas.
 * Para as mesmas cores hex e as mesmas intensidades darem o mesmo visual no three.js atual:
 * cores sem conversão sRGB → linear, saída linear e intensidades das luzes multiplicadas por π
 * (o fator que o r155 deixou de aplicar). Sem isso a madeira e o piso saem bem mais escuros.
 */
ColorManagement.enabled = false;
const LUZ_DO_R128 = Math.PI;
import { porId, type Resultado } from '../../../../dominio';
import {
  agruparPartes, caixaParaVista, COM_ROTULO, descreverCano, descreverMarcador, descreverPeca, descreverRotulo, esmaecer,
  peçaEsmaecida, transformacaoDoGrupo,
} from './descricao';
import type { VisualArraste } from './descricao';
import { adicionarContorno, adicionarDescricao, adicionarGuias, limpar } from './construtor';
import { corEmNumero, ESPESSURAS, ESTADOS, SELECAO_PADRAO, VEU } from './estados';
import type { ModoEscolha, OpcoesDaCena } from './eventos';
import { descreverGuias } from './guias';
import { Materiais } from './materiais';
import { calcularVista, type NomeDaVista } from './superficie';

export interface EstadoDeCena {
  resultado: Resultado;
  selId: string | null;
  opcoes: OpcoesDaCena;
  viz: VisualArraste | null;
  escolha: ModoEscolha | null;
  /** Peça recém-solta, ainda descendo (animação de soltar). */
  elevacao: { id: string; lift: number } | null;
  /** Arraste em andamento: as réguas da peça aparecem mesmo desligadas, como rótulo da posição. */
  arrastando?: boolean;
}

export class Palco {
  readonly cena = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 1, 8000);
  readonly renderer: WebGLRenderer;
  readonly controles: OrbitControls;
  readonly grp = new Group();
  readonly sala = new Group();
  readonly mats = new Materiais();

  private readonly grupos = new Map<string, Group>();
  private readonly ajudantes = new Map<string, BoxHelper>();
  private readonly tarefas: Array<() => void> = [];
  private readonly observador: ResizeObserver;
  private raf = 0;
  private morto = false;
  private ultimo: EstadoDeCena | null = null;

  constructor(private readonly host: HTMLElement, private readonly fora: <T>(fn: () => T) => T) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const cv = this.renderer.domElement;
    cv.style.display = 'block';
    cv.style.width = '100%';
    cv.style.height = '100%';
    cv.style.touchAction = 'none';
    host.prepend(cv);

    this.controles = new OrbitControls(this.camera, cv);
    this.controles.enableDamping = true;
    this.controles.addEventListener('change', () => this.pedir());

    this.cena.add(new HemisphereLight(0xffffff, 0x334433, 0.85 * LUZ_DO_R128));
    const dl = new DirectionalLight(0xffffff, 0.75 * LUZ_DO_R128);
    dl.position.set(1, 2, 1.5);
    this.cena.add(dl);
    this.cena.add(this.grp, this.sala);

    this.observador = new ResizeObserver(() => this.redimensionar());
    this.observador.observe(host);
    this.redimensionar();
  }

  get tela(): HTMLCanvasElement { return this.renderer.domElement; }

  private redimensionar(): void {
    if (this.morto) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.pedir();
  }

  /** Pede um quadro (no máximo um por vez), fora da zona do Angular. */
  pedir(): void {
    if (this.raf || this.morto) return;
    this.fora(() => { this.raf = requestAnimationFrame(this.quadro); });
  }

  /** Executa `fn` no próximo quadro, antes de desenhar (junta vários movimentos do ponteiro em um). */
  noProximoQuadro(fn: () => void): void {
    this.tarefas.push(fn);
    this.pedir();
  }

  private readonly quadro = (): void => {
    this.raf = 0;
    if (this.morto) return;
    const ts = this.tarefas.splice(0);
    ts.forEach(t => t());
    const mudou = this.controles.update();
    this.renderer.render(this.cena, this.camera);
    if (mudou || this.tarefas.length) this.pedir();
  };

  /** Câmera numa das vistas do protótipo (`view`). */
  vista(v: NomeDaVista): void {
    const e = this.ultimo;
    if (!e) return;
    const proj = e.resultado.projeto;
    const o = e.selId ? porId(proj, e.selId) : undefined;
    const caixa = caixaParaVista(proj, o);
    const { alvo, posicao } = calcularVista(v, proj.cfg, this.camera.aspect, caixa);
    this.controles.target.set(...alvo);
    this.camera.position.set(...posicao);
    this.controles.update();
    this.pedir();
  }

  /** Sobe ou desce uma peça já desenhada sem reconstruir (animação de soltar). */
  aplicarElevacao(id: string, lift: number): void {
    const g = this.grupos.get(id);
    if (!g) return;
    g.position.y = (g.userData['y0'] as number) + lift;
    this.ajudantes.get(id)?.update();
    this.pedir();
  }

  reconstruir(e: EstadoDeCena, enquadrar: boolean): void {
    this.ultimo = e;
    const r = e.resultado, ctx = r.projeto, c = ctx.cfg;
    limpar(this.grp);
    limpar(this.sala);
    this.grupos.clear();
    this.ajudantes.clear();
    const mats = this.mats;

    this.montarComodo(c.rw, c.rd, c.rh);
    if (e.opcoes.guias || e.arrastando) adicionarGuias(this.sala, descreverGuias(ctx, e.selId ? porId(ctx, e.selId) : undefined), mats);

    const partes = agruparPartes(r);
    const sel = e.opcoes.selecao ?? SELECAO_PADRAO, corSel = corEmNumero(sel.cor), esp = ESPESSURAS[sel.contorno];
    const opc = { selId: e.selId, soEmCotacao: e.opcoes.soEmCotacao, corSelecao: sel.cor };
    const realcar = (id: string, g: Object3D): void => { adicionarContorno(g, corSel, esp, mats, 1, VEU[sel.contorno]); this.ajudar(id, g, corSel); };
    const levantar = (id: string): number => e.viz && e.viz.id === id ? e.viz.lift : e.elevacao && e.elevacao.id === id ? e.elevacao.lift : 0;

    for (const o of ctx.objs) {
      if (o.type === 'cano') continue;
      const t = transformacaoDoGrupo(ctx, o);
      if (!t) continue;
      const g = new Group();
      g.position.set(...t.pos);
      g.rotation.y = t.rotY;
      g.userData['y0'] = t.pos[1];
      let d = descreverPeca(ctx, o, partes.get(o.id) ?? [], opc);
      adicionarDescricao(g, peçaEsmaecida(ctx, o, opc.soEmCotacao) ? esmaecer(d) : d, mats);
      const selecionada = o.id === e.selId;
      if (o.type === 'arco') {
        this.grp.add(g);
        if (selecionada) realcar(o.id, g);
        continue;
      }
      g.position.y += levantar(o.id);
      this.grp.add(g);
      this.grupos.set(o.id, g);
      if (e.viz && e.viz.lift > 0 && e.viz.target === o.id) { adicionarContorno(g, ESTADOS.alvo, 1, mats, 0.85); this.ajudar(o.id, g, ESTADOS.alvo); }
      else if (selecionada) realcar(o.id, g);
      else if (e.escolha?.elegiveis.includes(o.id)) this.ajudar(o.id, g, ESTADOS.elegivel);
    }

    if (e.viz && e.viz.lift > 0) adicionarDescricao(this.grp, descreverMarcador(e.viz), mats);

    r.pipes.forEach(({ o, r: rt }) => {
      const d = descreverCano(ctx, o, rt, opc);
      adicionarDescricao(this.grp, d, mats);
    });

    for (const o of ctx.objs) {
      if (!COM_ROTULO.includes(o.type)) continue;
      const rot = descreverRotulo(ctx, o, opc, levantar(o.id));
      const m = mats.rotulo(rot.texto, rot.dim, rot.maxW, rot.maxH);
      m.position.set(...rot.pos);
      this.grp.add(m);
    }
    this.grp.updateMatrixWorld(true);
    if (enquadrar) this.vista('iso');
    this.pedir();
  }

  private ajudar(id: string, g: Object3D, cor: number): void {
    const h = new BoxHelper(g, cor);
    h.userData['proprio'] = true;
    this.grp.add(h);
    this.ajudantes.set(id, h);
  }

  private montarComodo(rw: number, rd: number, rh: number): void {
    const m = this.mats;
    const plano = (w: number, h: number, mat: ReturnType<Materiais['mat']>) => new Mesh(new PlaneGeometry(w, h), mat);
    const piso = plano(rw, rd, m.mat({ cor: '#cfd6cc', op: 0.55 }));
    piso.rotation.x = -Math.PI / 2;
    piso.position.set(rw / 2, 0, rd / 2);
    const fundo = plano(rw, rh, m.mat({ cor: '#eef2ec', op: 0.28 }));
    fundo.position.set(rw / 2, rh / 2, 0);
    const esq = plano(rd, rh, m.mat({ cor: '#eef2ec', op: 0.2 }));
    esq.rotation.y = Math.PI / 2;
    esq.position.set(0, rh / 2, rd / 2);
    const contorno = new LineSegments(new EdgesGeometry(new BoxGeometry(rw, rh, rd)), m.linha(0xc7d6cb, 0.5));
    contorno.position.set(rw / 2, rh / 2, rd / 2);
    const gs = Math.max(rw, rd);
    const grade = new GridHelper(gs, Math.round(gs / 10), new Color(0x6f9a82), new Color(0x456b57));
    grade.position.set(gs / 2, 0.1, gs / 2);
    grade.userData['proprio'] = true;
    this.sala.add(piso, fundo, esq, contorno, grade);
  }

  destruir(): void {
    this.morto = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.observador.disconnect();
    this.controles.dispose();
    limpar(this.grp);
    limpar(this.sala);
    this.mats.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
