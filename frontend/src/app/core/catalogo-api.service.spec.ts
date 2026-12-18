import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CatalogoApiService } from './catalogo-api.service';
import { ErroDaApi } from './projetos-api.service';

describe('CatalogoApiService', () => {
  let api: CatalogoApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(CatalogoApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lista as lojas', () => {
    let r: unknown;
    api.listarLojas().subscribe(x => r = x);
    const req = http.expectOne('/api/lojas');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 'a', nome: 'Loja 1', ordem: 1 }]);
    expect(r).toEqual([{ id: 'a', nome: 'Loja 1', ordem: 1 }]);
  });

  it('renomeia a loja com PUT e o nome no corpo', () => {
    api.renomearLoja('abc', 'Atacado').subscribe();
    const req = http.expectOne('/api/lojas/abc');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ nome: 'Atacado' });
    req.flush({ id: 'abc', nome: 'Atacado', ordem: 1 });
  });

  it('consulta os preços pelas chaves', () => {
    let r: unknown;
    api.consultarPrecos(['a', 'b']).subscribe(x => r = x);
    const req = http.expectOne('/api/precos/consulta');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ chaves: ['a', 'b'] });
    req.flush([{ chave: 'a', valores: [1, null, null] }, { chave: 'b', valores: [null, null, null] }]);
    expect(r).toHaveLength(2);
  });

  it('grava um preço com PUT', () => {
    const corpo = { chave: 'a', nome: 'Tábua', unidade: 'peça', lojaId: 'l1', valor: 12.5 };
    api.gravarPreco(corpo).subscribe();
    const req = http.expectOne('/api/precos');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(corpo);
    req.flush({ chave: 'a', valores: [12.5, null, null] });
  });

  it('importa os preços do protótipo', () => {
    const q = { stores: ['A', 'B', 'C'], prices: { a: [1, '', ''] } };
    let r: unknown;
    api.importarPrecos(q).subscribe(x => r = x);
    const req = http.expectOne('/api/precos/importar');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(q);
    req.flush({ precosCriados: 1, lojasRenomeadas: 3 });
    expect(r).toEqual({ precosCriados: 1, lojasRenomeadas: 3 });
  });

  it('converte o erro do contrato e a falta de conexão', () => {
    const erros: ErroDaApi[] = [];
    api.renomearLoja('x', '').subscribe({ error: e => erros.push(e) });
    http.expectOne('/api/lojas/x').flush({ codigo: 'validacao', mensagem: 'Nome inválido.' }, { status: 400, statusText: 'Bad Request' });
    api.listarLojas().subscribe({ error: e => erros.push(e) });
    http.expectOne('/api/lojas').error(new ProgressEvent('error'));
    expect(erros[0].codigo).toBe('validacao');
    expect(erros[0].mensagem).toBe('Nome inválido.');
    expect(erros[1].codigo).toBe('sem-conexao');
    expect(erros[1].transitorio).toBe(true);
  });
});
