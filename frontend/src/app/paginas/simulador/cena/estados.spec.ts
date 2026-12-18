import { BoxGeometry, Group, Mesh, MeshBasicMaterial, BackSide, PlaneGeometry, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { adicionarContorno, limpar } from './construtor';
import { corEmNumero, corValida, CORES_DE_SELECAO, normalizarSelecao, SELECAO_PADRAO } from './estados';
import { Materiais } from './materiais';

describe('cores dos estados da seleção', () => {
  it('normaliza as preferências: cor #rrggbb em minúsculas e contorno conhecido; o resto vira o padrão', () => {
    expect(normalizarSelecao({ cor: '#00C2FF', contorno: 'forte' })).toEqual({ cor: '#00c2ff', contorno: 'forte' });
    expect(normalizarSelecao({ cor: 'red', contorno: 'grosso' })).toEqual(SELECAO_PADRAO);
    expect(normalizarSelecao(null)).toEqual(SELECAO_PADRAO);
    expect(normalizarSelecao({ contorno: 'fino' })).toEqual({ cor: SELECAO_PADRAO.cor, contorno: 'fino' });
  });

  it('valida e converte a cor', () => {
    expect(corValida('#ff2bd6')).toBe(true);
    expect(corValida('#00c2f')).toBe(false);
    expect(corValida(12)).toBe(false);
    expect(corEmNumero('#ff2bd6')).toBe(0xff2bd6);
  });

  it('as cores prontas são válidas e o padrão está entre elas', () => {
    expect(CORES_DE_SELECAO.every(c => corValida(c.cor))).toBe(true);
    expect(CORES_DE_SELECAO.map(c => c.cor)).toContain(SELECAO_PADRAO.cor);
  });
});

describe('contorno de seleção', () => {
  it('cada malha ganha uma casca maior, pelo lado de trás, com a espessura somada de cada lado', () => {
    const g = new Group(), mats = new Materiais();
    const tabua = new Mesh(new BoxGeometry(100, 2.5, 30));
    tabua.position.set(5, 10, 0);
    g.add(tabua);
    expect(adicionarContorno(g, 0xff2bd6, 1.2, mats)).toBe(1);
    const casca = g.children[1] as Mesh;
    expect(casca.userData['contorno']).toBe(1);
    expect(casca.userData['ghost']).toBe(1);
    expect(casca.geometry).toBe(tabua.geometry);
    expect(casca.position.toArray()).toEqual([5, 10, 0]);
    expect(casca.scale.x).toBeCloseTo(1 + 2.4 / 100, 9);
    expect(casca.scale.y).toBeCloseTo(1 + 2.4 / 2.5, 9);
    const m = casca.material as MeshBasicMaterial;
    expect(m.side).toBe(BackSide);
    expect(m.color.getHex()).toBe(0xff2bd6);
  });

  it('respeita a escala da malha e pula planos, fantasmas, invisíveis e tubos fora do centro', () => {
    const g = new Group(), mats = new Materiais();
    const bola = new Mesh(new BoxGeometry(10, 10, 10));
    bola.scale.set(2, 1, 1);
    const plano = new Mesh(new PlaneGeometry(10, 10));
    const fantasma = new Mesh(new BoxGeometry(5, 5, 5)); fantasma.userData['ghost'] = 1;
    const escondida = new Mesh(new BoxGeometry(5, 5, 5)); escondida.visible = false;
    const tubo = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(50, 0, 0)]), 4, 1, 4));
    g.add(bola, plano, fantasma, escondida, tubo);
    expect(adicionarContorno(g, 0xffffff, 1, mats)).toBe(1);
    const casca = g.children.at(-1) as Mesh;
    expect(casca.scale.x).toBeCloseTo(2 * (1 + 2 / 20), 9);
    expect(casca.scale.y).toBeCloseTo(1 + 2 / 10, 9);
    // chamar de novo não encasca a casca
    expect(adicionarContorno(g, 0xffffff, 1, mats)).toBe(1);
  });

  it('com véu, cada malha ganha também uma camada translúcida um fio maior, depois da casca', () => {
    const g = new Group(), mats = new Materiais();
    g.add(new Mesh(new BoxGeometry(10, 10, 10)));
    expect(adicionarContorno(g, 0xff2bd6, 1, mats, 1, 0.2)).toBe(1);
    const veu = g.children[2] as Mesh, m = veu.material as MeshBasicMaterial;
    expect(m.opacity).toBe(0.2);
    expect(m.depthWrite).toBe(false);
    expect(veu.scale.x).toBeCloseTo(1.03, 9);
    expect(veu.userData['ghost']).toBe(1);
    expect(adicionarContorno(g, 0xff2bd6, 1, mats, 1, 0.2)).toBe(1);
  });

  it('limpar não libera a geometria compartilhada pela casca antes da peça', () => {
    const g = new Group(), mats = new Materiais();
    const m = new Mesh(new BoxGeometry(10, 10, 10));
    g.add(m);
    adicionarContorno(g, 0xff2bd6, 1, mats);
    let liberou = 0;
    m.geometry.addEventListener('dispose', () => liberou++);
    limpar(g);
    expect(g.children).toHaveLength(0);
    expect(liberou).toBe(1);
  });
});
