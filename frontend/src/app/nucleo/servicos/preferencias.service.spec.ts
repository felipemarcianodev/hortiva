import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CHAVE_DAS_PREFERENCIAS, PreferenciasService } from './preferencias.service';

describe('PreferenciasService', () => {
  beforeEach(() => { localStorage.clear(); TestBed.resetTestingModule(); });

  it('sem nada gravado, usa o padrão', () => {
    expect(TestBed.inject(PreferenciasService).selecao()).toEqual({ cor: '#ff2bd6', contorno: 'medio' });
  });

  it('grava no navegador e lê de volta numa sessão nova', () => {
    TestBed.inject(PreferenciasService).alterarSelecao({ cor: '#00C2FF', contorno: 'forte' });
    expect(JSON.parse(localStorage.getItem(CHAVE_DAS_PREFERENCIAS)!)).toMatchObject({ selecao: { cor: '#00c2ff', contorno: 'forte' } });
    TestBed.resetTestingModule();
    expect(TestBed.inject(PreferenciasService).selecao()).toEqual({ cor: '#00c2ff', contorno: 'forte' });
  });

  it('valor inválido ou JSON quebrado viram o padrão; restaurar volta ao padrão', () => {
    localStorage.setItem(CHAVE_DAS_PREFERENCIAS, '{quebrado');
    const p = TestBed.inject(PreferenciasService);
    expect(p.selecao().cor).toBe('#ff2bd6');
    p.alterarSelecao({ cor: 'azul' as never });
    expect(p.selecao().cor).toBe('#ff2bd6');
    p.alterarSelecao({ contorno: 'fino' });
    p.restaurarPadrao();
    expect(p.selecao()).toEqual({ cor: '#ff2bd6', contorno: 'medio' });
  });

  const reabrir = (): PreferenciasService => { TestBed.resetTestingModule(); return TestBed.inject(PreferenciasService); };

  it('a tela abre como a pessoa deixou, com a animação ligada para quem nunca mexeu', () => {
    const p = TestBed.inject(PreferenciasService);
    expect(p.tela().opcoes).toEqual({ guias: true, soEmCotacao: false, animar: true, girarComUmDedo: false });
    p.lembrar({ opcoes: { ...p.tela().opcoes, animar: false }, aba: 'montar', passo: 25, grupos: [], situacao: 2, registros: 3 });
    p.lembrarVista('p1', { pos: [1, 2, 3], alvo: [4, 5, 6] });
    p.lembrarSelecionada('p1', 'o7');
    p.alterarSelecao({ contorno: 'fino' });
    expect(reabrir().tela()).toEqual({
      opcoes: { guias: true, soEmCotacao: false, animar: false, girarComUmDedo: false }, aba: 'montar', passo: 25, grupos: [], situacao: 2, registros: 3,
      vistas: { p1: { pos: [1, 2, 3], alvo: [4, 5, 6] } }, selecionadas: { p1: 'o7' },
    });
    const q = TestBed.inject(PreferenciasService);
    q.esquecerVista('p1');
    expect(reabrir().tela().vistas).toEqual({});
  });

  it('ignora o que estiver fora do formato e lembra só dos 50 projetos mais recentes', () => {
    localStorage.setItem(CHAVE_DAS_PREFERENCIAS, JSON.stringify({ tela: { opcoes: { animar: 'não' }, aba: 'x', passo: 7, situacao: -1, vistas: { a: { pos: [1, null, 2], alvo: [0, 0, 0] } }, selecionadas: { a: 3 } } }));
    const p = reabrir();
    expect(p.tela()).toMatchObject({ opcoes: { animar: true }, aba: 'pecas', passo: 5, situacao: 0, vistas: {}, selecionadas: {} });
    for (let i = 0; i < 60; i++) p.lembrarSelecionada('p' + i, 'o1');
    expect(Object.keys(p.tela().selecionadas)).toHaveLength(50);
    expect(p.tela().selecionadas['p59']).toBe('o1');
  });

  it('tela_GirarVistaFicouLigado_AbreDesligado', () => {
    localStorage.setItem(CHAVE_DAS_PREFERENCIAS, JSON.stringify({ tela: { opcoes: { guias: false, girarComUmDedo: true } } }));
    expect(TestBed.inject(PreferenciasService).tela().opcoes).toMatchObject({ guias: false, girarComUmDedo: false });
  });
});
