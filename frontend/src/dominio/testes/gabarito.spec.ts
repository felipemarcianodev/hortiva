// Compara o domínio TypeScript com o gabarito gerado pelo protótipo (ferramentas/gabarito/gerar.mjs).
import { carregarProjeto, calcular, itensDeCompra, resumir, cobrirComIsopor, cortarIsoporEmVolta, pecasDaCotacao, resumoDaCotacao, subconjuntoDaCotacao } from '../index';
import exemploFixture from './fixtures/exemplo.json';
import exemploGabarito from './gabaritos/exemplo.json';
import aquaponiaFixture from './fixtures/aquaponia.json';
import aquaponiaGabarito from './gabaritos/aquaponia.json';
import andaresFixture from './fixtures/andares.json';
import andaresGabarito from './gabaritos/andares.json';
import paredesFixture from './fixtures/paredes.json';
import paredesGabarito from './gabaritos/paredes.json';
import canosFixture from './fixtures/canos.json';
import canosGabarito from './gabaritos/canos.json';
import rodiziosFixture from './fixtures/rodizios.json';
import rodiziosGabarito from './gabaritos/rodizios.json';
import limitesFixture from './fixtures/limites.json';
import limitesGabarito from './gabaritos/limites.json';
import migracaoFixture from './fixtures/migracao.json';
import migracaoGabarito from './gabaritos/migracao.json';
import migracaoCarregado from './gabaritos/migracao.carregado.json';
import canosFacesFixture from './fixtures/canos-faces.json';
import canosFacesGabarito from './gabaritos/canos-faces.json';
import obstaculosFixture from './fixtures/obstaculos.json';
import obstaculosGabarito from './gabaritos/obstaculos.json';
import cotacaoFixture from './fixtures/cotacao.json';
import cotacaoGabarito from './gabaritos/cotacao.json';
import legadoFixture from './fixtures/legado.json';
import legadoGabarito from './gabaritos/legado.json';
import operacoes from './gabaritos/operacoes.json';

const arred = (v: number): number => Math.round(v * 1e4) / 1e4;

const casos: [string, unknown, any][] = [
  ['exemplo', exemploFixture, exemploGabarito],
  ['aquaponia', aquaponiaFixture, aquaponiaGabarito],
  ['andares', andaresFixture, andaresGabarito],
  ['paredes', paredesFixture, paredesGabarito],
  ['canos', canosFixture, canosGabarito],
  ['rodizios', rodiziosFixture, rodiziosGabarito],
  ['limites', limitesFixture, limitesGabarito],
  ['migracao', migracaoFixture, migracaoGabarito],
  ['canos-faces', canosFacesFixture, canosFacesGabarito],
  ['obstaculos', obstaculosFixture, obstaculosGabarito],
  ['cotacao', cotacaoFixture, cotacaoGabarito],
  ['legado', legadoFixture, legadoGabarito],
];

describe('gabarito do protótipo', () => {
  describe.each(casos)('%s', (_nome, fixture, gabarito) => {
    it('resumo do cálculo igual ao do protótipo', () => {
      expect(resumir(calcular(carregarProjeto(fixture)))).toEqual(gabarito);
    });

    it('itens de compra iguais aos do protótipo', () => {
      const itens = itensDeCompra(calcular(carregarProjeto(fixture))).map(i => ({
        key: i.key,
        name: i.name,
        qty: arred(i.qty),
        unit: i.unit,
        detail: i.detail,
      }));
      expect(itens).toEqual(gabarito.compras);
    });

    it('não muta a fixture', () => {
      const copia = JSON.parse(JSON.stringify(fixture));
      calcular(carregarProjeto(fixture));
      expect(fixture).toEqual(copia);
    });
  });

  it('carregarProjeto da migração igual ao migrate() do protótipo', () => {
    expect(JSON.parse(JSON.stringify(carregarProjeto(migracaoFixture)))).toEqual(migracaoCarregado);
  });

  describe('operações do protótipo', () => {
    const redondo = (v: any): any => Array.isArray(v) ? v.map(redondo) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redondo(x)])) : typeof v === 'number' ? arred(v) + 0 : v;
    const gab = operacoes as any;
    /** Como na tela: o projeto é calculado (peças posicionadas) antes da operação. */
    const calculado = () => calcular(carregarProjeto(obstaculosFixture)).projeto;
    const comoNoGabarito = (p: any) => ({ seq: p.seq, objs: redondo(JSON.parse(JSON.stringify(p.objs))) });

    it.each(['fundo', 'esq', 'dir', 'chao', 'teto'] as const)('cobrirComIsopor em %s igual ao isoTile do protótipo', parede => {
      const esperado = gab.isoTile[parede];
      const r = cobrirComIsopor(calculado(), parede);
      expect(comoNoGabarito(r)).toEqual({ seq: esperado.seq, objs: esperado.objs });
      expect(r.sel).toBe(esperado.ultima ?? undefined);
    });

    it.each(Object.keys(gab.isoCut))('cortarIsoporEmVolta de %s igual ao isoCut do protótipo', id => {
      const esperado = gab.isoCut[id];
      const r = cortarIsoporEmVolta(calculado(), id);
      expect(comoNoGabarito(r)).toEqual({ seq: esperado.seq, objs: esperado.objs });
    });

    it.each(['all', 'st1', 'custom'])('cotação no modo %s igual ao qBase e ao subset do protótipo', modo => {
      const esperado = gab.cotacao[modo];
      const p = carregarProjeto(cotacaoFixture);
      p.quotes = { ...p.quotes, mode: modo, ids: esperado.ids };
      expect(pecasDaCotacao(p).map(o => o.id)).toEqual(esperado.base);
      expect(subconjuntoDaCotacao(p).map(o => o.id)).toEqual(esperado.subconjunto);
      const itens = itensDeCompra(calcular(p, esperado.subconjunto)).map(i => ({ key: i.key, name: i.name, qty: arred(i.qty), unit: i.unit, detail: i.detail }));
      expect(itens).toEqual(esperado.compras);
    });

    describe('resumoDaCotacao igual ao renderQuotes do protótipo', () => {
      const resumo = gab.cotacao.resumo;
      const c2 = (v: number): number => Math.round(v * 100) / 100;
      const casos = Object.entries(resumo.cenarios).flatMap(([cenario, cen]: [string, any]) =>
        Object.entries(cen.modos).map(([modo, esperado]) => [cenario, modo, cen.precos, esperado] as [string, string, any, any]));

      it.each(casos)('%s no modo %s', (_cenario, modo, precos, esperado) => {
        const p = carregarProjeto(cotacaoFixture);
        p.quotes = { ...p.quotes, mode: modo, ids: gab.cotacao[modo].ids };
        const r = resumoDaCotacao(p, precos, resumo.lojas);
        expect(r.titulo).toBe(esperado.titulo);
        expect(r.totais.map(c2)).toEqual(esperado.totais);
        expect(r.cotados).toEqual(esperado.cotados);
        expect(r.totalDeItens).toBe(esperado.totalDeItens);
        expect(c2(r.melhorTotal)).toBe(esperado.melhorTotal);
        expect(r.lojaMaisBarata).toBe(esperado.lojaMaisBarata);
        expect(r.porStatus).toEqual(esperado.porStatus);
        expect(r.linhas.map(l => l.item.key)).toEqual(esperado.linhas.map((l: any) => l.chave));
        expect(r.linhas.map(l => l.melhorTotal == null ? null : c2(l.melhorTotal))).toEqual(esperado.linhas.map((l: any) => l.melhorTotal));
        expect(r.linhas.map(l => l.precos.map(v => v != null && v === l.melhor))).toEqual(esperado.linhas.map((l: any) => l.destaques));
      });
    });
  });
});
