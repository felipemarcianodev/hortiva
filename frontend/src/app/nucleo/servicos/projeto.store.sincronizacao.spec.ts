import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { example } from '../../../dominio';
import { CHAVE_DO_PROJETO, CHAVE_DO_SERVIDOR } from './armazenamento-local.service';
import { ProjetoStore } from './projeto.store';

const ID = '11111111-1111-1111-1111-111111111111';
const OUTRO = '22222222-2222-2222-2222-222222222222';
const dados = (seq = 9): any => ({ ...example(), seq });
const servidor = (versao: number, extra: Record<string, unknown> = {}): any => ({
  id: ID, nome: 'Meu projeto', versao, dados: dados(), criadoEm: '2026-01-01T00:00:00Z', atualizadoEm: '2026-01-01T00:00:00Z', ...extra,
});
const conflito = { codigo: 'conflito-de-versao', mensagem: 'O projeto mudou.', versaoAtual: 5 };

describe('ProjetoStore: sincronização com o servidor', () => {
  let store: ProjetoStore;
  let http: HttpTestingController;

  const criar = (): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(ProjetoStore);
    http = TestBed.inject(HttpTestingController);
  };
  const vinculo = (): any => JSON.parse(localStorage.getItem(CHAVE_DO_SERVIDOR) ?? 'null');
  const put = (): TestRequest => http.expectOne(r => r.method === 'PUT' && r.url === `/api/projetos/${ID}`);
  /** Abre com projeto já vinculado (versão 1) e deixa o estado em "salvo". */
  const abrirVinculado = (versao = 1): void => {
    localStorage.setItem(CHAVE_DO_SERVIDOR, JSON.stringify({ id: ID, versao, nome: 'Meu projeto', pendente: false }));
    criar();
    store.iniciarSincronizacao();
    http.expectOne(`/api/projetos/${ID}`).flush(servidor(versao));
  };

  beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); criar(); });
  afterEach(() => { http.verify(); vi.useRealTimers(); });

  describe('abertura', () => {
    const lista = [{ id: OUTRO, nome: 'Antigo', versao: 1, atualizadoEm: '2026-01-01T00:00:00Z' }, { id: ID, nome: 'Tanque', versao: 4, atualizadoEm: '2026-02-01T00:00:00Z' }];

    it('aparelho novo com projetos no servidor: abre o mais recente e não cria nada', () => {
      store.iniciarSincronizacao();
      http.expectOne('/api/projetos').flush(lista);
      http.expectOne(`/api/projetos/${ID}`).flush(servidor(4, { nome: 'Tanque', dados: dados(42) }));
      expect(store.nomeDoProjeto()).toBe('Tanque');
      expect(store.projeto().seq).toBe(42);
      expect(vinculo()).toMatchObject({ id: ID, versao: 4, pendente: false });
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });

    it('aparelho novo em que a pessoa já editou antes de a lista chegar: a edição vira um projeto novo', () => {
      store.iniciarSincronizacao();
      store.adicionar('bancada');
      http.expectOne('/api/projetos').flush(lista);
      http.expectOne(`/api/projetos/${ID}`).flush(servidor(4));
      const r = http.expectOne(x => x.method === 'POST' && x.url === '/api/projetos');
      expect(r.request.body.dados.objs).toHaveLength(9);
      r.flush(servidor(1), { status: 201, statusText: 'Created' });
    });

    it('aparelho novo com trabalho guardado e sem vínculo: sobe o que está nele, sem trocar', () => {
      localStorage.setItem(CHAVE_DO_PROJETO, JSON.stringify(dados(33)));
      criar();
      store.iniciarSincronizacao();
      expect(http.expectOne('/api/projetos').request.method).toBe('POST');
    });

    it('aparelho novo sem rede: não cria nada e tenta de novo; erro definitivo só avisa', () => {
      store.iniciarSincronizacao();
      http.expectOne('/api/projetos').error(new ProgressEvent('error'));
      expect(store.estadoDeSalvamento()).toBe('sem-conexao');
      vi.advanceTimersByTime(10000);
      http.expectOne('/api/projetos').flush({ codigo: 'sem-permissao', mensagem: 'Sem permissão.' }, { status: 403, statusText: 'Forbidden' });
      expect(store.mensagemDoProjeto()).toBe('Sem permissão.');
      vi.advanceTimersByTime(20000);
    });

    it('sem id salvo e sem nenhum projeto no servidor, cria a partir do projeto local (POST)', () => {
      store.iniciarSincronizacao();
      http.expectOne('/api/projetos').flush([]);
      const r = http.expectOne(x => x.method === 'POST' && x.url === '/api/projetos');
      expect(r.request.body.nome).toBe('Meu projeto');
      expect(r.request.body.dados.objs).toHaveLength(8);
      expect(store.estadoDeSalvamento()).toBe('salvando');
      r.flush(servidor(1), { status: 201, statusText: 'Created' });
      expect(store.estadoDeSalvamento()).toBe('salvo');
      expect(vinculo()).toMatchObject({ id: ID, versao: 1, pendente: false });
      expect(store.projetoDoServidorId()).toBe(ID);
    });

    it('com id salvo, carrega do servidor e troca o projeto local', () => {
      localStorage.setItem(CHAVE_DO_SERVIDOR, JSON.stringify({ id: ID, versao: 1, nome: 'Antigo', pendente: false }));
      criar();
      store.iniciarSincronizacao();
      http.expectOne(`/api/projetos/${ID}`).flush(servidor(3, { nome: 'Horta da varanda', dados: dados(42) }));
      expect(store.projeto().seq).toBe(42);
      expect(store.nomeDoProjeto()).toBe('Horta da varanda');
      expect(vinculo()).toMatchObject({ id: ID, versao: 3 });
      expect(JSON.parse(localStorage.getItem(CHAVE_DO_PROJETO)!).seq).toBe(42);
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });

    it('id que o servidor não conhece (404) recria a partir da cópia local', () => {
      localStorage.setItem(CHAVE_DO_SERVIDOR, JSON.stringify({ id: ID, versao: 1, nome: 'x', pendente: false }));
      criar();
      store.iniciarSincronizacao();
      http.expectOne(`/api/projetos/${ID}`).flush({ codigo: 'nao-encontrado', mensagem: 'Não achei.' }, { status: 404, statusText: 'Not Found' });
      http.expectOne(x => x.method === 'POST' && x.url === '/api/projetos').flush(servidor(1), { status: 201, statusText: 'Created' });
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });

    it('com mudança pendente e versão igual no servidor, envia a cópia local; com versão diferente, é conflito', () => {
      localStorage.setItem(CHAVE_DO_SERVIDOR, JSON.stringify({ id: ID, versao: 2, nome: 'x', pendente: true }));
      criar();
      store.iniciarSincronizacao();
      http.expectOne(`/api/projetos/${ID}`).flush(servidor(2));
      expect(put().request.body.versao).toBe(2);

      localStorage.setItem(CHAVE_DO_SERVIDOR, JSON.stringify({ id: ID, versao: 2, nome: 'x', pendente: true }));
      criar();
      store.iniciarSincronizacao();
      http.expectOne(`/api/projetos/${ID}`).flush(servidor(7));
      expect(store.estadoDeSalvamento()).toBe('conflito');
      expect(store.conflito()).toEqual({ versaoAtual: 7 });
    });

    it('sem conexão ao abrir, mantém o local e tenta de novo depois', () => {
      localStorage.setItem(CHAVE_DO_SERVIDOR, JSON.stringify({ id: ID, versao: 1, nome: 'x', pendente: false }));
      criar();
      store.iniciarSincronizacao();
      http.expectOne(`/api/projetos/${ID}`).error(new ProgressEvent('error'));
      expect(store.estadoDeSalvamento()).toBe('sem-conexao');
      expect(store.projeto().objs).toHaveLength(8);
      vi.advanceTimersByTime(10_000);
      http.expectOne(`/api/projetos/${ID}`).flush(servidor(1));
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });
  });

  describe('salvamento automático', () => {
    beforeEach(() => abrirVinculado());

    it('espera 2 s depois da última mudança (debounce) e manda um PUT só', () => {
      store.adicionar('caixa');
      expect(store.estadoDeSalvamento()).toBe('salvando');
      vi.advanceTimersByTime(1999);
      http.expectNone(`/api/projetos/${ID}`);
      store.adicionar('bancada');
      vi.advanceTimersByTime(1999);
      http.expectNone(`/api/projetos/${ID}`);
      vi.advanceTimersByTime(1);
      const r = put();
      expect(r.request.body.versao).toBe(1);
      expect(r.request.body.nome).toBe('Meu projeto');
      expect(r.request.body.dados.objs).toHaveLength(10);
      r.flush(servidor(2));
      expect(store.estadoDeSalvamento()).toBe('salvo');
      expect(vinculo()).toMatchObject({ versao: 2, pendente: false });
    });

    it('mudança durante um salvamento espera e salva depois, sem PUT concorrente', () => {
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      const primeiro = put();
      store.adicionar('bancada');
      vi.advanceTimersByTime(10_000);
      http.expectNone(`/api/projetos/${ID}`);
      primeiro.flush(servidor(2));
      expect(store.estadoDeSalvamento()).toBe('salvando');
      vi.advanceTimersByTime(2000);
      const segundo = put();
      expect(segundo.request.body.versao).toBe(2);
      expect(segundo.request.body.dados.objs).toHaveLength(10);
      segundo.flush(servidor(3));
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });

    it('desfazer também é salvo, e selecionar uma peça não dispara salvamento', () => {
      store.selecionar('o3');
      vi.advanceTimersByTime(5000);
      http.expectNone(`/api/projetos/${ID}`);
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      put().flush(servidor(2));
      store.desfazer();
      vi.advanceTimersByTime(2000);
      const r = put();
      expect(r.request.body.dados.objs).toHaveLength(8);
      r.flush(servidor(3));
    });

    it('renomear salva o nome novo; nome vazio é ignorado', () => {
      store.renomear('   ');
      vi.advanceTimersByTime(3000);
      http.expectNone(`/api/projetos/${ID}`);
      store.renomear('Horta nova');
      vi.advanceTimersByTime(2000);
      const r = put();
      expect(r.request.body.nome).toBe('Horta nova');
      r.flush(servidor(2, { nome: 'Horta nova' }));
    });
  });

  describe('conflito (409)', () => {
    beforeEach(() => {
      abrirVinculado();
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      put().flush(conflito, { status: 409, statusText: 'Conflict' });
    });

    it('mostra o conflito e para de enviar', () => {
      expect(store.estadoDeSalvamento()).toBe('conflito');
      expect(store.conflito()).toEqual({ versaoAtual: 5 });
      store.adicionar('bancada');
      vi.advanceTimersByTime(20_000);
      http.expectNone(`/api/projetos/${ID}`);
      expect(store.estadoDeSalvamento()).toBe('conflito');
    });

    it('saída "carregar a versão do servidor" descarta a local', () => {
      store.carregarVersaoDoServidor();
      http.expectOne(`/api/projetos/${ID}`).flush(servidor(5, { dados: dados(77) }));
      expect(store.projeto().seq).toBe(77);
      expect(store.estadoDeSalvamento()).toBe('salvo');
      expect(store.conflito()).toBeNull();
      expect(store.podeDesfazer()).toBe(false);
      vi.advanceTimersByTime(5000);
    });

    it('saída "manter a minha" refaz o PUT com a versão atual do servidor', () => {
      store.manterMinhaVersao();
      const r = put();
      expect(r.request.body.versao).toBe(5);
      expect(r.request.body.dados.objs).toHaveLength(9);
      r.flush(servidor(6));
      expect(store.estadoDeSalvamento()).toBe('salvo');
      expect(store.conflito()).toBeNull();
    });
  });

  describe('sem conexão', () => {
    beforeEach(() => abrirVinculado());

    it('guarda local, marca sem-conexao e tenta de novo a cada 10 s', () => {
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      put().error(new ProgressEvent('error'));
      expect(store.estadoDeSalvamento()).toBe('sem-conexao');
      expect(vinculo().pendente).toBe(true);
      expect(JSON.parse(localStorage.getItem(CHAVE_DO_PROJETO)!).objs).toHaveLength(9);
      vi.advanceTimersByTime(9999);
      http.expectNone(`/api/projetos/${ID}`);
      vi.advanceTimersByTime(1);
      put().error(new ProgressEvent('error'));
      vi.advanceTimersByTime(10_000);
      put().flush(servidor(2));
      expect(store.estadoDeSalvamento()).toBe('salvo');
      expect(vinculo().pendente).toBe(false);
    });

    it('tenta de novo assim que o navegador volta a ficar online', () => {
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      put().error(new ProgressEvent('error'));
      globalThis.dispatchEvent(new Event('online'));
      put().flush(servidor(2));
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });

    it('413 (corpo-muito-grande) é definitivo: mostra a mensagem, mantém a cópia local e não tenta de novo', () => {
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      put().flush({ codigo: 'corpo-muito-grande', mensagem: 'O projeto passa de 5 MB.' }, { status: 413, statusText: 'Payload Too Large' });
      expect(store.mensagemDoProjeto()).toBe('O projeto passa de 5 MB.');
      expect(JSON.parse(localStorage.getItem(CHAVE_DO_PROJETO)!).objs).toHaveLength(9);
      expect(vinculo().pendente).toBe(true);
      vi.advanceTimersByTime(60_000);
      http.expectNone(`/api/projetos/${ID}`);
    });

    it('erro 500 também é tratado como falha passageira', () => {
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      put().flush('erro', { status: 500, statusText: 'Server Error' });
      expect(store.estadoDeSalvamento()).toBe('sem-conexao');
      vi.advanceTimersByTime(10_000);
      put().flush(servidor(2));
    });
  });

  describe('projetos e versões', () => {
    beforeEach(() => abrirVinculado());

    it('lista projetos e versões quando a seção abre, e mantém em dia depois de salvar', () => {
      store.observarListas(true);
      http.expectOne('/api/projetos').flush([{ id: ID, nome: 'Meu projeto', versao: 1, atualizadoEm: 'x' }]);
      http.expectOne(`/api/projetos/${ID}/versoes`).flush([{ id: 'v1', versao: 1, criadoEm: '2026-05-01T12:30:00Z' }]);
      // abrir a seção também lê o catálogo de preços, para o texto exportado levar os preços
      http.expectOne('/api/lojas').flush([]);
      http.expectOne('/api/precos/consulta').flush([]);
      expect(store.projetosDoServidor()).toHaveLength(1);
      expect(store.versoesDoProjeto()).toHaveLength(1);
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      put().flush(servidor(2));
      http.expectOne('/api/projetos').flush([]);
      http.expectOne(`/api/projetos/${ID}/versoes`).flush([{ id: 'v2', versao: 2, criadoEm: '2026-05-01T12:30:00Z' }, { id: 'v1', versao: 1, criadoEm: '2026-05-01T12:30:00Z' }]);
      expect(store.versoesDoProjeto()).toHaveLength(2);
      store.observarListas(false);
    });

    it('abrir outro projeto carrega do servidor e passa a salvar nele', () => {
      store.abrirProjeto(OUTRO);
      http.expectOne(`/api/projetos/${OUTRO}`).flush(servidor(4, { id: OUTRO, nome: 'Outro', dados: dados(55) }));
      expect(store.projeto().seq).toBe(55);
      expect(store.nomeDoProjeto()).toBe('Outro');
      expect(vinculo()).toMatchObject({ id: OUTRO, versao: 4 });
      store.adicionar('caixa');
      vi.advanceTimersByTime(2000);
      const r = http.expectOne(x => x.method === 'PUT' && x.url === `/api/projetos/${OUTRO}`);
      expect(r.request.body.versao).toBe(4);
      r.flush(servidor(5, { id: OUTRO }));
    });

    it('com mudança ainda não salva, pede confirmação antes de trocar de projeto', () => {
      store.adicionar('caixa');
      store.abrirProjeto(OUTRO);
      http.expectNone(`/api/projetos/${OUTRO}`);
      expect(store.confirmacao()?.titulo).toBe('Mudanças ainda não salvas');
      store.cancelarConfirmacao();
      vi.advanceTimersByTime(2000);
      put().flush(servidor(2));
    });

    it('excluir outro projeto pede confirmação, faz DELETE e tira da lista sem trocar o aberto', () => {
      store.projetosDoServidor.set([
        { id: ID, nome: 'Meu projeto', versao: 1, atualizadoEm: 'x' }, { id: OUTRO, nome: 'Outro', versao: 2, atualizadoEm: 'x' },
      ]);
      store.excluirProjeto(OUTRO);
      http.expectNone(r => r.method === 'DELETE');
      expect(store.confirmacao()?.texto).toContain('"Outro"');
      store.confirmacao()!.aoConfirmar();
      http.expectOne(r => r.method === 'DELETE' && r.url === `/api/projetos/${OUTRO}`).flush(null, { status: 204, statusText: 'No Content' });
      expect(store.projetosDoServidor().map(p => p.id)).toEqual([ID]);
      expect(store.projetoDoServidorId()).toBe(ID);
      expect(store.mensagemDoProjeto()).toBe('Projeto "Outro" excluído.');
    });

    it('excluir o projeto aberto abre o mais recente dos que sobraram', () => {
      store.projetosDoServidor.set([
        { id: ID, nome: 'Meu projeto', versao: 1, atualizadoEm: 'x' }, { id: OUTRO, nome: 'Outro', versao: 2, atualizadoEm: 'x' },
      ]);
      store.adicionar('caixa');
      store.excluirProjeto(ID);
      store.confirmacao()!.aoConfirmar();
      vi.advanceTimersByTime(5000);
      http.expectNone(r => r.method === 'PUT');
      http.expectOne(r => r.method === 'DELETE' && r.url === `/api/projetos/${ID}`).flush(null, { status: 204, statusText: 'No Content' });
      http.expectOne(`/api/projetos/${OUTRO}`).flush(servidor(2, { id: OUTRO, nome: 'Outro', dados: dados(9) }));
      expect(store.projetoDoServidorId()).toBe(OUTRO);
      expect(store.projeto().seq).toBe(9);
    });

    it('excluir o único projeto cria um projeto novo; falha no DELETE só mostra a mensagem', () => {
      store.projetosDoServidor.set([{ id: ID, nome: 'Meu projeto', versao: 1, atualizadoEm: 'x' }]);
      store.excluirProjeto(ID);
      store.confirmacao()!.aoConfirmar();
      http.expectOne(r => r.method === 'DELETE').flush({ codigo: 'nao-encontrado', mensagem: 'Projeto não encontrado.' }, { status: 404, statusText: 'Not Found' });
      expect(store.mensagemDoProjeto()).toBe('Projeto não encontrado.');
      expect(store.projetoDoServidorId()).toBe(ID);
      store.excluirProjeto(ID);
      store.confirmacao()!.aoConfirmar();
      http.expectOne(r => r.method === 'DELETE').flush(null, { status: 204, statusText: 'No Content' });
      const r = http.expectOne(x => x.method === 'POST' && x.url === '/api/projetos');
      r.flush(servidor(1, { id: OUTRO, nome: 'Novo projeto', dados: { ...dados(1), objs: [] } }), { status: 201, statusText: 'Created' });
      expect(store.projetoDoServidorId()).toBe(OUTRO);
      expect(store.projetosDoServidor()).toEqual([]);
    });

    it('criar novo projeto faz POST e abre o projeto vazio', () => {
      store.criarNovoProjeto();
      const r = http.expectOne(x => x.method === 'POST' && x.url === '/api/projetos');
      expect(r.request.body.nome).toBe('Novo projeto');
      expect(r.request.body.dados.objs).toEqual([]);
      r.flush(servidor(1, { id: OUTRO, nome: 'Novo projeto', dados: { ...dados(1), objs: [] } }), { status: 201, statusText: 'Created' });
      expect(store.projeto().objs).toEqual([]);
      expect(store.projetoDoServidorId()).toBe(OUTRO);
    });

    it('importar usa POST /api/projetos/importar e passa a salvar no projeto importado', () => {
      const texto = JSON.stringify({ ...example(), seq: 31 });
      expect(store.importar(texto)).toBe(true);
      vi.advanceTimersByTime(5000);
      http.expectNone(`/api/projetos/${ID}`);
      const r = http.expectOne(x => x.method === 'POST' && x.url === '/api/projetos/importar');
      expect(r.request.body.dados.seq).toBe(31);
      r.flush(servidor(1, { id: OUTRO, nome: 'Projeto importado' }), { status: 201, statusText: 'Created' });
      expect(store.nomeDoProjeto()).toBe('Projeto importado');
      expect(vinculo()).toMatchObject({ id: OUTRO, versao: 1 });
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });

    it('importar um JSON com quotes: o servidor importa os preços e o catálogo (já lido) é relido', () => {
      store.observarListas(true);
      http.expectOne('/api/projetos').flush([]);
      http.expectOne(`/api/projetos/${ID}/versoes`).flush([]);
      http.expectOne('/api/lojas').flush([]);
      http.expectOne('/api/precos/consulta').flush([]);
      store.importar(JSON.stringify({ ...example(), quotes: { stores: ['A', 'B', 'C'], prices: { 'dobradica': [8, '', ''] }, mode: 'all', ids: [] } }));
      const r = http.expectOne(x => x.method === 'POST' && x.url === '/api/projetos/importar');
      expect((r.request.body.dados.quotes as { prices: unknown }).prices).toEqual({ dobradica: [8, '', ''] });
      r.flush(servidor(1, { id: OUTRO }), { status: 201, statusText: 'Created' });
      // depois de importar, as lojas e os preços novos são lidos de novo (a aba e o texto exportado mostram o catálogo atual)
      http.expectOne('/api/lojas').flush([{ id: 'l1', nome: 'A', ordem: 1 }, { id: 'l2', nome: 'B', ordem: 2 }, { id: 'l3', nome: 'C', ordem: 3 }]);
      const consulta = http.expectOne('/api/precos/consulta');
      consulta.flush((consulta.request.body.chaves as string[]).map(c => ({ chave: c, valores: [c === 'dobradica' ? 8 : null, null, null] })));
      expect(JSON.parse(store.json()).quotes.stores).toEqual(['A', 'B', 'C']);
      http.match(() => true);
      store.observarListas(false);
    });

    it('importar sem conexão guarda local e, na nova tentativa, cria o projeto', () => {
      store.importar(JSON.stringify(example()));
      http.expectOne('/api/projetos/importar').error(new ProgressEvent('error'));
      expect(store.estadoDeSalvamento()).toBe('sem-conexao');
      vi.advanceTimersByTime(10_000);
      http.expectOne(x => x.method === 'POST' && x.url === '/api/projetos').flush(servidor(1, { id: OUTRO }), { status: 201, statusText: 'Created' });
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });

    it('restaurar uma versão manda a versão atual e carrega os dados devolvidos', () => {
      store.restaurarVersao('v1');
      const r = http.expectOne(x => x.method === 'POST' && x.url === `/api/projetos/${ID}/versoes/v1/restaurar`);
      expect(r.request.body).toEqual({ versao: 1 });
      r.flush(servidor(2, { dados: dados(61) }));
      expect(store.projeto().seq).toBe(61);
      expect(vinculo()).toMatchObject({ versao: 2 });
      expect(store.estadoDeSalvamento()).toBe('salvo');
    });

    it('restaurar com mudança não salva espera o salvamento; 409 vira conflito', () => {
      store.adicionar('caixa');
      store.restaurarVersao('v1');
      http.expectNone(`/api/projetos/${ID}/versoes/v1/restaurar`);
      expect(store.mensagemDoProjeto()).toContain('Espere o salvamento');
      vi.advanceTimersByTime(2000);
      put().flush(servidor(2));
      store.restaurarVersao('v1');
      http.expectOne(`/api/projetos/${ID}/versoes/v1/restaurar`).flush(conflito, { status: 409, statusText: 'Conflict' });
      expect(store.estadoDeSalvamento()).toBe('conflito');
    });
  });
});
