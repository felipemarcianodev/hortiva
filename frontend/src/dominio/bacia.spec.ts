import { listarCargasMesa } from './analise-mesa';
import { calcularLitrosBacia, calcularPesoBacia, medirBacia } from './bacia';
import { projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { litrosDeAreia, vol } from './calculos';
import { circuitoDaAgua } from './circuito';
import { itensDeCompra } from './compras';
import { adicionarPeca, adicionarPeloBotao, kitDeFiltro } from './edicao';
import { aguasDe, oQueRecebe, porId } from './geometria';
import { hortaDe } from './horta';
import { passosDaMontagem } from './montagem';
import type { Projeto } from './tipos';

const montar = (extra: Record<string, unknown> = {}): Projeto => adicionarPeca(projetoCom(), 'bacia', { x: 100, z: 40, ...extra });
const obterBacia = (S: Projeto) => S.objs.find(o => o.type === 'bacia')!;
const listarAvisos = (S: Projeto): string => calcular(S).avisos.map(a => a.texto).join('\n');

describe('bacia', () => {
  it('calcularLitrosBacia_MedidasDoAnuncio_DaOitentaLitros', () => {
    const m = medirBacia(obterBacia(montar()));
    expect(calcularLitrosBacia(m, m.H)).toBeCloseTo(79.9, 0);
    expect(calcularLitrosBacia(m, m.cheio)).toBeLessThan(calcularLitrosBacia(m, m.H));
    expect(calcularLitrosBacia(m, 0)).toBe(0);
  });

  it('medirBacia_FundoMedidoEFolgaMaiorQueAltura_LimitaSemQuebrar', () => {
    expect(medirBacia({ L: 75, W: 71, H: 28, fd: 80, folga: 5 } as any).afina).toBe(1);
    expect(medirBacia({ L: 75, W: 71, H: 28, fd: 1, folga: 5 } as any).afina).toBe(0.3);
    expect(medirBacia({ L: 75, W: 71, H: 28, folga: 40 } as any).cheio).toBe(0);
    expect(medirBacia({ type: 'bacia' } as any)).toMatchObject({ L: 71.2, W: 67.2, H: 27.6 });
    const S = montar({ folga: 40 });
    expect(aguasDe(S, obterBacia(S))).toEqual([]);
    expect(listarAvisos(S)).toContain('a folga toma a altura toda');
  });

  it('calcularPesoBacia_TerraOuAgua_TerraPesaMais', () => {
    const agua = obterBacia(montar()), terra = obterBacia(montar({ conteudo: 'terra' }));
    expect(calcularPesoBacia(agua)).toBeCloseTo(63.5, 0);
    expect(calcularPesoBacia(terra)).toBeCloseTo(81.8, 0);
    expect(vol(agua)).toBeCloseTo(61, 0);
    expect(vol(terra)).toBe(0);
  });

  it('aguasDe_BaciaGirada_TrocaOsLadosEFicaDentroDoFundo', () => {
    const [a] = aguasDe(montar(), obterBacia(montar())), S = montar({ rot: 90 }), [b] = aguasDe(S, obterBacia(S)), m = medirBacia(obterBacia(S));
    expect(b.mx).toBeCloseTo(a.mz, 5);
    expect(a.mx).toBeLessThan(m.L * m.afina / 2);
  });

  it('adicionarPeloBotao_BaciaComTerra_NaoRecebePecaDeAgua', () => {
    const S = montar({ conteudo: 'terra' });
    expect(adicionarPeloBotao(S, 'sifao').aviso).toContain('bacia com água');
    expect(adicionarPeloBotao(S, 'bomba').aviso).toBeTruthy();
    expect(oQueRecebe(S, obterBacia(S))).toEqual(['luz']);
    expect(adicionarPeloBotao(montar(), 'sifao').aviso).toBeUndefined();
  });

  it('calcular_TrocarAguaPorTerraComPecasDentro_Avisa', () => {
    let S = adicionarPeloBotao(montar(), 'bomba').projeto;
    S = adicionarPeloBotao(S, 'sifao').projeto;
    obterBacia(S).conteudo = 'terra';
    expect(listarAvisos(S)).toContain('está com terra, e a bomba');
    expect(listarAvisos(S)).toContain('Mude o que vai dentro dela para água');
  });

  it('litrosDeAreia_NaBacia_AcompanhaOFundoRedondo', () => {
    const S = adicionarPeloBotao(montar(), 'areia').projeto, areia = S.objs.find(o => o.type === 'areia')!;
    expect(litrosDeAreia(S, areia)).toBeCloseTo(4.4, 0);
  });

  it('hortaDe_CadaConteudo_MostraAsPlantasCertas', () => {
    const contar = (x: Record<string, unknown>) => { const S = montar(x); return hortaDe(S, obterBacia(S)).pes; };
    expect(contar({ conteudo: 'peixes' })).toEqual([]);
    expect(contar({ conteudo: 'plantas' }).length).toBeGreaterThan(5);
    expect(new Set(contar({ conteudo: 'terra' }).map(p => p.especie)).size).toBeGreaterThan(3);
    expect(contar({ conteudo: 'terra', horta: 'nada' })).toEqual([]);
    expect(contar({ conteudo: 'terra', horta: 'nada', fruta: 'limao' }).map(p => p.especie)).toEqual(['limao']);
    expect(contar({ conteudo: 'terra', fruta: 'morango' }).some(p => p.especie === 'morango')).toBe(true);
    const S = adicionarPeloBotao(montar({ conteudo: 'plantas' }), 'plantagua').projeto;
    expect(hortaDe(S, obterBacia(S)).pes).toEqual([]);
  });

  it('kitDeFiltro_JardineiraNaBacia_AguaCircula', () => {
    const S = calcular(kitDeFiltro(montar(), 'jardineira', obterBacia(montar()).id)).projeto, c = circuitoDaAgua(S);
    expect(S.objs.some(o => o.type === 'tanque')).toBe(false);
    expect(c.trechos).toHaveLength(2);
    expect(c.trechos.every(t => t.vazao > 0)).toBe(true);
    expect(listarAvisos(S)).toContain('na borda de plástico');
  });

  it.each([[54, 52, false], [54, 46, true], [44, 42, true]])('calcular_ApoioDe%sPor%s_AvisaSeOFundoFicaNoAr', (L, W, avisa) => {
    const S = adicionarPeca(projetoCom(), 'tampo', { L, W, x: 100, z: 60 }), id = S.objs[0].id;
    const T = adicionarPeca(S, 'bacia', { x: 100 + L / 2 - 37.5, z: 60 + W / 2 - 35.5, apoio: id });
    expect(listarAvisos(T).includes('parte do fundo fica fora')).toBe(avisa);
  });

  it('hortaDe_BaciaGiradaECoberta_AcompanhaOGiroEDeixaLivre', () => {
    const largura = (rot: number) => { const S = montar({ conteudo: 'plantas', L: 120, W: 60, rot }); return Math.max(...hortaDe(S, obterBacia(S)).pes.map(p => p.x)); };
    expect(largura(90)).toBeCloseTo(largura(0), 5);
    const S = montar({ conteudo: 'plantas' }), b = obterBacia(S), livre = hortaDe(S, b).pes.length;
    const T = adicionarPeca(S, 'sementeira', { L: 60, W: 20, x: b.x, z: b.z, apoio: b.id });
    expect(hortaDe(T, obterBacia(T)).pes.length).toBeLessThan(livre);
  });

  it('listarCargasMesa_BaciaNaMesa_ApoiaSoOFundo', () => {
    const S = adicionarPeca(projetoCom(), 'mesa', { modelo: 'pes', L: 150, W: 55, H: 87, x: 20, z: 50 }), mesa = S.objs[0];
    const T = adicionarPeca(S, 'bacia', { x: 57, z: 42, apoio: mesa.id }), [carga] = listarCargasMesa(T, porId(T, mesa.id)!);
    expect(carga.apoio).toBeCloseTo(71.2 * 0.75, 5);
    expect(carga.kg).toBeCloseTo(calcularPesoBacia(obterBacia(T)), 5);
  });

  it.each(['peixes', 'plantas', 'terra'])('passosDaMontagem_%s_TemPassosECompra', conteudo => {
    const S = montar({ conteudo }), r = calcular(S);
    expect(passosDaMontagem(S, obterBacia(S)).map(p => p.id)).toEqual(['apoiar', conteudo === 'terra' ? 'plantar' : 'encher']);
    expect(itensDeCompra(r).some(i => i.name.startsWith('Bacia de plástico de 80 L'))).toBe(true);
    expect(r.lit > 0).toBe(conteudo === 'terra');
  });
});
