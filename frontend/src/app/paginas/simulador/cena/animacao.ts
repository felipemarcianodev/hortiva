/** Peixes e gotas da animação no three.js: duas malhas instanciadas, num grupo à parte que não recebe toque. */
import { ConeGeometry, Group, Material, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, SphereGeometry, Color, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { circuitoDaAgua, type Contexto } from '../../../../dominio';
import { cardumes, correntes, posicaoDaGota, posicaoDoPeixe, type Cardume, type Corrente } from './descricao-animacao';

const CORES = ['#ff8a3d', '#ffb347', '#f25c3b', '#ffd9a8'];

/** Peixe de comprimento 1, com o focinho para +X: corpo oval e a cauda achatada. */
function geometriaDoPeixe(): BufferGeometry {
  const corpo = new SphereGeometry(0.5, 12, 8);
  corpo.scale(0.8, 0.42, 0.26);
  const cauda = new ConeGeometry(0.2, 0.3, 8);
  cauda.rotateZ(-Math.PI / 2);
  cauda.scale(1, 1, 0.2);
  cauda.translate(-0.45, 0, 0);
  const g = mergeGeometries([corpo, cauda])!;
  corpo.dispose();
  cauda.dispose();
  return g;
}

export class AnimacaoDaAgua {
  readonly grupo = new Group();
  private readonly peixe = geometriaDoPeixe();
  private readonly gota = new SphereGeometry(1, 8, 6);
  private readonly matPeixe = new MeshBasicMaterial({ color: '#ffffff' });
  private readonly matGota = new MeshLambertMaterial({ color: '#4db8ee', emissive: '#0c4a70' });
  private readonly aux = new Object3D();
  private lista: { cardumes: Cardume[]; correntes: Corrente[] } = { cardumes: [], correntes: [] };
  private peixes: InstancedMesh | null = null;
  private gotas: InstancedMesh | null = null;

  /** Há algo se mexendo? Sem isso a cena não pede quadros. */
  get ativa(): boolean { return !!this.peixes || !!this.gotas; }

  montar(ctx: Contexto): void {
    this.limpar();
    this.lista = { cardumes: cardumes(ctx), correntes: correntes(ctx, circuitoDaAgua(ctx)) };
    const nova = (g: BufferGeometry, m: Material, n: number): InstancedMesh | null => {
      if (!n) return null;
      const x = new InstancedMesh(g, m, n);
      x.frustumCulled = false;
      this.grupo.add(x);
      return x;
    };
    this.peixes = nova(this.peixe, this.matPeixe, this.lista.cardumes.reduce((s, c) => s + c.n, 0));
    this.gotas = nova(this.gota, this.matGota, this.lista.correntes.reduce((s, c) => s + c.n, 0));
    for (let i = 0; this.peixes && i < this.peixes.count; i++) this.peixes.setColorAt(i, new Color(CORES[i % CORES.length]));
  }

  /** Põe cada peixe e cada gota no lugar do instante `t`, em segundos. */
  passo(t: number): void {
    const a = this.aux;
    let k = 0;
    for (const c of this.lista.cardumes) for (let i = 0; i < c.n; i++) {
      const { pos, giro } = posicaoDoPeixe(c, i, t);
      a.position.set(...pos);
      a.rotation.set(0, giro, 0);
      a.scale.setScalar(c.tamanho);
      a.updateMatrix();
      this.peixes!.setMatrixAt(k++, a.matrix);
    }
    k = 0;
    a.rotation.set(0, 0, 0);
    for (const c of this.lista.correntes) for (let i = 0; i < c.n; i++) {
      a.position.set(...posicaoDaGota(c, i, t));
      a.scale.set(c.raio, c.raio * (c.cai ? 1.8 : 1), c.raio);
      a.updateMatrix();
      this.gotas!.setMatrixAt(k++, a.matrix);
    }
    if (this.peixes) this.peixes.instanceMatrix.needsUpdate = true;
    if (this.gotas) this.gotas.instanceMatrix.needsUpdate = true;
  }

  limpar(): void {
    for (const m of [this.peixes, this.gotas]) if (m) { this.grupo.remove(m); m.dispose(); }
    this.peixes = this.gotas = null;
    this.lista = { cardumes: [], correntes: [] };
  }

  destruir(): void {
    this.limpar();
    [this.peixe, this.gota, this.matPeixe, this.matGota].forEach(x => x.dispose());
  }
}
