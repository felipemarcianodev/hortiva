import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AparenciaService, CHAVE_DA_APARENCIA } from './aparencia.service';
import { SessaoService } from './sessao.service';

describe('AparenciaService', () => {
  let http: HttpTestingController;

  /** Abre o app como uma pessoa, conectada ou com a cópia local. */
  const abrir = (id = 'ana', conectado = true): AparenciaService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    const sessao = TestBed.inject(SessaoService);
    sessao.usuario.set({ id, nome: 'Pessoa', administrador: false });
    sessao.estado.set(conectado ? 'conectado' : 'copia-local');
    const s = TestBed.inject(AparenciaService);
    TestBed.tick();
    return s;
  };
  const naTela = () => document.documentElement.dataset['paleta'];

  beforeEach(() => localStorage.clear());
  afterEach(() => { http.verify(); delete document.documentElement.dataset['paleta']; });

  it('começa na Sálvia e passa para a que está no servidor', () => {
    const s = abrir();
    expect(naTela()).toBe('salvia');
    http.expectOne({ method: 'GET', url: '/api/preferencias' }).flush({ paleta: 2 });
    expect(s.paleta()).toBe(2);
    expect(naTela()).toBe('brisa');
  });

  it('escolher aplica na hora, e a leitura atrasada não desfaz a escolha', () => {
    abrir().escolher(2);
    expect(naTela()).toBe('brisa');
    http.expectOne({ method: 'GET', url: '/api/preferencias' }).flush({ paleta: 1 });
    http.expectOne({ method: 'PUT', url: '/api/preferencias' }).flush({ paleta: 2 });
    expect(naTela()).toBe('brisa');
  });

  it('a escolha chega ao servidor e deixa de ficar pendente', () => {
    const s = abrir();
    http.expectOne({ method: 'GET', url: '/api/preferencias' }).flush({ paleta: 1 });
    s.escolher(2);
    const put = http.expectOne({ method: 'PUT', url: '/api/preferencias' });
    expect(put.request.body).toEqual({ paleta: 2 });
    put.flush({ paleta: 2 });
    expect(JSON.parse(localStorage.getItem(CHAVE_DA_APARENCIA)!)).toEqual({ paleta: 2, usuario: 'ana', pendente: false });
  });

  it('trocas rápidas: envia uma por vez e termina na última', () => {
    const s = abrir();
    http.expectOne({ method: 'GET', url: '/api/preferencias' }).flush({ paleta: 1 });
    s.escolher(2);
    s.escolher(1);
    const primeiro = http.expectOne({ method: 'PUT', url: '/api/preferencias' });
    expect(primeiro.request.body).toEqual({ paleta: 2 });
    primeiro.flush({ paleta: 2 });
    const segundo = http.expectOne({ method: 'PUT', url: '/api/preferencias' });
    expect(segundo.request.body).toEqual({ paleta: 1 });
    segundo.flush({ paleta: 1 });
    expect(naTela()).toBe('salvia');
    expect(JSON.parse(localStorage.getItem(CHAVE_DA_APARENCIA)!).pendente).toBe(false);
  });

  it('escolha feita sem conexão sobe na próxima entrada da mesma pessoa', () => {
    abrir('ana', false).escolher(2);
    abrir('ana');
    expect(naTela()).toBe('brisa');
    expect(http.expectOne({ method: 'PUT', url: '/api/preferencias' }).request.body).toEqual({ paleta: 2 });
  });

  it('escolha pendente de uma pessoa não sobe na conta de outra', () => {
    abrir('ana', false).escolher(2);
    abrir('bia');
    http.expectOne({ method: 'GET', url: '/api/preferencias' }).flush({ paleta: 1 });
    expect(naTela()).toBe('salvia');
  });

  it('cópia quebrada, paleta desconhecida ou servidor fora do ar não mudam a tela', () => {
    localStorage.setItem(CHAVE_DA_APARENCIA, '{quebrado');
    abrir();
    http.expectOne('/api/preferencias').flush({ paleta: 9 });
    expect(naTela()).toBe('salvia');
    localStorage.setItem(CHAVE_DA_APARENCIA, '{"paleta":2}');
    abrir();
    http.expectOne('/api/preferencias').flush(null, { status: 0, statusText: 'erro' });
    expect(naTela()).toBe('brisa');
  });
});
