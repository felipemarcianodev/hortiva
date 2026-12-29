import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { cargasDosNiveis } from './calculos';
import { itensDeCompra } from './compras';
import { alterarCampo, executarAcaoDoMenuDaPeca } from './edicao';
import { caberPesMeio, contarMadeiraPronta, listarMadeira, calcularCargaDesmontavel, desenharDesmontavel, listarComprasDesmontavel, limitarDesmontavel, listarCortesDesmontavel, medirDesmontavel } from './mesa-desmontavel';
import { box } from './geometria';
import { passosDaMontagem } from './montagem';
import { parts } from './partes';
import type { Parte } from './tipos';

const mesa = (e: Record<string, unknown> = {}): any => peca('m1', 'mesa', { modelo: 'pes', L: 150, W: 55, H: 75, et: 1.5, ntab: 2, tenho: true, x: 50, z: 50, ...e });
const lado = (p: Parte, i: number, s: number): number => p.pos![i] + s * p.size![i] / 2;

describe('mesa de quatro pés desmontável', () => {
  it('medirDesmontavel_MesaDe150Por55_PeDe73EMeioETravessasAte35', () => {
    const m = medirDesmontavel(mesa());
    expect(m).toMatchObject({ alturaPe: 73.5, qL: 140, qW: 53, px: 65, pz: 21.5, trava: 15, tabuas: 2 });
    expect(m.travessas).toHaveLength(5);
    expect(m.travessas[1] - m.travessas[0]).toBeLessThanOrEqual(35);
    expect(medirDesmontavel({ type: 'mesa' } as any)).toMatchObject({ L: 150, W: 55, H: 75, e: 1.5 });
  });

  it('desenharDesmontavel_VariasMedidas_FicaDentroDaMesaESemPecasAtravessadas', () => {
    for (const e of [{}, { L: 100, W: 40, H: 45 }, { L: 220, W: 80, ntab: 3, tenho: false }, { quadro: '5', recl: 10, recw: 2.5, H: 90, pisa: 55 }, { quadro: '7.5', W: 60 }, { quadro: '5', recl: 10, recw: 2.5, pisa: 55, pisam: '5', pmeio: true, tenho: false, tenpes: 4 }, { pmeio: true }, { pmeio: true, quadro: '7.5', L: 120 }, { pmeio: true, quadro: '5', recl: 10, recw: 2.5, H: 87, pisa: 55 }, { pmeio: true, L: 185 }, { pmeio: true, L: 90 }, { pmeio: true, L: 115, pisa: 55 }, { pmeio: true, quadro: '5', L: 85, W: 30, recw: 99 }, { pmeio: true, quadro: '7.5', L: 150, recw: 99 }, { quadro: '5', recw: 99, recl: 99 }]) {
      const o = mesa(e), ps: Parte[] = [];
      desenharDesmontavel(o, 5, p => ps.push(p));
      for (const [i, min, max] of [[0, -o.L / 2, o.L / 2], [1, 0, o.H], [2, -o.W / 2, o.W / 2]]) {
        expect(Math.min(...ps.map(p => lado(p, i, -1)))).toBeCloseTo(min, 6);
        expect(Math.max(...ps.map(p => lado(p, i, 1)))).toBeCloseTo(max, 6);
      }
      ps.forEach((a, n) => ps.slice(n + 1).forEach(b => {
        const invade = [0, 1, 2].every(i => Math.min(lado(a, i, 1), lado(b, i, 1)) - Math.max(lado(a, i, -1), lado(b, i, -1)) > 0.01);
        expect(invade, `${a.name} e ${b.name}`).toBe(false);
      }));
    }
  });

  it('calcularCargaDesmontavel_PecaDeReferencia_FicaPertoDe120ECaiComVaoOuTabuaFina', () => {
    const c = (e: Record<string, unknown>): number => calcularCargaDesmontavel(mesa(e));
    expect(c({})).toBeGreaterThan(110);
    expect(c({})).toBeLessThanOrEqual(120);
    expect(c({ quadro: '5', L: 400 })).toBe(0);
    expect(c({ quadro: '5' })).toBeLessThan(c({ quadro: '7.5' }));
    expect(c({ L: 220 })).toBeLessThan(c({}));
    expect(c({ et: 1 })).toBeLessThan(c({}));
  });

  it('calcular_CargaAcimaDoLimite_AvisaENaoFalaDeMontantes', () => {
    const tanque = (H: number): any => peca('t1', 'aquario', { L: 60, W: 40, H, vol: '', apoio: 'm1', apoioN: 0, x: 60, z: 55 });
    const r = calcular(projetoCom(mesa({ quadro: '5' }), tanque(70))), textos = r.avisos.filter(a => a.pecaId === 'm1').map(a => a.texto);
    expect(cargasDosNiveis(r.projeto, r.projeto.objs[0])[0].ok).toBe(false);
    expect(textos.some(t => t.includes('a mesa aguenta uns') && t.includes('madeira mais alta'))).toBe(true);
    expect(textos.some(t => t.includes('montantes'))).toBe(false);
    expect(calcular(projetoCom(mesa())).avisos.filter(a => a.pecaId === 'm1')).toEqual([]);
    expect(calcular(projetoCom(mesa({ H: 98 }))).avisos.some(a => a.texto.includes('pode tombar'))).toBe(true);
  });

  it('itensDeCompra_ComESemAMadeira_CompraSoOQueFalta', () => {
    const listar = (e: Record<string, unknown>): string[] => itensDeCompra(calcular(projetoCom(mesa(e)))).map(i => `${i.qty} ${i.name}`);
    const tenho = listar({}), falta = listar({ tenho: false });
    expect(tenho).toEqual(['2 Madeira 2,5 × 10 cm', '2 Madeira 2,5 × 7 cm', '28 Parafuso chipboard de 4,5 × 60 mm', '40 Parafuso chipboard de 3,5 × 12 mm', '16 Parafuso chipboard de 3,5 × 20 mm', '10 Cantoneira de furo oblongo', '4 Cantoneira de aço zincado de 5 cm', '1 Cola para madeira resistente à água', '20 Parafuso M6 × 90 mm com porca autotravante', '40 Arruela larga para M6', '4 Sapata plástica para pé de 5 × 5 cm']);
    expect(falta).toContain('2 Tábua de 150 × 27,5 × 1,5 cm');
    expect(falta).toContain('1 Verniz marítimo para madeira');
    expect(falta.some(x => x.includes('Caibro'))).toBe(true);
    expect(listarComprasDesmontavel([mesa({ modelo: '' })], String)).toEqual([]);
    expect(listarComprasDesmontavel([mesa({ tenho: false }), mesa({ tenho: false })], String)[0].qty).toBe(4);
  });

  it('listarCortesDesmontavel_QuadroDeCaibroQueAPessoaTem_ListaTudoECompraSoARipaDoChao', () => {
    const o = mesa({ quadro: '5', recl: 10, recw: 2.5, H: 87, pisa: 70 }), r = calcular(projetoCom(o));
    expect(listarCortesDesmontavel(o)).toEqual(['2 × Ripa comprida: 5 × 5 × 130 cm', '2 × Ripa curta: 5 × 5 × 40 cm', '3 × Travessa do tampo: 5 × 5 × 40 cm', '4 × Pé: 5 × 5 × 85,5 cm', '4 × Calço: 5 × 5 × 12 cm', '2 × Ripa do chão: 3 × 5 × 70 cm', '1 × Travessa baixa comprida: 3 × 5 × 104 cm']);
    const nomes = itensDeCompra(r).map(i => `${i.qty} ${i.name}`);
    expect(nomes.filter(n => /Madeira|Caibro|Tábua/.test(n))).toEqual(['1 Madeira 3 × 5 cm']);
    expect(nomes).toContain('12 Parafuso M6 × 120 mm com porca autotravante');
    expect(nomes).toContain('4 Parafuso M6 × 100 mm com porca autotravante');
    expect(r.avisos.filter(a => a.pecaId === 'm1')).toEqual([]);
    const ps = passosDaMontagem(r.projeto, r.projeto.objs[0]);
    expect(ps.flatMap(x => x.vista!.novas)).toHaveLength(parts(r.projeto, r.projeto.objs[0]).length);
    expect(itensDeCompra(calcular(projetoCom(mesa({ quadro: '5', tenho: false })))).some(i => i.name === 'Caibro')).toBe(true);
  });

  it('itensDeCompra_QuatroPesEDuasTabuasProntas_CompraQuatroBarrasESoOQueFalta', () => {
    const o = mesa({ tenho: false, tenpes: 4, tentab: 2, quadro: '5', recl: 10, recw: 2.5, H: 87, pisa: 70, pisam: '5', pmeio: true }), r = calcular(projetoCom(o));
    expect(listarMadeira(o, String).map(x => [x.nome, x.medida, x.total, x.falta])).toEqual([
      ['Tábua do tampo', '1.5 × 27.5 × 150 cm', 2, 0], ['Ripa comprida', '5 × 5 × 130 cm', 2, 2], ['Ripa curta', '5 × 5 × 40 cm', 2, 2], ['Travessa do tampo', '5 × 5 × 40 cm', 3, 3],
      ['Pé', '5 × 5 × 85.5 cm', 6, 2], ['Calço', '5 × 5 × 12 cm', 6, 6], ['Ripa do chão', '5 × 5 × 70 cm', 3, 3], ['Travessa baixa comprida', '5 × 5 × 47.5 cm', 2, 2],
    ]);
    expect(r.cb).toHaveLength(4);
    expect(r.cbs).toEqual([]);
    expect(r.cb.flatMap(b => b.cuts).reduce((s, x) => s + x.len, 0)).toBeCloseTo(1008, 6);
    for (const b of r.cb) expect(b.cuts.reduce((s, x) => s + x.len, 0) + 0.3 * (b.cuts.length - 1)).toBeLessThanOrEqual(300);
    const nomes = itensDeCompra(r).map(i => i.name);
    expect(nomes.some(n => /Tábua|Verniz/.test(n))).toBe(false);
    expect(nomes).not.toContain('Parafuso M6 × 100 mm com porca autotravante');
  });

  it('contarMadeiraPronta_ValoresForaDoLimite_FicaEntreZeroEOTotal', () => {
    expect(contarMadeiraPronta(mesa({ tenho: false }))).toEqual({ pes: 0, tabuas: 0, caibros: false });
    expect(contarMadeiraPronta(mesa({ tenho: false, tenpes: 9, tentab: -3 }))).toEqual({ pes: 4, tabuas: 0, caibros: false });
    expect(contarMadeiraPronta(mesa({ tenho: true, tenpes: 1 }))).toEqual({ pes: 4, tabuas: 2, caibros: true });
    expect(listarComprasDesmontavel([mesa({ tenho: false, tentab: 1 })], String)[0].qty).toBe(1);
    expect(itensDeCompra(calcular(projetoCom(mesa({ quadro: '5', pisa: 70, pisam: '5' })))).some(i => /Caibro|Madeira \d/.test(i.name))).toBe(false);
  });

  it('medirDesmontavel_SuporteDoChaoDesligado_IgnoraAMadeiraDele', () => {
    const e = { W: 30, quadro: '7.5', pmeio: true, pisa: '' };
    expect(medirDesmontavel(mesa({ ...e, pisam: '5' }))).toEqual(medirDesmontavel(mesa(e)));
  });

  it('itensDeCompra_UmCaixoteJaComprado_ContaAUniaoComEle', () => {
    const p = projetoCom(...['c1', 'c2', 'c3'].map((id, i) => peca(id, 'caixote', { x: 60 * i, z: 20, L: 50, W: 30, H: 30 })));
    const unir = (ids?: string[]): number => itensDeCompra(calcular(p, ids)).find(i => i.key === 'uniao')?.qty ?? 0;
    expect([unir(), unir(['c2', 'c3']), unir(['c3'])]).toEqual([8, 8, 4]);
  });

  it('listarParafusos_MesasDiferentes_CadaUmaComASuaMedida', () => {
    const juntas = listarComprasDesmontavel([mesa(), mesa({ quadro: '7.5', pisa: 70 })], String), q = (nome: string): number => juntas.find(i => i.name.includes(nome))?.qty ?? 0;
    expect(q('4,5 × 60')).toBe(28 + 8);
    expect(q('6 × 120')).toBe(20);
    expect(q('5 × 90')).toBe(8);
    expect(q('M6 × 150')).toBe(8);
    expect(q('M6 × 120')).toBe(4);
    expect(q('Arruela')).toBe(2 * (20 + 16));
  });

  it('desenharDesmontavel_ComPesNoMeio_SeisPesPresosNumaTravessa', () => {
    const m = medirDesmontavel(mesa({ quadro: '5', recl: 10, recw: 2.5, pmeio: true }));
    expect(m.pares).toEqual([-57.5, 5, 57.5]);
    for (const L of [100, 120, 150, 185, 220]) { const x = medirDesmontavel(mesa({ L, pmeio: true })); expect(Math.min(...x.travessas.map(t => Math.abs(t - x.pares[1])))).toBeCloseTo(3.75, 6); }
    expect(medirDesmontavel(mesa({ L: 70, pmeio: true })).pares).toHaveLength(2);
    // A travessa que segura os pés do meio tem a altura das ripas da ponta, para o parafuso não ficar na borda.
    const alturas: number[] = [];
    desenharDesmontavel(mesa({ pmeio: true }), 0, p => { if (p.name === 'Travessa do tampo') alturas.push(p.size![1]); });
    expect(alturas).toEqual([7, 10, 7]);
    // A peça curta de baixo acompanha o lado da travessa, com número par ou ímpar delas.
    for (const L of [115, 150]) {
      const x = medirDesmontavel(mesa({ L, pmeio: true })), curtas: number[] = [];
      desenharDesmontavel(mesa({ L, pmeio: true }), 0, p => { if (p.name === 'Travessa baixa curta') curtas.push(p.pos![0]); });
      expect(Math.sign(curtas[1] - x.pares[1])).toBe(x.ladoMeio);
    }
    expect(caberPesMeio(mesa({ quadro: '5', L: 85, W: 30, recw: 99 }))).toBe(false);
    expect([caberPesMeio(mesa()), caberPesMeio(mesa({ L: 70 }))]).toEqual([true, false]);
  });

  it('comprasEMontagem_ComPesNoMeio_ContamSeisPes', () => {
    const o = mesa({ quadro: '5', recl: 10, recw: 2.5, H: 87, pisa: 70, pmeio: true }), c = listarComprasDesmontavel([o], String), q = (nome: string): number => c.find(i => i.name.includes(nome))?.qty ?? 0;
    expect(listarCortesDesmontavel(o).slice(-5)).toEqual(['6 × Pé: 5 × 5 × 85,5 cm', '6 × Calço: 5 × 5 × 12 cm', '3 × Ripa do chão: 3 × 5 × 70 cm', '1 × Travessa baixa comprida: 3 × 5 × 51,5 cm', '1 × Travessa baixa comprida: 3 × 5 × 49,5 cm']);
    expect([q('M6 × 120'), q('M6 × 100'), q('reforçada'), q('zincado'), q('Sapata')]).toEqual([18, 6, 12, 8, 6]);
    const p = projetoCom(o), ps = passosDaMontagem(p, p.objs[0]), texto = JSON.stringify(ps);
    expect(ps.flatMap(x => x.vista!.novas)).toHaveLength(parts(p, p.objs[0]).length);
    expect(texto).toContain('seis pés encostam no chão');
    expect(texto).toContain('reforçada de 10 cm: 12');
    expect(texto).toContain('a 70 cm de uma ponta do quadro e a 60 cm da outra');
    expect(JSON.stringify(passosDaMontagem(p, mesa()))).not.toMatch(/seis|Os outros dois/);
  });

  it('medirDesmontavel_RecuoExagerado_FicaPertoDaPonta', () => {
    const m = medirDesmontavel(mesa({ recl: 99, recw: 99 }));
    expect([m.qL, m.qW]).toEqual([110, 33]);
  });

  it('calcular_RipaDoChaoContraAParede_Avisa', () => {
    const avisa = (e: Record<string, unknown>): boolean => calcular(projetoCom(mesa({ pisa: 70, ...e }))).avisos.some(a => a.texto.includes('bate na parede'));
    expect(avisa({})).toBe(false);
    expect(avisa({ z: 3 })).toBe(true);
    expect(avisa({ rot: 90, x: 3, z: 20 })).toBe(true);
  });

  it('limitarDesmontavel_CadaCaso_DizOQueLimita', () => {
    expect(limitarDesmontavel(mesa({ L: 80, quadro: '7.5' })).nome).toBe('as juntas');
    expect(limitarDesmontavel(mesa({ quadro: '5' })).nome).toBe('as peças compridas do quadro');
    expect(limitarDesmontavel(mesa({ et: 0.8 })).nome).toBe('a tábua do tampo');
  });

  it('passosDaMontagem_MesaDesmontavel_DestacaTodasAsPartes', () => {
    const p = projetoCom(mesa()), ps = passosDaMontagem(p, p.objs[0]);
    expect(ps.map(x => x.id)).toEqual(['cortar', 'tampo', 'quadro', 'pes', 'travas', 'testar']);
    const chave = (x: Parte): string => `${x.name}|${x.pos}`;
    expect(ps.flatMap(x => x.vista!.novas).map(chave).sort()).toEqual(parts(p, p.objs[0]).map(chave).sort());
    expect(ps[5].fazer.join(' ')).toMatch(/até 180 kg.*mais de 4 mm.*até 120 kg/);
    expect(passosDaMontagem(p, mesa({ et: 0.5 }))[5].fazer.join(' ')).not.toContain('até 0 kg');
    expect(passosDaMontagem(p, mesa({ cor: 'sem' }))[1].materiais).not.toContain('Verniz marítimo');
    expect(passosDaMontagem(p, mesa({ ntab: 1 }))[1].titulo).toBe('Prepare o tampo');
  });

  it('alterarCampo_MedidaPequenaOuRodizio_FicaNoMinimoESemRodizio', () => {
    let p = projetoCom(mesa());
    for (const [k, v] of [['H', '10'], ['L', '30'], ['W', '10'], ['rod', 'gel50']]) p = alterarCampo(p, 'm1', k, v, k === 'rod' ? 'texto' : 'number');
    const o: any = p.objs[0], ps = parts(p, o);
    expect(o).toMatchObject({ L: 50, W: 30, H: 28.5, rod: '' });
    expect(Math.max(...ps.map(x => lado(x, 1, 1)))).toBeCloseTo(box(p, o).y1, 6);
    expect(Math.min(...ps.map(x => lado(x, 1, -1)))).toBeCloseTo(0, 6);
  });

  it('alterarCampo_TrocaDeModelo_PreencheOsPadroesEVoltaAoCavalete', () => {
    const p = projetoCom(peca('m1', 'mesa')), q = alterarCampo(p, 'm1', 'modelo', 'pes');
    expect(q.objs[0]).toMatchObject({ modelo: 'pes', et: 1.5, ntab: 2, cor: 'claro' });
    expect(executarAcaoDoMenuDaPeca(p, 'm1', 'set:modelo:pes').projeto.objs[0]).toEqual(q.objs[0]);
    const v = alterarCampo(q, 'm1', 'modelo', '');
    expect(parts(v, v.objs[0])).toEqual(parts(p, p.objs[0]));
  });
});
