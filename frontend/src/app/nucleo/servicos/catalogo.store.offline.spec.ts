import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ArmazenamentoLocal } from './armazenamento-local.service';
import { CatalogoStore, ESPERA_NOVA_TENTATIVA_MS, ESPERA_PARA_GRAVAR_MS } from './catalogo.store';

const LOJAS = [{ id: 'l1', nome: 'Casa', ordem: 1 }, { id: 'l2', nome: 'Obra', ordem: 2 }, { id: 'l3', nome: 'Rede', ordem: 3 }];
const ITEM = { chave: 'tabua', nome: 'Tábua', unidade: 'un' };
const SEM_REDE = { status: 0, statusText: 'Unknown Error' };

// Os arquivos de teste dividem o mesmo processo: sem isto, o banco falso continuaria ligado no próximo.
afterAll(() => { globalThis.indexedDB = undefined as never; });

describe('CatalogoStore: cópia local e fila de preços sem rede', () => {
  let http: HttpTestingController;
  let store: CatalogoStore;
  let arm: ArmazenamentoLocal;

  const subir = async (): Promise<void> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    arm = TestBed.inject(ArmazenamentoLocal);
    await arm.abrir();
    store = TestBed.inject(CatalogoStore);
    http = TestBed.inject(HttpTestingController);
  };
  const semRede = (...urls: string[]): void => urls.forEach(u => http.expectOne(u).error(new ProgressEvent('error'), SEM_REDE));
  const lerOnline = (): void => {
    store.carregar(['tabua']);
    http.expectOne('/api/lojas').flush(LOJAS);
    http.expectOne('/api/precos/consulta').flush([{ chave: 'tabua', valores: [10, null, null] }]);
  };

  beforeEach(async () => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await subir();
  });
  afterEach(() => vi.useRealTimers());

  it('guarda as lojas e os preços lidos e os mostra quando a API não responde', async () => {
    lerOnline();
    await arm.descarregar();

    await subir();
    store.carregar(['tabua']);
    semRede('/api/lojas', '/api/precos/consulta');
    expect(store.carregado()).toBe(true);
    expect(store.daCopiaLocal()).toBe(true);
    expect(store.nomes()[0]).toBe('Casa');
    expect(store.textoDoPreco('tabua', 0)).toBe('10');
    expect(store.aviso()).toContain('Sem conexão');
  });

  it('sem rede e sem cópia, mantém o aviso antigo de falha', () => {
    store.carregar(['tabua']);
    semRede('/api/lojas', '/api/precos/consulta');
    expect(store.daCopiaLocal()).toBe(false);
    expect(store.aviso()).toContain('Não foi possível ler');
  });

  it('preço digitado sem rede vai para a fila (último valor vence) e sobe quando a conexão volta', async () => {
    lerOnline();
    store.digitarPreco(ITEM, 0, '11');
    vi.advanceTimersByTime(ESPERA_PARA_GRAVAR_MS);
    semRede('/api/precos');
    store.digitarPreco(ITEM, 0, '12,5');
    vi.advanceTimersByTime(ESPERA_PARA_GRAVAR_MS);
    semRede('/api/precos');
    expect(arm.fila()).toHaveLength(1);
    expect(arm.fila()[0].texto).toBe('12,5');
    expect(store.aviso()).toContain('guardado neste aparelho');
    expect(store.textoDoPreco('tabua', 0)).toBe('12,5');
    await arm.descarregar();

    // o app fecha e abre de novo, ainda sem rede: a fila e o valor continuam
    await subir();
    expect(store.textoDoPreco('tabua', 0)).toBe('12,5');
    expect(store.temPendencia()).toBe(true);

    // a conexão volta: relê o catálogo e envia só o último valor
    globalThis.dispatchEvent(new Event('online'));
    http.expectOne('/api/lojas').flush(LOJAS);
    const put = http.expectOne(r => r.method === 'PUT' && r.url === '/api/precos');
    expect(put.request.body).toMatchObject({ chave: 'tabua', lojaId: 'l1', valor: 12.5 });
    put.flush({ chave: 'tabua', valores: [12.5, null, null] });
    expect(store.temPendencia()).toBe(false);
    expect(arm.fila()).toHaveLength(0);
    expect(store.aviso()).toBe('');
    http.verify();
  });

  it('tenta de novo sozinho depois de 10 s', () => {
    lerOnline();
    store.digitarPreco(ITEM, 0, '5');
    vi.advanceTimersByTime(ESPERA_PARA_GRAVAR_MS);
    semRede('/api/precos');
    vi.advanceTimersByTime(ESPERA_NOVA_TENTATIVA_MS);
    http.expectOne('/api/lojas').flush(LOJAS);
    http.expectOne('/api/precos/consulta').flush([{ chave: 'tabua', valores: [null, null, null] }]);
    http.expectOne(r => r.method === 'PUT').flush({ chave: 'tabua', valores: [5, null, null] });
    expect(arm.fila()).toHaveLength(0);
  });
});
