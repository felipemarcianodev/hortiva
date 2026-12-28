/** Fogo da churrasqueira no three.js: carvões, chamas, faíscas e fumaça em malhas instanciadas, que não recebem toque. */
import { Color, ConeGeometry, DodecahedronGeometry, Group, InstancedMesh, Material, MeshBasicMaterial, Object3D, SphereGeometry, type BufferGeometry } from 'three';
import type { Contexto } from '../../../../dominio';
import { animarCarvao, animarChama, animarFaisca, animarFumaca, BAFORADAS, FAISCAS, listarFogos, type Fogo, type Particula } from './descricao-fogo';

interface Camada { malha: InstancedMesh; quantos: (f: Fogo) => number; animar: (f: Fogo, i: number, t: number) => Particula; cores?: [Color, Color] }

/** Cone de altura 1 com o pé na origem, para a escala mexer só na ponta. */
function criarChama(): BufferGeometry {
  const g = new ConeGeometry(1, 1, 7);
  g.translate(0, 0.5, 0);
  return g;
}

export class AnimacaoDoFogo {
  readonly grupo = new Group();
  private readonly carvao = new DodecahedronGeometry(1);
  private readonly chama = criarChama();
  private readonly bola = new SphereGeometry(1, 10, 8);
  private readonly matBrasa = new MeshBasicMaterial({ color: '#ffffff' });
  private readonly matChama = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false });
  private readonly matFumaca = new MeshBasicMaterial({ color: '#7d8488', transparent: true, opacity: 0.07, depthWrite: false });
  private readonly aux = new Object3D();
  private readonly cor = new Color();
  private fogos: Fogo[] = [];
  private camadas: Camada[] = [];

  get ativa(): boolean { return this.camadas.length > 0; }

  montar(ctx: Contexto): void {
    this.limpar();
    this.fogos = listarFogos(ctx);
    if (!this.fogos.length) return;
    this.criarCamada(this.carvao, this.matBrasa, f => f.carvoes, animarCarvao, ['#3a120a', '#ff6a1f']);
    this.criarCamada(this.chama, this.matChama, f => f.chamas, animarChama, ['#ff4a12', '#ffc93d']);
    this.criarCamada(this.bola, this.matBrasa, () => FAISCAS, animarFaisca, ['#ff5a1a', '#ffe08a']);
    this.criarCamada(this.bola, this.matFumaca, () => BAFORADAS, animarFumaca);
  }

  private criarCamada(g: BufferGeometry, m: Material, quantos: Camada['quantos'], animar: Camada['animar'], cores?: [string, string]): void {
    const malha = new InstancedMesh(g, m, this.fogos.reduce((s, f) => s + quantos(f), 0));
    malha.frustumCulled = false;
    this.grupo.add(malha);
    this.camadas.push({ malha, quantos, animar, ...(cores ? { cores: [new Color(cores[0]), new Color(cores[1])] as [Color, Color] } : {}) });
  }

  /** Põe cada peça do fogo no lugar e na cor do instante `t`, em segundos. */
  avancar(t: number): void {
    for (const c of this.camadas) {
      let k = 0;
      for (const f of this.fogos) for (let i = 0; i < c.quantos(f); i++, k++) {
        const p = c.animar(f, i, t);
        this.aux.position.set(...p.pos);
        this.aux.scale.set(...p.escala);
        this.aux.updateMatrix();
        c.malha.setMatrixAt(k, this.aux.matrix);
        if (c.cores) c.malha.setColorAt(k, this.cor.lerpColors(c.cores[0], c.cores[1], Math.min(1, Math.max(0, p.calor))));
      }
      c.malha.instanceMatrix.needsUpdate = true;
      if (c.malha.instanceColor) c.malha.instanceColor.needsUpdate = true;
    }
  }

  limpar(): void {
    for (const c of this.camadas) { this.grupo.remove(c.malha); c.malha.dispose(); }
    this.camadas = [];
    this.fogos = [];
  }

  destruir(): void {
    this.limpar();
    [this.carvao, this.chama, this.bola, this.matBrasa, this.matChama, this.matFumaca].forEach(x => x.dispose());
  }
}
