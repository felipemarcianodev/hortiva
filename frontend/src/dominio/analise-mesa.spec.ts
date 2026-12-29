import { analisarMesa, CARGAS_DE_EXEMPLO, compararMudancas, listarCargasMesa, sugerirMudancas, type CargaNaMesa } from './analise-mesa';
import { peca, projetoCom } from './auxiliar';
import { calcularCargaDesmontavel } from './mesa-desmontavel';

const mesa = (e: Record<string, unknown> = {}): any => peca('m1', 'mesa', { modelo: 'pes', L: 150, W: 55, H: 90, et: 1.5, ntab: 2, quadro: '5', recl: 10, recw: 2.5, ...e });
const bacia: CargaNaMesa = { nome: 'Bacia', kg: 82, centro: 0, apoio: 50, fundo: 45, altura: 12 };

describe('análise da mesa de quatro pés', () => {
  it('analisarMesa_QuadroDe5Com82Kg_BateComAContaAMao', () => {
    const [v] = analisarMesa(mesa(), [{ ...bacia, apoio: 0 }]).vigas, W = 2 * 50 ** 3 / 6;
    // Só a carga: P·L/4. O peso da mesa soma de 5% a 15%.
    const soCarga = 82 * 9.81 * 1150 / 4 / W;
    expect(v.tensao).toBeGreaterThan(soCarga * 1.05);
    expect(v.tensao).toBeLessThan(soCarga * 1.15);
    expect(v.flechaFinal).toBeCloseTo(3 * v.flecha, 9);
  });

  it('analisarMesa_MadeiraMaisAlta_DaMaisFolgaECedeMenos', () => {
    const [cinco, ripa, sete] = ['5', '', '7.5'].map(quadro => analisarMesa(mesa({ quadro }), [bacia]));
    expect(cinco.fraca.nome).toBe('as peças compridas do quadro');
    expect(cinco.fraca.folga).toBeLessThan(ripa.fraca.folga);
    expect(ripa.fraca.folga).toBeLessThan(sete.fraca.folga);
    expect(cinco.fraca.usoDaFlecha).toBeGreaterThan(1);
    expect(sete.fraca.usoDaFlecha).toBeLessThan(1);
    expect(sete.fraca.chance).toBeLessThan(cinco.fraca.chance);
  });

  it('analisarMesa_CargaMaximaDoModelo_FicaNoLimiteDaFlechaContandoOPesoDaMesa', () => {
    for (const e of [{}, { L: 120 }, { quadro: '', L: 200 }]) {
      const o = mesa(e), kg = calcularCargaDesmontavel(o);
      expect(kg).toBeLessThan(120);
      expect(analisarMesa(o, [{ ...bacia, kg }]).vigas[0].usoDaFlecha).toBeCloseTo(1, 6);
    }
    expect(() => analisarMesa(mesa(), [{ ...bacia, fundo: 0 }])).not.toThrow();
  });

  it('analisarMesa_RipaNoChaoEAltura_MudamOTombamento', () => {
    const f = (e: Record<string, unknown>): number => analisarMesa(mesa(e), [bacia]).tombamento.empurrao;
    expect(f({ pisa: 70 }) / f({})).toBeCloseTo(70 / 40, 1);
    expect(f({ H: 75 })).toBeGreaterThan(f({}));
    expect(analisarMesa(mesa(), [bacia]).vazia.empurrao).toBeLessThan(f({}));
    expect(() => analisarMesa(mesa(), [{ ...bacia, kg: 0 }])).toThrow(RangeError);
  });

  it('compararMudancas_MesaFraca_SugereSoOQueAjudaEmOrdem', () => {
    const c = compararMudancas(mesa({ pisa: 70 }), [bacia]), titulos = c.map(x => x.titulo), ganhos = c.map(x => Math.max(x.ganhoDeFolga, x.ganhoDeFirmeza));
    expect(titulos[0]).toContain('dois pés no meio');
    expect(titulos[1]).toContain('7,5 × 7,5');
    expect(titulos).toContain('Pôr o peso perto de uma ponta');
    expect(titulos).not.toContain('Tábua 1 cm mais grossa no tampo');
    expect(titulos).not.toContain('Ripa no chão, 15 cm mais larga que a mesa');
    expect(ganhos).toEqual([...ganhos].sort((a, b) => b - a));
  });

  it('analisarMesa_ExemplosNosTresQuadros_DaOVereditoCombinado', () => {
    const nivel = (quadro: string, c: string): string => analisarMesa(mesa({ quadro, pisa: 70 }), [CARGAS_DE_EXEMPLO[c]]).nivel;
    expect(['plantas', 'aquario', 'bacia'].map(c => nivel('5', c))).toEqual(['boa', 'justa', 'insuficiente']);
    expect(['plantas', 'aquario', 'bacia'].map(c => nivel('7.5', c))).toEqual(['boa', 'boa', 'boa']);
    expect(analisarMesa(mesa({ pisa: 70 }), [CARGAS_DE_EXEMPLO['aquario']]).motivos).toContain('a base entorta demais para um aquário de vidro');
    expect(analisarMesa(mesa({ quadro: '7.5' }), [bacia, bacia]).motivos[0]).toContain('limite das juntas');
    expect(() => analisarMesa(mesa(), [])).toThrow(RangeError);
  });

  it('listarCargasMesa_PecasNoDesenho_UsaPesoEPosicaoMesmoGirada', () => {
    const vaso = (x: number, z: number): any => peca('v' + x, 'vaso', { D: 30, A: 25, formato: 'quadrado', apoio: 'm1', apoioN: 0, x, z });
    const reta = projetoCom(mesa({ x: 50, z: 50 }), vaso(50, 60)), [c] = listarCargasMesa(reta, reta.objs[0]);
    expect(c.centro).toBeCloseTo(-60, 6);
    expect(c.apoio).toBeCloseTo(30, 6);
    expect(c.kg).toBeGreaterThan(20);
    const girada = projetoCom(mesa({ rot: 90, x: 50, z: 20 }), vaso(60, 20));
    expect(listarCargasMesa(girada, girada.objs[0])[0].centro).toBeCloseTo(-60, 6);
    expect(listarCargasMesa(projetoCom(mesa()), mesa())).toEqual([]);
  });

  it('sugerirMudancas_BaciaNoQuadroDe5_LevaAMesaParaBoa', () => {
    const s = sugerirMudancas(mesa({ pisa: 70 }), [CARGAS_DE_EXEMPLO['bacia']]);
    expect(s.length).toBeGreaterThan(0);
    expect(s.length).toBeLessThanOrEqual(3);
    expect(s[0].analise.nivel).toBe('boa');
    expect(s[0].campos['quadro']).not.toBe('5');
    expect(sugerirMudancas(mesa({ quadro: '7.5', pisa: 70 }), [CARGAS_DE_EXEMPLO['bacia']])).toEqual([]);
  });

  it('analisarMesa_PesoNaBordaDaFrente_TombaMaisFacilESugereOMeio', () => {
    const vaso: CargaNaMesa = { nome: 'Vaso', kg: 25.5, centro: 0, apoio: 30, fundo: 30, altura: 12 }, o = mesa({ H: 87 });
    const meio = analisarMesa(o, [vaso]), borda = analisarMesa(o, [{ ...vaso, lado: 12.5 }]);
    expect(meio.tombamento.empurrao - borda.tombamento.empurrao).toBeCloseTo(25.5 * 12.5 / 87, 6);
    expect([meio.nivel, borda.nivel]).toEqual(['boa', 'justa']);
    expect(borda.motivos).toEqual(['tomba com um empurrão leve']);
    expect(sugerirMudancas(o, [{ ...vaso, lado: 12.5 }]).map(x => x.titulo)).toContain('Pôr o peso no meio da largura');
  });

  it('listarCargasMesa_AquarioNoCaixoteEPecaForaDoTampo_ContaVidroEIgnoraAForaDele', () => {
    const caixote = peca('c1', 'caixote', { apoio: 'm1', apoioN: 0, x: 90, z: 60 }), aquario = peca('a1', 'aquario', { L: 50, W: 25, H: 35, vol: '', apoio: 'c1', apoioN: 0, x: 90, z: 60 });
    const vaso = (x: number, z: number): any => peca('v1', 'vaso', { D: 30, A: 25, formato: 'quadrado', apoio: 'm1', apoioN: 0, x, z });
    const listar = (...p: any[]): CargaNaMesa[] => { const j = projetoCom(mesa({ x: 50, z: 50 }), ...p); return listarCargasMesa(j, j.objs[0]); };
    expect(listar(caixote, aquario).map(c => c.vidro)).toEqual([true]);
    expect(listar(caixote).map(c => c.vidro)).toEqual([false]);
    expect(listar(vaso(400, 60))).toEqual([]);
    expect(listar(vaso(100, 50))[0].lado).toBeCloseTo(-12.5, 6);
  });

  it('analisarMesa_DoisRecipientesLadoALado_SomamNaMesmaTravessa', () => {
    const vaso = (centro: number, lado: number): CargaNaMesa => ({ nome: 'Vaso', kg: 20, centro, lado, apoio: 25, fundo: 25, altura: 12 });
    const travessa = (...c: CargaNaMesa[]): number => analisarMesa(mesa(), c).vigas[1].tensao;
    // Travessa de 5 × 5 com 45 cm entre apoios: dois pesos iguais a 9,5 cm de cada ponta dão momento P·a.
    const ponto = (lado: number): CargaNaMesa => ({ ...vaso(0, lado), fundo: 0 });
    expect(travessa(ponto(-13), ponto(13))).toBeCloseTo(20 * 9.81 * 95 / (50 ** 3 / 6), 6);
    expect(travessa(vaso(0, -13), vaso(0, 13))).toBeGreaterThan(1.5 * travessa(vaso(0, 13)));
    expect(travessa(vaso(-40, 13), vaso(40, 13))).toBeCloseTo(travessa(vaso(0, 13)), 6);
  });

  it('sugerirMudancas_MesaBaixa_NaoPropoeAlturaQueNaoMonta', () => {
    const titulos = (H: number): string[] => compararMudancas(mesa({ H }), [{ ...bacia, kg: 10 }]).map(x => x.titulo);
    expect(titulos(40)).not.toContain('Baixar a mesa 15 cm');
    expect(titulos(90)).toContain('Baixar a mesa 15 cm');
  });

  it('analisarMesa_PesNoMeio_CadaTrechoComASuaParteDoPeso', () => {
    const o = mesa({ pmeio: true }), W = 2 * 50 ** 3 / 6, v = (c: Partial<CargaNaMesa>): number => analisarMesa(o, [{ ...bacia, ...c }]).vigas[0].tensao;
    // Peso num ponto, no meio do trecho de 62,5 cm: P·L/4, mais o peso da mesa.
    const soCarga = 82 * 9.81 * 625 / 4 / W;
    expect(v({ apoio: 0, centro: -26.25 })).toBeGreaterThan(soCarga);
    expect(v({ apoio: 0, centro: -26.25 })).toBeLessThan(soCarga * 1.05);
    // Em cima dos pés do meio, a peça comprida quase não trabalha.
    expect(v({ apoio: 0, centro: 5 })).toBeLessThan(soCarga * 0.05);
    // Espalhado por cima dos pés, cada lado leva a sua metade.
    expect(v({ apoio: 50, centro: 5 })).toBeLessThan(v({ apoio: 50, centro: -26.25 }) * 0.7);
    // O que passa da ponta não some.
    expect(v({ apoio: 60, centro: -60 })).toBeGreaterThan(v({ kg: 41, apoio: 60, centro: -60 }));
    expect(analisarMesa(mesa({ pmeio: true, pisa: 70 }), [bacia])).toMatchObject({ nivel: 'boa', motivos: [] });
  });

  it('sugerirMudancas_BaciaNoQuadroDe5_OferecePesNoMeioSoUmaVez', () => {
    const s = sugerirMudancas(mesa({ pisa: 70 }), [bacia]).find(x => x.campos['pmeio']);
    expect(s?.analise.nivel).toBe('boa');
    expect(compararMudancas(mesa({ pisa: 70, pmeio: true }), [bacia]).some(x => x.campos['pmeio'])).toBe(false);
    expect(compararMudancas(mesa({ pisa: 70, L: 75, recl: 0 }), [bacia]).some(x => x.campos['pmeio'])).toBe(false);
  });
});
