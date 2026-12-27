import { peca, projetoCom } from './auxiliar';
import { BALDE, box, calcular, itensDeCompra, passosDaMontagem, porBalde, sifaoDe, tocouNoBalde, type Projeto } from './index';

const cena = (x = {}, s = {}, ...ps: any[]): Projeto => calcular(projetoCom(peca('b', 'lajota', { L: 57, W: 57, tijolo: 'bloco', andares: 2, x: 100, z: 60 }),
  peca('q', 'tanque', { L: 50, W: 50, H: 50, esp: 3, apoio: 'b', x: 103, z: 63, ...x }), peca('a', 'sifao', { em: 'q', ...s }), ...ps)).projeto;
const avisos = (p: Projeto): string => calcular(p).avisos.filter(a => a.pecaId === 'a').map(a => a.texto).join();

describe('sifão de limpeza', () => {
  it('a mangueira sai do tubo, passa por cima da parede e termina dentro do balde', () => {
    const p = cena(), s = sifaoDe(p, p.objs[2])!, q = box(p, p.objs[1]), t = box(p, p.objs[2]);
    expect(s.pts[0]).toEqual([t.cx, t.y1, t.cz]);
    for (const [x, y, z] of s.pts) if (Math.min(Math.abs(x - q.x0), Math.abs(x - q.x0 - q.w), Math.abs(z - q.z0), Math.abs(z - q.z0 - q.d)) < 3 && y > q.y0 && x > q.x0 - 3 && x < q.x0 + q.w + 3 && z > q.z0 - 3 && z < q.z0 + q.d + 3) expect(y).toBeGreaterThan(q.y1);
    const [x, y, z] = s.pts.at(-1)!;
    expect(y).toBeLessThan(BALDE.h);
    expect([x, z]).toEqual([s.balde.x, s.balde.z]);
    expect(avisos(p)).toBe('');
  });

  it('o balde vai para o lado com lugar, ou para o escolhido', () => {
    const p = cena(); expect(sifaoDe(p, p.objs[2])!.lado).toBe('frente');
    const cheio = cena({}, {}, peca('v', 'vaso', { x: 115, z: 125, D: 30 }));
    expect(sifaoDe(cheio, cheio.objs[2])).toMatchObject({ lado: 'dir', cabe: true });
    const esq = cena({}, { lado: 'esq' }); expect(sifaoDe(esq, esq.objs[2])!.balde.x).toBeLessThan(100);
    expect(avisos(cena({}, { lado: 'frente' }, peca('v', 'vaso', { x: 115, z: 125, D: 30 })))).toContain('não tem lugar');
  });

  it('perto da parede do cômodo, o balde desliza para caber ao lado; a lista diz o tamanho da mangueira', () => {
    const p = cena({}, { px: 50, pz: 100 }); p.cfg.rd = 117;
    const s = sifaoDe(p, p.objs[2])!;
    expect(s).toMatchObject({ lado: 'dir', cabe: true });
    expect(s.balde.z).toBe(117 - BALDE.d / 2);
    expect(s.mangueira).toBeGreaterThan(100);
    expect(itensDeCompra(calcular(cena())).find(i => i.key === 'sifao')!.detail).toMatch(/mangueira de pelo menos 1,\d m/);
  });

  it('o balde arrastado fica onde foi posto, dá a volta no tanque e vai junto com ele', () => {
    const p = cena(), o = p.objs[2], q = box(p, p.objs[1]);
    for (const [x, z, lado] of [[30, 88, 'esq'], [250, 90, 'dir'], [130, 140, 'frente'], [130, 20, 'fundo']] as const) {
      porBalde(p, o, x, z);
      const s = sifaoDe(p, o)!;
      expect(s).toMatchObject({ lado, balde: { x, z }, cabe: true });
      expect(s.pts.at(-1)!.filter((_, i) => i !== 1)).toEqual([x, z]);
      for (const [a, y, b] of s.pts.slice(13)) if (a > q.x0 && a < q.x0 + q.w && b > q.z0 && b < q.z0 + q.d) expect(y).toBeGreaterThan(q.y1);
    }
    p.objs[1].x += 10; expect(sifaoDe(p, o)!.balde).toEqual({ x: 140, z: 20 });
  });

  it('o balde não entra na base nem sai do cômodo e avisa quando fica em cima de outra peça', () => {
    const p = cena(), o = p.objs[2];
    porBalde(p, o, 105, 88); expect(sifaoDe(p, o)!.balde).toEqual({ x: 85, z: 88 });
    porBalde(p, o, -50, 9999); expect(sifaoDe(p, o)!.balde).toEqual({ x: 14, z: p.cfg.rd - 14 });
    expect(avisos(cena({}, { lado: 'livre', baldex: -100, baldez: 0 }, peca('v', 'vaso', { x: 20, z: 80, D: 30 })))).toContain('mesmo lugar de outra peça');
    expect(sifaoDe(cena({}, { lado: 'livre' }), cena({}, { lado: 'livre' }).objs[2])!.lado).toBe('frente');
    const apertado = cena({}, { lado: 'livre', baldex: 0, baldez: 0 }); Object.assign(apertado.cfg, { rw: 160, rd: 120 }); Object.assign(apertado.objs[0], { x: 10, z: 10, L: 140, W: 100 });
    expect(sifaoDe(apertado, apertado.objs[2])!.cabe).toBe(false);
    expect(porBalde(p, { ...o, em: '' }, 0, 0)).toBe(false);
    expect([tocouNoBalde(p, o, [30, 5, 30]), tocouNoBalde(p, o, [128, 40, 88]), tocouNoBalde(p, p.objs[1], [0, 0, 0]), tocouNoBalde(p, { ...o, em: '' }, [0, 0, 0])]).toEqual([true, false, false, false]);
  });

  it('avisa o aquário baixo demais e não desenha caminho sem recipiente', () => {
    const p = calcular(projetoCom(peca('q', 'aquario', { L: 60, W: 30, H: 30, x: 50, z: 40 }), peca('a', 'sifao', { em: 'q' }), peca('n', 'sifao'))).projeto;
    expect(avisos(p)).toContain('baixo demais');
    expect(sifaoDe(p, p.objs[2])).toBeNull();
  });

  it('compras e passo a passo de uso', () => {
    const p = cena();
    expect(itensDeCompra(calcular(p)).filter(i => ['sifao', 'baldeaq'].includes(i.key)).map(i => i.qty)).toEqual([1, 1]);
    expect(passosDaMontagem(p, p.objs[2]).map(s => s.id)).toEqual(['encher', 'limpar', 'repor']);
  });
});
