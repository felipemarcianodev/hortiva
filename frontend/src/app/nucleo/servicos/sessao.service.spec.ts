import 'fake-indexeddb/auto';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IDBFactory } from 'fake-indexeddb';
import type Keycloak from 'keycloak-js';
import { ErroDaApi } from '../modelos/erro-da-api';
import { sessaoInterceptor } from './sessao.interceptor';
import { CHAVE_DO_USUARIO, CRIAR_KEYCLOAK, PAGINA, SessaoService } from './sessao.service';

const ANA = { sub: 'id-ana', name: 'Ana', roles: ['admin'] };

/** Keycloak de mentira: `sessao` diz quem está logado nele. */
const servidor = { noAr: true, vencido: false, sessao: null as null | typeof ANA, renova: 'sim' as 'sim' | 'recusa' | 'rede', logins: [] as unknown[], saidas: 0 };

const falso = (): Keycloak => {
  const kc = {
    token: undefined as string | undefined, tokenParsed: undefined as unknown,
    init: async () => { if (servidor.sessao) { kc.token = 'tok'; kc.tokenParsed = servidor.sessao; } return !!servidor.sessao; },
    updateToken: async () => {
      if (servidor.renova === 'recusa') { kc.token = undefined; throw new Error('recusada'); }
      if (servidor.renova === 'rede') throw new Error('rede');
      return true;
    },
    isTokenExpired: () => servidor.vencido,
    login: async (o: unknown) => { servidor.logins.push(o); },
    logout: async () => { servidor.saidas++; },
  };
  return kc as unknown as Keycloak;
};

// Os arquivos de teste dividem o mesmo processo: sem isto, o banco falso continuaria ligado no próximo.
afterAll(() => { globalThis.indexedDB = undefined as never; });

describe('SessaoService', () => {
  let recargas = 0;
  let agora = 1_000_000;

  const novo = (): SessaoService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([sessaoInterceptor])), provideHttpClientTesting(),
      { provide: CRIAR_KEYCLOAK, useValue: falso },
      { provide: PAGINA, useValue: { origem: 'http://x', endereco: () => 'http://x/caderno', recarregar: () => { recargas++; } } },
    ] });
    return TestBed.inject(SessaoService);
  };
  const respirar = () => new Promise(ok => setTimeout(ok, 20));

  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    Object.assign(servidor, { noAr: true, vencido: false, sessao: ANA, renova: 'sim', logins: [], saidas: 0 });
    recargas = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => agora);
    vi.stubGlobal('fetch', async () => { if (!servidor.noAr) throw new TypeError('rede'); return new Response('{}'); });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('com a sessão terminada, a cópia local não abre mais sem um novo login', async () => {
    localStorage.setItem(CHAVE_DO_USUARIO, JSON.stringify({ id: 'id-ana', nome: 'Ana', administrador: true }));
    servidor.sessao = null;
    void novo().iniciar();
    await respirar();
    expect(localStorage.getItem(CHAVE_DO_USUARIO)).toBeNull();
    servidor.noAr = false;
    const s = novo();
    await s.iniciar();
    expect(s.estado()).toBe('bloqueado');
  });

  it('entra em silêncio, guarda quem é e entrega o token', async () => {
    const s = novo();
    await s.iniciar();
    expect(s.estado()).toBe('conectado');
    expect(s.administrador()).toBe(true);
    expect(await s.token()).toBe('tok');
    expect(JSON.parse(localStorage.getItem(CHAVE_DO_USUARIO)!)).toEqual({ id: 'id-ana', nome: 'Ana', administrador: true });
    expect(localStorage.getItem(CHAVE_DO_USUARIO)).not.toContain('tok');
  });

  it('sem sessão no Keycloak, vai para o login e o app não sobe', async () => {
    servidor.sessao = null;
    const s = novo();
    let subiu = false;
    void s.iniciar().then(() => { subiu = true; });
    await respirar();
    expect(subiu).toBe(false);
    expect(servidor.logins).toEqual([{ redirectUri: 'http://x/caderno' }]);
  });

  it('sem Keycloak, abre com a cópia de quem já entrou e entra sozinho quando ele volta', async () => {
    await novo().iniciar();
    servidor.noAr = false;
    const s = novo();
    await s.iniciar();
    expect(s.estado()).toBe('copia-local');
    expect(s.usuario()?.nome).toBe('Ana');

    servidor.noAr = true;
    expect(await s.token()).toBeNull(); // ainda dentro do intervalo entre tentativas
    agora += 20_000;
    expect(await s.token()).toBe('tok');
    expect(s.estado()).toBe('conectado');
  });

  it('se outra pessoa entrou enquanto a cópia local estava aberta, recarrega', async () => {
    await novo().iniciar();
    servidor.noAr = false;
    const s = novo();
    await s.iniciar();
    Object.assign(servidor, { noAr: true, sessao: { sub: 'id-bia', name: 'Bia', roles: [] } });
    agora += 20_000;
    expect(await s.token()).toBeNull();
    expect(recargas).toBe(1);
  });

  it('sem Keycloak e sem ninguém que já entrou, bloqueia', async () => {
    servidor.noAr = false;
    const s = novo();
    await s.iniciar();
    expect(s.estado()).toBe('bloqueado');
  });

  it('renovação recusada pede para entrar; falha de rede mantém o token', async () => {
    const s = novo();
    await s.iniciar();
    servidor.renova = 'rede';
    expect(await s.token()).toBe('tok');
    expect(s.estado()).toBe('conectado');
    servidor.renova = 'recusa';
    expect(await s.token()).toBeNull();
    expect(s.estado()).toBe('entrar');
  });

  it('Keycloak fora do ar com o token vencido: segue com a cópia local e volta sozinho', async () => {
    const s = novo();
    await s.iniciar();
    Object.assign(servidor, { noAr: false, renova: 'rede', vencido: true });
    expect(await s.token()).toBeNull();
    expect(s.estado()).toBe('copia-local');
    Object.assign(servidor, { noAr: true, renova: 'sim', vencido: false });
    agora += 20_000;
    expect(await s.token()).toBe('tok');
  });

  it('com o Keycloak fora do ar, "Entrar" não tira a pessoa do app', async () => {
    const s = novo();
    await s.iniciar();
    s.recusado();
    servidor.noAr = false;
    s.entrar();
    await respirar();
    expect(servidor.logins).toEqual([]);
    expect(s.estado()).toBe('copia-local');
  });

  it('ao sair, esquece quem era', async () => {
    const s = novo();
    await s.iniciar();
    s.encerrar();
    await respirar();
    expect(servidor.saidas).toBe(1);
    expect(localStorage.getItem(CHAVE_DO_USUARIO)).toBeNull();
  });

  describe('chamadas da API', () => {
    const chamar = (url: string) => {
      const r: { erro?: unknown } = {};
      TestBed.inject(HttpClient).get(url).subscribe({ error: (e: unknown) => { r.erro = e; } });
      return r;
    };

    it('leva o token só para a API e pede para entrar quando ela recusa', async () => {
      const s = novo(), http = TestBed.inject(HttpTestingController);
      await s.iniciar();
      chamar('/api/projetos');
      chamar('/api/health');
      chamar('https://fora.com/api/projetos');
      await respirar();
      const api = http.expectOne('/api/projetos');
      expect(api.request.headers.get('Authorization')).toBe('Bearer tok');
      expect(http.expectOne('/api/health').request.headers.has('Authorization')).toBe(false);
      expect(http.expectOne('https://fora.com/api/projetos').request.headers.has('Authorization')).toBe(false);
      api.flush({}, { status: 401, statusText: 'x' });
      expect(s.estado()).toBe('entrar');
    });

    it('sem sessão, a chamada não sai e o erro é passageiro', async () => {
      const s = novo(), http = TestBed.inject(HttpTestingController);
      await s.iniciar();
      s.recusado();
      const r = chamar('/api/projetos');
      await respirar();
      http.expectNone('/api/projetos');
      expect((r.erro as ErroDaApi).codigo).toBe('nao-autenticado');
      expect((r.erro as ErroDaApi).transitorio).toBe(true);
    });
  });
});
