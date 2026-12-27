/** Transforma as descrições puras (`descricao.ts`, `guias.ts`) em objetos do three.js. */
import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, EdgesGeometry, Float32BufferAttribute, Group, Line,
  LineSegments, Mesh, Object3D, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import type { DescCena, GeoDesc, LinhaDesc, MalhaDesc, Vet } from './descricao';
import type { Folha } from './descricao-aquario';
import type { Bola } from './descricao-horta';
import type { Guias } from './guias';
import type { Materiais } from './materiais';

const v3 = (a: number[]): Vector3 => new Vector3(a[0], a[1], a[2]);

const SEGMENTOS = 3;

/** Todas as folhas numa geometria só, com as duas faces. As normais para cima dão luz igual nos dois lados. */
function geometriaDasFolhas(folhas: Folha[]): BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  for (const f of folhas) {
    const deitada = f.inc > 1.5, s = deitada ? 2 : SEGMENTOS, i0 = pos.length / 3, dx = Math.cos(f.giro), dz = -Math.sin(f.giro);
    let r = 0, y = 0;
    for (let k = 0; k <= s; k++) {
      // Estreita na base, larga no meio e quase fechada na ponta.
      const l = f.larg / 2 * Math.sin(Math.PI * (0.14 + 0.8 * k / s));
      const x = f.base[0] + dx * r, z = f.base[2] + dz * r;
      pos.push(x + dz * l, f.base[1] + y, z - dx * l, x - dz * l, f.base[1] + y, z + dx * l);
      const a = f.inc + f.curva * (k + 0.5) / s;
      r += Math.sin(a) * f.comp / s; y += Math.cos(a) * f.comp / s;
      if (k < s) { const i = i0 + 2 * k; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 1, i, i + 2, i + 3, i + 1); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setIndex(idx);
  return g;
}

/** Várias bolas numa geometria só: miolos de flor e frutos. */
function geometriaDasBolas(bolas: Bola[]): BufferGeometry {
  const molde = new SphereGeometry(1, 8, 6), p = molde.getAttribute('position').array, n = molde.getAttribute('normal').array, idx = molde.getIndex()!.array;
  const pos: number[] = [], nor: number[] = [], ind: number[] = [];
  for (const b of bolas) {
    const i0 = pos.length / 3;
    for (let i = 0; i < p.length; i++) { pos.push(p[i] * b.r + b.c[i % 3]); nor.push(n[i]); }
    for (let i = 0; i < idx.length; i++) ind.push(i0 + idx[i]);
  }
  molde.dispose();
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setIndex(ind);
  return g;
}

export function criarGeometria(g: GeoDesc): BufferGeometry {
  switch (g.t) {
    case 'caixa': return new BoxGeometry(...g.s);
    case 'cilindro': return new CylinderGeometry(g.rs, g.ri, g.h, g.seg, 1, !!g.aberto);
    case 'esfera': return new SphereGeometry(g.r, g.ws, g.hs);
    case 'cone': return new ConeGeometry(g.r, g.h, g.seg, 1, !!g.aberto);
    case 'plano': return new PlaneGeometry(g.w, g.h);
    case 'bolas': return geometriaDasBolas(g.bolas);
    case 'folhas': return geometriaDasFolhas(g.folhas);
    case 'tubo': return new TubeGeometry(new CatmullRomCurve3(g.pts.map(v3)), 48, g.raio, 8, false);
  }
}

/** Cria a malha (e as bordas, quando houver) e as adiciona ao grupo. */
export function adicionarMalha(grupo: Object3D, d: MalhaDesc, mats: Materiais): Mesh {
  const geo = criarGeometria(d.geo);
  const m = new Mesh(geo, mats.mat(d.mat));
  m.position.set(...d.pos);
  if (d.rot) m.rotation.set(...d.rot);
  if (d.esc) m.scale.set(...d.esc);
  if (d.id) m.userData['id'] = d.id;
  if (d.fantasma) m.userData['ghost'] = 1;
  if (d.mov) m.userData['mov'] = d.mov;
  if (d.altMov) m.userData['altMov'] = d.altMov;
  if (d.semContorno) m.userData['semContorno'] = 1;
  if (d.alca) m.userData['h'] = d.alca;
  if (d.invisivel) m.visible = false;
  if (d.ordem !== undefined) m.renderOrder = d.ordem;
  grupo.add(m);
  if (d.bordas) {
    const l = new LineSegments(new EdgesGeometry(geo), mats.linha(d.bordas.cor, d.bordas.op));
    l.position.copy(m.position);
    grupo.add(l);
  }
  return m;
}

export function adicionarLinha(grupo: Object3D, d: LinhaDesc, mats: Materiais): void {
  const geo = new BufferGeometry().setFromPoints(d.pts.map(v3));
  grupo.add(new Line(geo, mats.linha(d.cor, d.op)));
}

/** Linha pontilhada de uma régua ou cota. */
export function linhaTracejada(grupo: Object3D, a: Vet, b: Vet, cor: number, op: number, ds: number, mats: Materiais): void {
  const l = new Line(new BufferGeometry().setFromPoints([v3(a), v3(b)]), mats.tracejado(cor, op, ds));
  l.computeLineDistances();
  grupo.add(l);
}

export function adicionarGuias(grupo: Object3D, g: Guias, mats: Materiais): void {
  g.linhas.forEach(l => linhaTracejada(grupo, l.a, l.b, l.cor, l.op, l.ds, mats));
  g.sprites.forEach(s => { const sp = mats.sprite(s.texto, s.H, s.fg, s.bg); sp.position.set(...s.pos); grupo.add(sp); });
}

/** Adiciona tudo de uma descrição ao grupo (malhas, linhas, textos e etiquetas). */
export function adicionarDescricao(grupo: Object3D, d: DescCena, mats: Materiais): void {
  d.malhas.forEach(m => adicionarMalha(grupo, m, mats));
  d.linhas.forEach(l => adicionarLinha(grupo, l, mats));
  d.sprites.forEach(s => { const sp = mats.sprite(s.texto, s.H, s.fg, s.bg); sp.position.set(...s.pos); grupo.add(sp); });
  d.rotulos.forEach(r => { const m = mats.rotulo(r.texto, r.dim, r.maxW, r.maxH); m.position.set(...r.pos); grupo.add(m); });
}

/** Libera as geometrias de um grupo e esvazia (os materiais ficam no cache). */
/**
 * Contorno de seleção (Hortiva), com véu translúcido opcional (`veu` = opacidade): para cada malha visível da peça, uma casca um pouco maior, desenhada pelo lado
 * de trás. Só a borda em volta da peça aparece, com `espessura` cm de cada lado. Malhas achatadas (planos),
 * fantasmas e as que não ficam centradas na origem (tubos) não ganham casca.
 */
export function adicionarContorno(grupo: Object3D, cor: number, espessura: number, mats: Materiais, op = 1, veu = 0): number {
  const malhas: Mesh[] = [];
  grupo.traverse(x => { if ((x as Mesh).isMesh && x.visible && !x.userData['ghost'] && !x.userData['contorno'] && !x.userData['semContorno']) malhas.push(x as Mesh); });
  const mat = mats.contorno(cor, op);
  let n = 0;
  for (const m of malhas) {
    const g = m.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox!, tam = new Vector3(), centro = new Vector3();
    b.getSize(tam); b.getCenter(centro);
    if (centro.length() > 0.5 || Math.min(tam.x, tam.y, tam.z) < 0.05) continue;
    const f = (s: number, e: number): number => 1 + 2 * espessura / Math.max(0.05, s * Math.abs(e));
    const f2 = (s: number, e: number): number => 1 + 0.3 / Math.max(0.05, s * Math.abs(e));
    const casca = new Mesh(g, mat);
    casca.position.copy(m.position);
    casca.rotation.copy(m.rotation);
    casca.scale.set(m.scale.x * f(tam.x, m.scale.x), m.scale.y * f(tam.y, m.scale.y), m.scale.z * f(tam.z, m.scale.z));
    casca.userData['contorno'] = 1;
    casca.userData['ghost'] = 1;
    casca.renderOrder = m.renderOrder;
    m.parent!.add(casca);
    if (veu > 0) {
      // Véu um fio maior que a peça (0,15 cm de cada lado), para não brigar com a superfície dela.
      const v = new Mesh(g, mats.veu(cor, veu));
      v.position.copy(m.position);
      v.rotation.copy(m.rotation);
      v.scale.set(m.scale.x * f2(tam.x, m.scale.x), m.scale.y * f2(tam.y, m.scale.y), m.scale.z * f2(tam.z, m.scale.z));
      v.userData['contorno'] = 1;
      v.userData['ghost'] = 1;
      v.renderOrder = m.renderOrder + 1;
      m.parent!.add(v);
    }
    n++;
  }
  return n;
}

export function limpar(g: Object3D): void {
  while (g.children.length) {
    const m = g.children.pop()!;
    m.traverse(x => {
      // A casca do contorno usa a geometria da própria peça: quem libera é a peça.
      if (!x.userData['contorno']) (x as Mesh).geometry?.dispose();
      // Ajudantes do three (grade, caixa de seleção) criam o próprio material: só eles são liberados aqui.
      if (x.userData['proprio']) ((x as Mesh).material as { dispose(): void }).dispose();
    });
  }
}

export const novoGrupo = (): Group => new Group();
