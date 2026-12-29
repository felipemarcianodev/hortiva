/**
 * Palco do three.js: renderizador, câmera, luzes, OrbitControls e a (re)construção da cena a partir do
 * Resultado do domínio. Renderiza sob demanda: só pede quadro quando algo mudou ou ainda há movimento
 * (amortecimento da câmera, animação de soltar a peça).
 */
import {
  Box3, BoxGeometry, BoxHelper, Color, ColorManagement, CylinderGeometry, DirectionalLight, EdgesGeometry, GridHelper, Group, HemisphereLight, LineBasicMaterial, MOUSE, TOUCH,
  LineSegments, LinearSRGBColorSpace, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Scene, TorusGeometry, Vector3, WebGLRenderer,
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
import { box, giravel, porId, type Peca, type Projeto, type Resultado } from '../../../../dominio';
import {
  agruparPartes, caixaParaVista, COM_ROTULO, descreverCano, descreverMarcador, descreverPeca, descreverRotulo, esmaecer,
  peçaEsmaecida, transformacaoDoGrupo,
} from './descricao';
import type { VisualArraste } from './descricao';
import { adicionarContorno, adicionarDescricao, adicionarGuias, limpar } from './construtor';
import { corEmNumero, ESPESSURAS, ESTADOS, SELECAO_PADRAO, VEU } from './estados';
import type { ModoEscolha, OpcoesDaCena, VistaDaCamera } from './eventos';
import { descreverGuias } from './guias';
import { AnimacaoDaAgua } from './animacao';
import { Materiais } from './materiais';
import { calcularForcaArraste, calcularVista, type NomeDaVista } from './superficie';
import { Torcao } from './torcao';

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

/** Peças finas que ganham área de toque invisível (cm de cada lado). */
export const PECAS_FINAS = ['janela', 'luz', 'isopor'] as const;
export const MARGEM_DE_TOQUE = 4;

/** Fração da meia tela, a partir do centro, em que a peça ainda conta como visível de frente. */
const MEIO_DA_TELA = 0.45;
/** Até onde o zoom chega, em cm: perto de uma peça ou, na parede e no piso lisos, longe o bastante para não parecer tela vazia. */
const ZOOM_NA_PECA = 25, ZOOM_NO_LISO = 160;
const EVENTOS_DO_DEDO = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;

export class Palco {
  readonly cena = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 1, 8000);
  readonly renderer: WebGLRenderer;
  readonly controles: OrbitControls;
  readonly grp = new Group();
  readonly sala = new Group();
  readonly mats = new Materiais();
  /** Fora do `grp`: não recebe toque nem entra na caixa das peças. */
  private readonly animacao = new AnimacaoDaAgua();

  private readonly grupos = new Map<string, Group>();
  private readonly ajudantes = new Map<string, BoxHelper>();
  private readonly tarefas: Array<() => void> = [];
  private readonly observador: ResizeObserver;
  private readonly torcao = new Torcao();
  private raf = 0;
  private morto = false;
  private ultimo: EstadoDeCena | null = null;
  /** Peça sob o cursor (hover) e o realce fraco dela. */
  private passagemId: string | null = null;
  private passagem: BoxHelper | null = null;
  private piscando: ReturnType<typeof setTimeout> | null = null;
  private vistaVista = '';
  private parando: ReturnType<typeof setTimeout> | null = null;
  private voo: { de: Vector3; para: Vector3; inicio: number } | null = null;
  /** Raio mínimo das alças do cano na tela, em pixels (maior com o dedo). */
  private readonly alcaPx = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 18 : 12;

  constructor(private readonly host: HTMLElement, private readonly fora: <T>(fn: () => T) => T, private readonly aoParar: (v: VistaDaCamera) => void = () => undefined) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const cv = this.renderer.domElement;
    cv.style.display = 'block';
    cv.style.width = '100%';
    cv.style.height = '100%';
    cv.style.touchAction = 'none';
    host.prepend(cv);

    for (const t of EVENTOS_DO_DEDO) cv.addEventListener(t, this.aoTocar, { capture: true });
    this.controles = new OrbitControls(this.camera, cv);
    this.controles.enableDamping = true;
    // Limites: a câmera não passa por baixo do piso nem se afasta até sumir o cômodo; o zoom vai para o cursor.
    this.controles.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controles.minDistance = ZOOM_NA_PECA;
    this.controles.maxDistance = 2500;
    this.controles.zoomToCursor = true;
    this.controles.addEventListener('change', () => this.pedir());

    this.cena.add(new HemisphereLight(0xffffff, 0x334433, 0.85 * LUZ_DO_R128));
    const dl = new DirectionalLight(0xffffff, 0.75 * LUZ_DO_R128);
    dl.position.set(1, 2, 1.5);
    this.cena.add(dl);
    this.cena.add(this.grp, this.sala, this.animacao.grupo);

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

  /** Um dedo, ou o botão esquerdo do mouse, gira a câmera ou, no padrão, arrasta a tela. O botão direito faz o contrário. */
  umDedoGira(gira: boolean): void {
    this.controles.touches.ONE = gira ? TOUCH.ROTATE : TOUCH.PAN;
    // Dois dedos dão zoom e fazem o que um dedo não faz.
    this.controles.touches.TWO = gira ? TOUCH.DOLLY_PAN : TOUCH.DOLLY_ROTATE;
    this.controles.mouseButtons.LEFT = gira ? MOUSE.ROTATE : MOUSE.PAN;
    this.controles.mouseButtons.RIGHT = gira ? MOUSE.PAN : MOUSE.ROTATE;
  }

  /** Distância do ponto à câmera, medida para a frente dela (negativa atrás). */
  private medirFrente(p: Vector3): number {
    return p.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new Vector3()));
  }

  /** Prende o arraste da vista no ponto tocado, para ele acompanhar o dedo ou o mouse em qualquer zoom. */
  prenderArraste(p: Vector3): void {
    this.controles.panSpeed = calcularForcaArraste(this.medirFrente(p), this.medirFrente(this.controles.target));
  }

  /**
   * Prende o zoom na distância do ponto apontado: a câmera chega perto dele e para, sem atravessar a parede, o piso ou a peça.
   * A vista não muda, porque o alvo só anda na linha para onde a câmera já olha. Sem `noCursor`, aproxima do meio da tela.
   */
  prenderZoom(p: Vector3, naPeca: boolean, noCursor: boolean): void {
    this.voo = null;
    const longe = this.medirFrente(p);
    this.controles.zoomToCursor = noCursor;
    if (longe <= 0) return;
    this.controles.minDistance = naPeca ? ZOOM_NA_PECA : ZOOM_NO_LISO;
    const frente = this.camera.getWorldDirection(new Vector3());
    this.controles.target.copy(this.camera.position).addScaledVector(frente, Math.max(longe, this.controles.minDistance));
    this.controles.panSpeed = 1;
  }

  /** Torcer dois dedos gira a vista em volta do ponto que está no meio da tela. */
  private readonly aoTocar = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return;
    if (e.type === 'pointerdown') { this.torcao.pressionar(e.pointerId, e.clientX, e.clientY); return; }
    if (e.type !== 'pointermove') { this.torcao.soltar(e.pointerId); return; }
    const giro = this.torcao.mover(e.pointerId, e.clientX, e.clientY);
    if (!giro || !this.controles.enabled) return;
    const alvo = this.controles.target;
    this.camera.position.sub(alvo).applyAxisAngle(new Vector3(0, 1, 0), giro).add(alvo);
    this.camera.lookAt(alvo);
    this.camera.updateMatrixWorld();
    this.pedir();
  };

  /** Leva a peça para o meio da tela quando ela está perto da borda ou fora da vista. */
  centralizarSeNoCanto(id: string): void {
    const g = this.grupos.get(id);
    if (!g) return;
    const b = new Box3().setFromObject(g);
    if (b.isEmpty()) return;
    this.camera.updateMatrixWorld();
    const p = b.getCenter(new Vector3()).project(this.camera);
    if (Math.abs(p.x) > MEIO_DA_TELA || Math.abs(p.y) > MEIO_DA_TELA || p.z > 1) this.focar(id);
  }

  /** Desloca a vista em pixels da tela (arraste de peça perto da borda). */
  deslocar(dx: number, dy: number): void {
    const cm = 2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.position.distanceTo(this.controles.target) / (this.tela.clientHeight || 1);
    const d = new Vector3().setFromMatrixColumn(this.camera.matrix, 0).multiplyScalar(dx * cm)
      .addScaledVector(new Vector3().setFromMatrixColumn(this.camera.matrix, 1), -dy * cm);
    this.controles.target.add(d);
    this.camera.position.add(d);
    this.camera.updateMatrixWorld();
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
    const voando = this.passoDoVoo();
    const mudou = this.controles.update();
    this.ajustarAlcas();
    this.anotarVista();
    const animando = this.animacao.ativa;
    if (animando) this.animacao.avancar(performance.now() / 1000);
    this.renderer.render(this.cena, this.camera);
    // Com a aba oculta o navegador não entrega quadros, então a animação pausa sozinha.
    if (mudou || voando || animando || this.tarefas.length) this.pedir();
  };

  private vistaAtual(): VistaDaCamera {
    const mm = (v: Vector3): [number, number, number] => [v.x, v.y, v.z].map(n => Math.round(n * 1e4) / 1e4) as [number, number, number];
    return { pos: mm(this.camera.position), alvo: mm(this.controles.target) };
  }

  /** Avisa quando a câmera para num lugar novo, para a tela abrir igual da próxima vez. */
  private anotarVista(): void {
    const v = this.vistaAtual(), chave = JSON.stringify(v);
    if (chave === this.vistaVista) return;
    this.vistaVista = chave;
    if (this.parando) clearTimeout(this.parando);
    this.parando = setTimeout(() => { this.parando = null; this.aoParar(v); }, 250);
  }

  /** Põe a câmera num lugar guardado. */
  irPara(v: VistaDaCamera): void {
    this.voo = null;
    this.controles.minDistance = ZOOM_NA_PECA;
    this.controles.target.set(...v.alvo);
    this.camera.position.set(...v.pos);
    this.controles.update();
    this.pedir();
  }

  /** Câmera numa das vistas do protótipo (`view`). */
  vista(v: NomeDaVista): void {
    const e = this.ultimo;
    if (!e) return;
    const proj = e.resultado.projeto;
    const o = e.selId ? porId(proj, e.selId) : undefined;
    const caixa = caixaParaVista(proj, o);
    const { alvo, posicao } = calcularVista(v, proj.cfg, this.camera.aspect, caixa);
    this.controles.minDistance = ZOOM_NA_PECA;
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
    this.passagem = null;
    const mats = this.mats;

    this.montarComodo(c.rw, c.rd, c.rh);
    if (e.opcoes.guias || e.arrastando) adicionarGuias(this.sala, descreverGuias(ctx, e.selId ? porId(ctx, e.selId) : undefined), mats);

    const partes = agruparPartes(r);
    const sel = e.opcoes.selecao ?? SELECAO_PADRAO, corSel = corEmNumero(sel.cor), esp = ESPESSURAS[sel.contorno];
    const opc = { selId: e.selId, soEmCotacao: e.opcoes.soEmCotacao, corSelecao: sel.cor, verAgua: !!e.opcoes.animar };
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
      if ((PECAS_FINAS as readonly string[]).includes(o.type) && !e.arrastando) this.adicionarAlvo(o.id, g);
      if (selecionada && giravel(o) && !e.arrastando) this.adicionarAnelDeGiro(ctx, o, corSel);
    }

    if (e.viz && e.viz.lift > 0) adicionarDescricao(this.grp, descreverMarcador(e.viz), mats);

    r.pipes.forEach(({ o, r: rt }) => {
      const d = descreverCano(ctx, o, rt, opc);
      adicionarDescricao(this.grp, d, mats);
      if (rt && !e.arrastando) this.adicionarAlvoDoCano(o.id, rt.segs as Array<[number, number, number][]>, +o.dm || 25);
    });

    for (const o of ctx.objs) {
      if (!COM_ROTULO.includes(o.type)) continue;
      const rot = descreverRotulo(ctx, o, opc, levantar(o.id));
      const m = mats.rotulo(rot.texto, rot.dim, rot.maxW, rot.maxH);
      m.position.set(...rot.pos);
      m.rotation.y = rot.rotY;
      this.grp.add(m);
    }
    if (e.opcoes.animar) this.animacao.montar(ctx, this.grp); else this.animacao.limpar();
    this.grp.updateMatrixWorld(true);
    if (this.passagemId) this.desenharPassagem(this.passagemId);
    if (enquadrar) this.vista('iso');
    this.pedir();
  }

  /**
   * Área de toque invisível em volta das peças finas (janela, luz, isopor): o raio acerta um pouco antes da
   * peça. Não aparece no desenho nem na caixa das malhas do gancho de E2E (é invisível).
   */
  private adicionarAlvo(id: string, g: Object3D): void {
    g.updateMatrixWorld(true);
    const b = new Box3().setFromObject(g);
    if (b.isEmpty()) return;
    const tam = b.getSize(new Vector3()).addScalar(2 * MARGEM_DE_TOQUE), c = b.getCenter(new Vector3());
    const m = new Mesh(new BoxGeometry(tam.x, tam.y, tam.z), this.mats.contorno(0xffffff));
    m.visible = false;
    m.position.copy(c);
    m.userData['id'] = id;
    m.userData['alvo'] = 1;
    this.grp.add(m);
  }

  /** Área de toque do corpo do cano (Hortiva): um tubo invisível mais grosso em cada trecho reto. */
  private adicionarAlvoDoCano(id: string, segs: Array<[number, number, number][]>, dm: number): void {
    const raio = dm / 20 + MARGEM_DE_TOQUE, cima = new Vector3(0, 1, 0);
    for (const [u, v] of segs) {
      const a = new Vector3(...u), b = new Vector3(...v), dir = b.clone().sub(a), l = dir.length();
      if (l < 0.5) continue;
      const m = new Mesh(new CylinderGeometry(raio, raio, l, 8, 1, true), this.mats.contorno(0xffffff));
      m.visible = false;
      m.position.copy(a.add(b).multiplyScalar(0.5));
      m.quaternion.setFromUnitVectors(cima, dir.normalize());
      m.userData['id'] = id;
      m.userData['alvo'] = 1;
      this.grp.add(m);
    }
  }

  /**
   * Anel de giro (Hortiva): em volta da base da peça selecionada, na cor da seleção. Um anel mais grosso e sem cor
   * por cima é a área de toque (`h = 'g'`), para não exigir acerto no traço fino.
   */
  private adicionarAnelDeGiro(ctx: Projeto, o: Peca, cor: number): void {
    const B = box(ctx, o), r = Math.hypot(B.w, B.d) / 2 + 10;
    const traco = new Mesh(new TorusGeometry(r, 1.2, 8, 96), this.mats.veu(cor, 0.9));
    const toque = new Mesh(new TorusGeometry(r, 6, 6, 64), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    for (const m of [traco, toque]) {
      m.rotation.x = Math.PI / 2;
      m.position.set(B.cx, B.y0 + 1, B.cz);
      m.userData['id'] = o.id;
      m.userData['ghost'] = 1;
      this.grp.add(m);
    }
    traco.renderOrder = 2;
    toque.userData['h'] = 'g';
    toque.userData['alvo'] = 1;
    toque.userData['proprio'] = true;
    delete toque.userData['ghost'];
  }

  /** Realce fraco da peça sob o cursor (não repete a selecionada). */
  passarSobre(id: string | null): void {
    if (id === this.passagemId) return;
    this.passagemId = id;
    this.desenharPassagem(id);
    this.pedir();
  }

  /** Realce fraco: a caixa na cor da seleção, meio transparente (o branco sumia sobre a madeira clara). */
  private desenharPassagem(id: string | null, cor = this.corDaSelecao(), op = 0.6): void {
    if (this.passagem) { this.grp.remove(this.passagem); this.passagem.geometry.dispose(); (this.passagem.material as LineBasicMaterial).dispose(); this.passagem = null; }
    const g = id ? this.grupos.get(id) : undefined;
    if (!g || (id === this.ultimo?.selId && !this.piscando)) return;
    const h = new BoxHelper(g, cor);
    const m = h.material as LineBasicMaterial;
    m.transparent = op < 1; m.opacity = op; m.depthTest = false;
    h.renderOrder = 3;
    h.userData['proprio'] = true;
    this.grp.add(h);
    this.passagem = h;
  }

  private corDaSelecao(): number { return corEmNumero((this.ultimo?.opcoes.selecao ?? SELECAO_PADRAO).cor); }

  /** Leva a câmera até a peça (sem mudar o ângulo) e pisca o realce por 600 ms. */
  focar(id: string): void {
    const e = this.ultimo;
    if (!e) return;
    const o = porId(e.resultado.projeto, id);
    const g = this.grupos.get(id);
    let centro: Vector3 | null = null;
    if (g) { const b = new Box3().setFromObject(g); if (!b.isEmpty()) centro = b.getCenter(new Vector3()); }
    else if (o) { const c = caixaParaVista(e.resultado.projeto, o); if (c) centro = new Vector3(c.cx, (c.y0 + c.y1) / 2, c.cz); }
    if (!centro) return;
    this.voo = { de: this.controles.target.clone(), para: centro, inicio: performance.now() };
    if (g) {
      if (this.piscando) clearTimeout(this.piscando);
      this.piscando = setTimeout(() => { this.piscando = null; this.desenharPassagem(this.passagemId); this.pedir(); }, 600);
      this.desenharPassagem(id, this.corDaSelecao(), 1);
    }
    this.pedir();
  }

  /** Um passo do voo da câmera (300 ms, suavizado); devolve se ainda está voando. */
  private passoDoVoo(): boolean {
    const v = this.voo;
    if (!v) return false;
    const t = Math.min(1, (performance.now() - v.inicio) / 300), k = 1 - Math.pow(1 - t, 3);
    const alvo = v.de.clone().lerp(v.para, k), delta = alvo.clone().sub(this.controles.target);
    this.controles.target.add(delta);
    this.camera.position.add(delta);
    if (t >= 1) this.voo = null;
    return !!this.voo;
  }

  /** Alças do cano com tamanho mínimo na tela, para o mouse e o dedo acertarem de longe. */
  private ajustarAlcas(): void {
    const altura = this.renderer.domElement.clientHeight || 1;
    const fator = 2 * Math.tan((this.camera.fov * Math.PI) / 360) / altura;
    const p = new Vector3(), curvas = new Map<string, Object3D>();
    for (const m of this.grp.children) {
      if (!m.userData['h'] || !(m as Mesh).isMesh) continue;
      const r0 = ((m as Mesh).geometry as { parameters?: { radius?: number } }).parameters?.radius ?? 4;
      const px = m.getWorldPosition(p).distanceTo(this.camera.position) * fator;
      m.scale.setScalar(Math.max(1, (this.alcaPx * px) / r0));
      if (m.userData['h'] === 'w') curvas.set(m.userData['id'] as string, m);
    }
    // A seta de altura fica sempre logo acima da bolinha da curva, qualquer que seja o tamanho das duas.
    // Olhando de cima ela cobriria a curva (e não dá para arrastar na vertical): some nessa vista.
    const deCima = Math.abs(this.camera.getWorldDirection(p).y) > 0.85;
    for (const m of this.grp.children) {
      const w = m.userData['h'] === 'y' ? curvas.get(m.userData['id'] as string) : undefined;
      if (!w) continue;
      m.visible = !deCima;
      const rw = ((w as Mesh).geometry as unknown as { parameters: { radius: number } }).parameters.radius * w.scale.y;
      const g = (m as Mesh).geometry as unknown as { parameters: { radius: number; height: number } };
      m.position.set(w.position.x, w.position.y + rw + g.parameters.height * m.scale.y * 0.5 + rw * 0.3, w.position.z);
    }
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
    const contorno = new LineSegments(new EdgesGeometry(new BoxGeometry(rw, rh, rd)), m.linha(0x7f9a8b, 0.7));
    contorno.position.set(rw / 2, rh / 2, rd / 2);
    const gs = Math.max(rw, rd);
    const grade = new GridHelper(gs, Math.round(gs / 10), new Color(0x6f9a82), new Color(0x7f9a8b));
    // Meio transparente: marca os 10 cm sem pesar no fundo claro nem no escuro.
    grade.material.transparent = true;
    grade.material.opacity = 0.35;
    grade.position.set(gs / 2, 0.1, gs / 2);
    grade.userData['proprio'] = true;
    this.sala.add(piso, fundo, esq, contorno, grade);
  }

  destruir(): void {
    this.morto = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.piscando) clearTimeout(this.piscando);
    if (this.parando) clearTimeout(this.parando);
    this.observador.disconnect();
    this.controles.dispose();
    limpar(this.grp);
    limpar(this.sala);
    this.animacao.destruir();
    this.mats.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
