/** Peixes, gotas, bolhas e o fogo da churrasqueira no three.js: malhas instanciadas, num grupo à parte que não recebe toque. As plantas se mexem na própria malha da peça. */
import { type BufferAttribute, type Mesh, ConeGeometry, Group, Material, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, SphereGeometry, Color, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { circuitoDaAgua, type Contexto } from '../../../../dominio';
import { balanco, bolhas, cardumes, correntes, correntesDoSifao, deriva, posicaoDaBolha, posicaoDaGota, posicaoDoPeixe, type Bolhas, type Cardume, type Corrente } from './descricao-animacao';
import { AnimacaoDoFogo } from './animacao-fogo';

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
  private readonly fogo = new AnimacaoDoFogo();
  private readonly peixe = geometriaDoPeixe();
  private readonly gota = new SphereGeometry(1, 8, 6);
  private readonly matPeixe = new MeshBasicMaterial({ color: '#ffffff' });
  private readonly matGota = new MeshLambertMaterial({ color: '#4db8ee', emissive: '#0c4a70' });
  private readonly matBolha = new MeshLambertMaterial({ color: '#eaf8ff', emissive: '#7fb4cc', transparent: true, opacity: 0.8 });
  private readonly matSujeira = new MeshLambertMaterial({ color: '#5a3d22', emissive: '#1d1208' });
  private readonly aux = new Object3D();
  private lista: { cardumes: Cardume[]; correntes: Corrente[]; sujeira: Corrente[]; bolhas: Bolhas[] } = { cardumes: [], correntes: [], sujeira: [], bolhas: [] };
  /** Malhas com `mov` na cena: plantas e lemna guardam a posição de repouso de cada ponto. */
  private vivas: Array<{ m: Mesh; repouso: Float32Array; altura: number; fase: number }> = [];
  private luzes: Object3D[] = [];
  private peixes: InstancedMesh | null = null;
  private gotas: InstancedMesh | null = null;
  private ar: InstancedMesh | null = null;
  private sujeira: InstancedMesh | null = null;

  /** Há algo se mexendo? Sem isso a cena não pede quadros. */
  get ativa(): boolean { return !!this.peixes || !!this.gotas || !!this.ar || !!this.sujeira || this.vivas.length > 0 || this.luzes.length > 0 || this.fogo.ativa; }

  /** `raiz` é o grupo das peças já desenhadas, onde estão as plantas. */
  montar(ctx: Contexto, raiz?: Object3D): void {
    this.limpar();
    this.fogo.montar(ctx);
    if (this.fogo.ativa) this.grupo.add(this.fogo.grupo);
    const sifao = correntesDoSifao(ctx);
    this.lista = { cardumes: cardumes(ctx), correntes: [...correntes(ctx, circuitoDaAgua(ctx)), ...sifao.agua], sujeira: sifao.sujeira, bolhas: bolhas(ctx) };
    const nova = (g: BufferGeometry, m: Material, n: number): InstancedMesh | null => {
      if (!n) return null;
      const x = new InstancedMesh(g, m, n);
      x.frustumCulled = false;
      this.grupo.add(x);
      return x;
    };
    this.peixes = nova(this.peixe, this.matPeixe, this.lista.cardumes.reduce((s, c) => s + c.n, 0));
    this.gotas = nova(this.gota, this.matGota, this.lista.correntes.reduce((s, c) => s + c.n, 0));
    this.sujeira = nova(this.gota, this.matSujeira, this.lista.sujeira.reduce((s, c) => s + c.n, 0));
    this.ar = nova(this.gota, this.matBolha, this.lista.bolhas.reduce((s, b) => s + b.n, 0));
    const fases = new Map<string, number>();
    raiz?.traverse(x => {
      const mov = x.userData['mov'];
      if (mov === 'pisca') this.luzes.push(x);
      else if (mov) {
        const m = x as Mesh, repouso = Float32Array.from(m.geometry.getAttribute('position').array);
        let altura = +(m.userData['altMov'] ?? 0);
        for (let i = 1; i < repouso.length; i += 3) altura = Math.max(altura, repouso[i]);
        // As malhas da mesma peça têm a mesma fase: a flor acompanha a haste.
        const id = String(m.userData['id']), fase = fases.get(id) ?? fases.size * 1.9;
        fases.set(id, fase);
        this.vivas.push({ m, repouso, altura, fase });
      }
    });
    for (let i = 0; this.peixes && i < this.peixes.count; i++) this.peixes.setColorAt(i, new Color(CORES[i % CORES.length]));
  }

  /** Põe o fogo, cada peixe, gota e bolha e as plantas no lugar do instante `t`, em segundos. */
  avancar(t: number): void {
    this.fogo.avancar(t);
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
    k = 0;
    for (const c of this.lista.sujeira) for (let i = 0; i < c.n; i++) {
      a.position.set(...posicaoDaGota(c, i, t + c.raio * 7));
      a.scale.setScalar(c.raio);
      a.updateMatrix();
      this.sujeira!.setMatrixAt(k++, a.matrix);
    }
    if (this.sujeira) this.sujeira.instanceMatrix.needsUpdate = true;
    k = 0;
    for (const b of this.lista.bolhas) for (let i = 0; i < b.n; i++) {
      const { pos, raio } = posicaoDaBolha(b, i, t);
      a.position.set(...pos);
      a.scale.setScalar(raio);
      a.updateMatrix();
      this.ar!.setMatrixAt(k++, a.matrix);
    }
    if (this.ar) this.ar.instanceMatrix.needsUpdate = true;
    this.balancarPlantas(t);
    // A luz do termostato cresce e diminui, como a do aparelho quando está ligado.
    for (const l of this.luzes) l.scale.setScalar(1 + 0.35 * Math.sin(t * 3));
    if (this.peixes) this.peixes.instanceMatrix.needsUpdate = true;
    if (this.gotas) this.gotas.instanceMatrix.needsUpdate = true;
  }

  /** Plantas balançam com o pé parado; a lemna deriva com a água. */
  private balancarPlantas(t: number): void {
    for (const v of this.vivas) {
      const p = v.m.geometry.getAttribute('position') as BufferAttribute, q = v.repouso, boia = v.m.userData['mov'] === 'boia';
      for (let i = 0; i < p.count; i++) {
        const x = q[3 * i], y = q[3 * i + 1], z = q[3 * i + 2];
        const [dx, dy, dz] = boia ? deriva(x, z, t) : (([bx, bz]) => [bx, 0, bz])(balanco(x, y, z, v.altura, t, v.fase));
        p.setXYZ(i, x + dx, y + dy, z + dz);
      }
      p.needsUpdate = true;
    }
  }

  limpar(): void {
    this.fogo.limpar();
    this.grupo.remove(this.fogo.grupo);
    for (const m of [this.peixes, this.gotas, this.ar, this.sujeira]) if (m) { this.grupo.remove(m); m.dispose(); }
    this.peixes = this.gotas = this.ar = this.sujeira = null;
    this.vivas = [];
    this.luzes = [];
    this.lista = { cardumes: [], correntes: [], sujeira: [], bolhas: [] };
  }

  destruir(): void {
    this.limpar();
    this.fogo.destruir();
    [this.peixe, this.gota, this.matPeixe, this.matGota, this.matBolha, this.matSujeira].forEach(x => x.dispose());
  }
}
