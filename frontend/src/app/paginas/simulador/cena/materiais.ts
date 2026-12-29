/** Materiais, linhas e texturas de texto do three.js, em cache e liberados juntos (port de mat, dashM, txt e label do protótipo). */
import {
  BackSide, CanvasTexture, DoubleSide, FrontSide, LineBasicMaterial, LineDashedMaterial, Material, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  PlaneGeometry, Sprite, SpriteMaterial, Texture,
} from 'three';
import type { MatDesc } from './descricao';

function retanguloArredondado(cx: CanvasRenderingContext2D, w: number, h: number, r: number): void {
  cx.beginPath();
  cx.moveTo(r, 0);
  cx.arcTo(w, 0, w, h, r);
  cx.arcTo(w, h, 0, h, r);
  cx.arcTo(0, h, 0, 0, r);
  cx.arcTo(0, 0, w, 0, r);
  cx.fill();
}

export class Materiais {
  private readonly materiais = new Map<string, Material>();
  private readonly texturas: Texture[] = [];
  private readonly sprites = new Map<string, { m: SpriteMaterial; ar: number }>();
  private readonly rotulos = new Map<string, { m: MeshBasicMaterial; ar: number }>();

  mat(d: MatDesc): MeshLambertMaterial {
    const op = d.op ?? 1;
    const k = `${d.cor}|${op}|${d.em ?? ''}|${d.semEscritaProf ? 1 : 0}|${d.semTesteProf ? 1 : 0}|${d.doisLados ? 1 : 0}`;
    let m = this.materiais.get(k) as MeshLambertMaterial | undefined;
    if (!m) {
      m = new MeshLambertMaterial({
        color: d.cor, transparent: op < 1, opacity: op, emissive: d.em ?? 0x000000,
        depthWrite: op >= 0.5 && !d.semEscritaProf, depthTest: !d.semTesteProf, side: d.doisLados ? DoubleSide : FrontSide,
      });
      this.materiais.set(k, m);
    }
    return m;
  }

  /** Casca do contorno de seleção: só as faces de trás, numa cor chapada, para virar uma borda em volta da peça. */
  contorno(cor: number, op = 1): MeshBasicMaterial {
    const k = `c${cor}|${op}`;
    let m = this.materiais.get(k) as MeshBasicMaterial | undefined;
    if (!m) { m = new MeshBasicMaterial({ color: cor, side: BackSide, transparent: op < 1, opacity: op, depthWrite: op >= 1 }); this.materiais.set(k, m); }
    return m;
  }

  /** Véu translúcido da cor de seleção sobre a peça: ajuda onde a borda fica fina (lados de um tambor, por exemplo). */
  veu(cor: number, op: number): MeshBasicMaterial {
    const k = `v${cor}|${op}`;
    let m = this.materiais.get(k) as MeshBasicMaterial | undefined;
    if (!m) { m = new MeshBasicMaterial({ color: cor, transparent: true, opacity: op, depthWrite: false }); this.materiais.set(k, m); }
    return m;
  }

  tracejado(cor: number, op: number, ds: number): LineDashedMaterial {
    const k = `d${cor}|${op}|${ds}`;
    let m = this.materiais.get(k) as LineDashedMaterial | undefined;
    if (!m) { m = new LineDashedMaterial({ color: cor, transparent: true, opacity: op, dashSize: ds, gapSize: ds * 0.8 }); this.materiais.set(k, m); }
    return m;
  }

  linha(cor: number, op: number): LineBasicMaterial {
    const k = `l${cor}|${op}`;
    let m = this.materiais.get(k) as LineBasicMaterial | undefined;
    if (!m) { m = new LineBasicMaterial({ color: cor, transparent: true, opacity: op }); this.materiais.set(k, m); }
    return m;
  }

  /** Texto sempre voltado para a câmera (cotas e réguas). */
  sprite(t: string, H: number, fg: string, bg: string): Sprite {
    const k = `${t}|${fg}|${bg}`;
    let L = this.sprites.get(k);
    if (!L) {
      const fs = 48, cv = document.createElement('canvas'), cx = cv.getContext('2d')!;
      cx.font = `700 ${fs}px system-ui,sans-serif`;
      const w = Math.ceil(cx.measureText(t).width) + 24, h = fs + 16;
      cv.width = w; cv.height = h;
      cx.font = `700 ${fs}px system-ui,sans-serif`;
      if (bg) { cx.fillStyle = bg; retanguloArredondado(cx, w, h, 12); }
      cx.fillStyle = fg; cx.textBaseline = 'middle'; cx.fillText(t, 12, h / 2 + 2);
      const tx = new CanvasTexture(cv);
      this.texturas.push(tx);
      L = { m: new SpriteMaterial({ map: tx, depthTest: false, transparent: true }), ar: w / h };
      this.sprites.set(k, L);
    }
    const sp = new Sprite(L.m);
    sp.scale.set(H * L.ar, H, 1);
    sp.renderOrder = 6;
    sp.raycast = () => undefined;
    return sp;
  }

  /** Etiqueta de nome colada na frente do recipiente. */
  rotulo(t: string, dim: boolean, maxW: number, maxH: number): Mesh {
    const ls = t.split('\n'), k = t + (dim ? '|d' : '');
    let L = this.rotulos.get(k);
    if (!L) {
      const fs = 64, lh = fs * 1.18, cv = document.createElement('canvas'), cx = cv.getContext('2d')!;
      const F = (i: number) => `${i ? 600 : 700} ${i ? fs * 0.82 : fs}px system-ui,sans-serif`;
      let w = 0;
      ls.forEach((l, i) => { cx.font = F(i); w = Math.max(w, cx.measureText(l).width); });
      w = Math.ceil(w) + 44;
      const h = Math.ceil(lh * ls.length) + 26;
      cv.width = w; cv.height = h;
      cx.fillStyle = 'rgba(16,28,22,.78)';
      retanguloArredondado(cx, w, h, 18);
      cx.textBaseline = 'middle'; cx.textAlign = 'center';
      ls.forEach((l, i) => { cx.font = F(i); cx.fillStyle = i ? '#cfe3d6' : '#f4f7f4'; cx.fillText(l, w / 2, 13 + lh * (i + 0.5) + 2); });
      const tx = new CanvasTexture(cv);
      tx.anisotropy = 4;
      this.texturas.push(tx);
      L = { m: new MeshBasicMaterial({ map: tx, transparent: true, opacity: dim ? 0.3 : 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), ar: w / h };
      this.rotulos.set(k, L);
    }
    let W = maxW, H = W / L.ar;
    if (H > maxH) { H = maxH; W = H * L.ar; }
    const m = new Mesh(new PlaneGeometry(W, H), L.m);
    m.raycast = () => undefined;
    m.renderOrder = 3;
    return m;
  }

  dispose(): void {
    this.materiais.forEach(m => m.dispose());
    this.sprites.forEach(s => s.m.dispose());
    this.rotulos.forEach(s => s.m.dispose());
    this.texturas.forEach(t => t.dispose());
    this.materiais.clear(); this.sprites.clear(); this.rotulos.clear(); this.texturas.length = 0;
  }
}
