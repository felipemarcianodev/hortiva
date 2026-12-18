import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { calcular, carregarProjeto } from '../../../../dominio';
import { peca } from '../../../../dominio/auxiliar';
import { caixaDasMalhas, CHAVE_E2E, instalarGanchoSeAtivo, projetarNaTela, type DependenciasDoGancho, type GanchoE2E } from './gancho-e2e';

const ret = { left: 10, top: 20, width: 800, height: 600 };

function camera(): PerspectiveCamera {
  const c = new PerspectiveCamera(40, ret.width / ret.height, 1, 8000);
  c.position.set(150, 400, 500);
  c.lookAt(150, 0, 100);
  return c;
}

function malha(id: string, x: number, y: number, z: number, extra: Record<string, unknown> = {}): Mesh {
  const m = new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial());
  m.position.set(x, y, z);
  m.userData['id'] = id;
  Object.assign(m.userData, extra);
  return m;
}

function dependencias(): DependenciasDoGancho {
  const resultado = calcular(carregarProjeto({
    cfg: {}, seq: 100,
    objs: [peca('b1', 'bancada', { x: 50, z: 50, L: 120, W: 60, H: 90, nprat: 1 })],
  }));
  const raiz = new Group();
  raiz.add(malha('b1', 100, 45, 80), malha('b1', 500, 0, 0, { ghost: 1 }), malha('o2', 0, 0, 0, { h: 'w' }));
  const tela = { getBoundingClientRect: () => ({ ...ret }) } as unknown as HTMLElement;
  return { camera: camera(), tela, raiz, resultado: () => resultado };
}

describe('gancho de teste da cena', () => {
  it('projeta o ponto que a câmera mira no centro do retângulo da tela', () => {
    const p = projetarNaTela([150, 0, 100], camera(), ret)!;
    expect(p.x).toBeCloseTo(ret.left + ret.width / 2, 3);
    expect(p.y).toBeCloseTo(ret.top + ret.height / 2, 3);
  });

  it('devolve null para ponto atrás da câmera', () => {
    expect(projetarNaTela([150, 400, 5000], camera(), ret)).toBeNull();
  });

  it('a caixa das malhas ignora fantasmas e alças, e a alça é pedida à parte', () => {
    const { raiz } = dependencias();
    const c = caixaDasMalhas(raiz, 'b1')!;
    expect(c.max.x).toBeLessThan(200);
    expect(caixaDasMalhas(raiz, 'o2')).toBeNull();
    expect(caixaDasMalhas(raiz, 'o2', 'w')).not.toBeNull();
    expect(caixaDasMalhas(raiz, 'nao-existe')).toBeNull();
  });

  it('sem a chave de teste nada é publicado', () => {
    const janela: { localStorage: { getItem: (k: string) => string | null }; __hortivaE2E?: GanchoE2E } = { localStorage: { getItem: () => null } };
    expect(instalarGanchoSeAtivo(janela, dependencias())).toBeNull();
    expect(janela.__hortivaE2E).toBeUndefined();
  });

  it('armazenamento que lança erro também deixa o gancho desligado', () => {
    const janela = { localStorage: { getItem: () => { throw new Error('bloqueado'); } } };
    expect(instalarGanchoSeAtivo(janela, dependencias())).toBeNull();
  });

  it('com a chave ligada publica o gancho, que só lê o estado, e a função de remoção o retira', () => {
    const janela: { localStorage: { getItem: (k: string) => string | null }; __hortivaE2E?: GanchoE2E } = {
      localStorage: { getItem: k => (k === CHAVE_E2E ? '1' : null) },
    };
    const remover = instalarGanchoSeAtivo(janela, dependencias())!;
    const g = janela.__hortivaE2E!;
    expect(g.pronto).toBe(true);
    expect(g.projeto()!.objs[0].id).toBe('b1');
    expect(g.projeto()).not.toBe(g.projeto());
    expect(g.avisos()).toEqual(expect.any(Array));
    expect(g.pecaNaTela('b1')).not.toBeNull();
    expect(g.pecaNaTela('b1', 'centro')!.y).toBeGreaterThan(g.pecaNaTela('b1', 'topo')!.y);
    expect(g.pecaNaTela('fantasma')).toBeNull();
    expect(g.nivelNaTela('b1', 0)).not.toBeNull();
    expect(g.nivelNaTela('b1', 9)).toBeNull();
    expect(g.nivelNaTela('nao-existe', 0)).toBeNull();
    expect(g.alcaNaTela('o2', 'w')).not.toBeNull();
    expect(g.alcaNaTela('o2', 'a')).toBeNull();
    remover();
    expect(janela.__hortivaE2E).toBeUndefined();
  });
});
