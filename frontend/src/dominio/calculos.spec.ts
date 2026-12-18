import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { minFlow, pack, peso, pesoProprio, rodInfo, vol } from './calculos';
import { itensDeCompra } from './compras';
import { resumir } from './resumo';
import { fmt } from './util';

describe('vol e minFlow', () => {
  it('usa o volume informado quando existe', () => {
    expect(vol(peca('a', 'tambor', { vol: 200 }) as never)).toBe(200);
  });
  it('calcula o volume do aquário em litros', () => {
    expect(vol({ type: 'aquario', L: 60, W: 30, H: 30 } as never)).toBeCloseTo(54, 6);
  });
  it('calcula a caixa d\'água com 85% de enchimento', () => {
    expect(vol({ type: 'caixad', D: 100, A: 100 } as never)).toBeCloseTo(Math.PI * 50 ** 2 * 100 / 1000 * 0.85, 6);
  });
  it('o aquário pede a vazão de 4 trocas por hora', () => {
    expect(minFlow({ type: 'aquario', L: 60, W: 30, H: 30 } as never)).toBe(Math.ceil(54 * 4));
  });
});

describe('pack', () => {
  it('encaixa os cortes nas barras, do maior para o menor, contando o corte da serra', () => {
    const cortes = [{ len: 100 }, { len: 150 }, { len: 150 }, { len: 40 }];
    const bins = pack(cortes, 300, 0.3);
    expect(bins.map(b => b.cuts.map(c => c.len))).toEqual([[150, 100, 40], [150]]);
    expect(cortes.map(c => (c as { b?: number }).b)).toEqual([0, 1, 0, 0]);
  });
});

describe('peso', () => {
  it('soma o peso da peça e o do que está em cima', () => {
    const p = projetoCom(peca('o1', 'bancada', { x: 0, z: 0 }), peca('o2', 'tambor', { x: 10, z: 10, apoio: 'o1' }));
    const r = calcular(p);
    const [banc, tambor] = r.projeto.objs;
    expect(peso(r.projeto, banc)).toBeCloseTo(pesoProprio(r.projeto, banc) + pesoProprio(r.projeto, tambor), 6);
    expect(pesoProprio(r.projeto, tambor)).toBe(210);
  });
  it('rodInfo divide o peso por n - 1 rodízios (o último fica no ar)', () => {
    const p = projetoCom(peca('o1', 'tambor', { rod: 'ind50', nrod: 4 }));
    const ri = rodInfo(p, p.objs[0])!;
    expect(ri.n).toBe(4);
    expect(ri.per).toBeCloseTo(ri.kg / 3, 9);
    expect(ri.ok).toBe(ri.per <= 100);
  });
  it('rodInfo é nulo sem rodízio e usa 1 apoio no carrinho', () => {
    const p = projetoCom(peca('o1', 'tambor'), peca('o2', 'tambor', { rod: 'tart' }));
    expect(rodInfo(p, p.objs[0])).toBeNull();
    const c = rodInfo(p, p.objs[1])!;
    expect(c.n).toBe(1);
    expect(c.per).toBe(c.kg);
  });
});

describe('calcular', () => {
  it('não muta o projeto de entrada', () => {
    const p = projetoCom(peca('o1', 'bancada'), peca('o2', 'caixa', { apoio: 'o1', x: 0 }), peca('o3', 'luz', { sobre: 'o2', W: 0 }));
    const copia = structuredClone(p);
    calcular(p);
    expect(p).toEqual(copia);
  });
  it('apoia a peça no tampo da bancada e sobe a luz mínima para 20 W', () => {
    const p = projetoCom(peca('o1', 'bancada'), peca('o2', 'caixa', { apoio: 'o1' }), peca('o3', 'luz', { sobre: 'o2', W: 5 }));
    const r = calcular(p);
    const o = (id: string) => r.projeto.objs.find(x => x.id === id)!;
    expect(o('o2').y).toBe(90);
    expect(o('o2').apoioN).toBe(1);
    expect(o('o3').W).toBe(20);
    // altura da caixa 5 + 35 = 40; a luz fica 30 cm acima do topo (90 + 40)
    expect(o('o3').y).toBe(160);
    expect(p.objs[2].W).toBe(5);
  });
  it('calcula o plano de corte do canteiro padrão', () => {
    const r = calcular(projetoCom(peca('o1', 'caixa', { x: 0, z: 10 })));
    // fundo: 40 cm de largura = 2 tábuas de 30 e 10; laterais de 35 cm = 2 fileiras (30 e 5)
    expect(r.tabs.length).toBe(2 + 2 * (2 + 2) + 4);
    expect(r.cb.length).toBe(1);
    expect(r.avisos).toEqual([]);
  });
  it('calcula a terra do canteiro em litros', () => {
    const r = calcular(projetoCom(peca('o1', 'caixa', { x: 0, z: 10 })));
    expect(r.lit).toBeCloseTo((150 - 5) * (40 - 5) * (35 - 2.5) / 1000, 6);
  });
  it('calcula o consumo das luzes (12 h por dia) em kWh por mês', () => {
    const r = calcular(projetoCom(peca('o1', 'luz', { W: 50, x: 0 })));
    expect(r.kwh).toBeCloseTo(50 * 12 * 30 / 1000, 9);
    expect(r.cable).toBe(Math.max(0, 260 - (0 + 6)) + 200);
  });
  it('conta joelhos e luvas dos canos', () => {
    const p = projetoCom(
      peca('o1', 'tambor', { x: 200, z: 20 }), peca('o2', 'jardim', { x: 235, z: 0, y: 100, H: 140, n: 5 }),
      peca('o3', 'cano', { de: 'o2', para: 'o1' }),
    );
    const r = calcular(p);
    const rota = r.pipes[0].r!;
    expect(r.elb).toBe(rota.elbows);
    expect(r.pb[0].dm).toBe('40');
  });
});

describe('itensDeCompra e resumir', () => {
  it('lista tábua, caibro e terra do canteiro com o texto pt-BR', () => {
    const r = calcular(projetoCom(peca('o1', 'caixa', { x: 0, z: 10 })));
    const itens = itensDeCompra(r);
    expect(itens[0]).toMatchObject({ key: 'tabua|300x30x2.5', name: 'Tábua', unit: 'peça', detail: '300 × 30 × 2,5 cm' });
    expect(itens.find(i => i.key === 'terra')).toMatchObject({ qty: Math.ceil(r.lit / 20), detail: `${fmt(r.lit, 0)} L, cerca de ${fmt(r.lit * 1.3, 0)} kg molhada` });
  });
  it('resume os números com 4 casas e omite posição de cano', () => {
    const p = projetoCom(peca('o1', 'tambor', { x: 200, z: 20 }), peca('o2', 'cano', { de: 'o1', para: 'o1' }));
    const s = resumir(calcular(p));
    expect(s.objs[1]).toEqual({ id: 'o2', x: 0, y: 0, z: 0, rot: 0 });
    expect(s.rotas['o2']).toBeNull();
    expect(Object.keys(s.pesos)).toEqual(['o1']);
  });
});
