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
    expect(JSON.parse(localStorage.getItem(CHAVE_DAS_PREFERENCIAS)!)).toEqual({ selecao: { cor: '#00c2ff', contorno: 'forte' } });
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
});
