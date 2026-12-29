import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { example } from '../../../dominio';
import { ArmazenamentoLocal, CHAVE_DO_PROJETO, CHAVE_DO_SERVIDOR } from './armazenamento-local.service';
import { ProjetoStore } from './projeto.store';

const ID = '11111111-1111-1111-1111-111111111111';
const servidor = (versao: number, seq = 9): any => ({ id: ID, nome: 'Meu projeto', versao, dados: { ...example(), seq }, criadoEm: 'x', atualizadoEm: 'x' });
const SEM_REDE = { status: 0, statusText: 'Unknown Error' };

// Os arquivos de teste dividem o mesmo processo: sem isto, o banco falso continuaria ligado no próximo.
afterAll(() => { globalThis.indexedDB = undefined as never; });

describe('ProjetoStore: cópia local no IndexedDB e modo sem rede', () => {
  let http: HttpTestingController;
  let store: ProjetoStore;
  let arm: ArmazenamentoLocal;

  /** Sobe o app como o navegador faz: abre o banco antes de criar o store. */
  const subir = async (): Promise<void> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    arm = TestBed.inject(ArmazenamentoLocal);
    await arm.abrir();
    store = TestBed.inject(ProjetoStore);
    http = TestBed.inject(HttpTestingController);
  };
  const gravado = async (): Promise<void> => { await arm.descarregar(); };

  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => vi.useRealTimers());

  it('migra o localStorage antigo, abre o projeto de lá e apaga as chaves', async () => {
    localStorage.setItem(CHAVE_DO_PROJETO, JSON.stringify({ ...example(), seq: 33 }));
    localStorage.setItem(CHAVE_DO_SERVIDOR, JSON.stringify({ id: ID, versao: 2, nome: 'Da obra', pendente: true }));
    await subir();
    expect(store.projeto().seq).toBe(33);
    expect(store.nomeDoProjeto()).toBe('Da obra');
    expect(localStorage.getItem(CHAVE_DO_PROJETO)).toBeNull();
    expect(localStorage.getItem(CHAVE_DO_SERVIDOR)).toBeNull();
  });

  it('abre sem rede com a cópia local: mantém o projeto e mostra "sem conexão"', async () => {
    await subir();
    store.iniciarSincronizacao();
    http.expectOne('/api/projetos').flush([]);
    http.expectOne('/api/projetos').flush(servidor(1), { status: 201, statusText: 'Created' });
    store.adicionar('bancada');
    const seq = store.projeto().seq;
    vi.advanceTimersByTime(2000);
    http.expectOne(r => r.method === 'PUT').error(new ProgressEvent('error'), SEM_REDE);
    expect(store.estadoDeSalvamento()).toBe('sem-conexao');
    await gravado();

    // fecha o app e abre de novo sem rede
    await subir();
    expect(store.projeto().seq).toBe(seq);
    store.iniciarSincronizacao();
    http.expectOne(`/api/projetos/${ID}`).error(new ProgressEvent('error'), SEM_REDE);
    expect(store.projeto().seq).toBe(seq);
    expect(store.estadoDeSalvamento()).toBe('sem-conexao');
  });

  it('a rede volta e a mudança feita sem rede sobe pelo fluxo normal (versão igual, sem conflito)', async () => {
    await subir();
    store.iniciarSincronizacao();
    http.expectOne('/api/projetos').flush([]);
    http.expectOne('/api/projetos').flush(servidor(1), { status: 201, statusText: 'Created' });
    store.adicionar('bancada');
    vi.advanceTimersByTime(2000);
    http.expectOne(r => r.method === 'PUT').error(new ProgressEvent('error'), SEM_REDE);
    await gravado();

    await subir();
    store.iniciarSincronizacao();
    http.expectOne(`/api/projetos/${ID}`).error(new ProgressEvent('error'), SEM_REDE);
    globalThis.dispatchEvent(new Event('online'));
    http.expectOne(`/api/projetos/${ID}`).flush(servidor(1));
    const put = http.expectOne(r => r.method === 'PUT');
    expect(put.request.body.versao).toBe(1);
    put.flush(servidor(2));
    expect(store.estadoDeSalvamento()).toBe('salvo');
    expect(store.conflito()).toBeNull();
  });

  it('o servidor mudou enquanto o aparelho estava sem rede: entra o conflito', async () => {
    await subir();
    store.iniciarSincronizacao();
    http.expectOne('/api/projetos').flush([]);
    http.expectOne('/api/projetos').flush(servidor(1), { status: 201, statusText: 'Created' });
    store.adicionar('bancada');
    vi.advanceTimersByTime(2000);
    http.expectOne(r => r.method === 'PUT').error(new ProgressEvent('error'), SEM_REDE);
    await gravado();

    await subir();
    store.iniciarSincronizacao();
    http.expectOne(`/api/projetos/${ID}`).error(new ProgressEvent('error'), SEM_REDE);
    globalThis.dispatchEvent(new Event('online'));
    http.expectOne(`/api/projetos/${ID}`).flush(servidor(4));
    expect(store.estadoDeSalvamento()).toBe('conflito');
    expect(store.conflito()).toEqual({ versaoAtual: 4 });
    http.verify();
  });
});
