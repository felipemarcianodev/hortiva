import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';
import { AvisoConflitoComponent } from './aviso-conflito';
import { DialogoConfirmacaoComponent } from '../../../compartilhado/componentes/dialogo-confirmacao/dialogo-confirmacao';
import { IndicadorSalvamentoComponent } from './indicador-salvamento';
import { PainelComponent } from './painel';
import { ProjetosServidorComponent } from './projetos-servidor';
import { VersoesProjetoComponent } from './versoes-projeto';

describe('painel: projetos no servidor', () => {
  let store: ProjetoStore;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    store = TestBed.inject(ProjetoStore);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const montar = async <T>(tipo: new () => T) => {
    const fx = TestBed.createComponent(tipo);
    await fx.whenStable();
    fx.detectChanges();
    return { fx, el: fx.nativeElement as HTMLElement };
  };

  it('indicador: mostra o texto de cada estado, com aria-live', async () => {
    const { fx, el } = await montar(IndicadorSalvamentoComponent);
    const ind = (): HTMLElement => el.querySelector('[data-testid=indicador-salvamento]')!;
    expect(ind().getAttribute('aria-live')).toBe('polite');
    expect(ind().getAttribute('role')).toBe('status');
    const casos: Array<['salvo' | 'salvando' | 'sem-conexao' | 'conflito', string]> = [
      ['salvo', 'Salvo'], ['salvando', 'Salvando…'], ['sem-conexao', 'Sem conexão: guardado neste aparelho'], ['conflito', 'Conflito'],
    ];
    for (const [estado, texto] of casos) {
      store.estadoDeSalvamento.set(estado);
      fx.detectChanges();
      expect(ind().textContent?.trim()).toBe(texto);
    }
  });

  it('aviso de conflito: some sem conflito; com conflito mostra as duas saídas', async () => {
    const { fx, el } = await montar(AvisoConflitoComponent);
    expect(el.querySelector('[data-testid=aviso-conflito]')).toBeNull();
    store.conflito.set({ versaoAtual: 4 });
    fx.detectChanges();
    expect(el.querySelector('[data-testid=aviso-conflito]')?.getAttribute('role')).toBe('alert');
    expect(el.textContent).toContain('versão 4');
    const servidor = vi.spyOn(store, 'carregarVersaoDoServidor').mockImplementation(() => undefined);
    const minha = vi.spyOn(store, 'manterMinhaVersao').mockImplementation(() => undefined);
    expect(el.querySelector('[data-testid=carregar-servidor]')?.textContent).toContain('Carregar a versão do servidor');
    el.querySelector<HTMLButtonElement>('[data-testid=carregar-servidor]')!.click();
    el.querySelector<HTMLButtonElement>('[data-testid=manter-minha]')!.click();
    expect(servidor).toHaveBeenCalledOnce();
    expect(minha).toHaveBeenCalledOnce();
  });

  it('projetos: lista, abre, cria e renomeia', async () => {
    store.projetosDoServidor.set([
      { id: 'a', nome: 'Horta A', versao: 3, atualizadoEm: 'x' }, { id: 'b', nome: 'Horta B', versao: 1, atualizadoEm: 'x' },
    ]);
    store.projetoDoServidorId.set('a');
    const { fx, el } = await montar(ProjetosServidorComponent);
    const itens = el.querySelectorAll<HTMLButtonElement>('[data-testid=lista-de-projetos] button[aria-pressed]');
    expect(itens).toHaveLength(2);
    expect(itens[0].getAttribute('aria-pressed')).toBe('true');
    expect(itens[1].getAttribute('aria-pressed')).toBe('false');
    const abrir = vi.spyOn(store, 'abrirProjeto').mockImplementation(() => undefined);
    itens[1].click();
    expect(abrir).toHaveBeenCalledWith('b');
    const excluir = vi.spyOn(store, 'excluirProjeto').mockImplementation(() => undefined);
    const lixeiras = el.querySelectorAll<HTMLButtonElement>('[data-testid=excluir-projeto]');
    expect(lixeiras[1].getAttribute('aria-label')).toBe('Excluir o projeto Horta B');
    lixeiras[1].click();
    expect(excluir).toHaveBeenCalledWith('b');
    const criar = vi.spyOn(store, 'criarNovoProjeto').mockImplementation(() => undefined);
    el.querySelector<HTMLButtonElement>('[data-testid=novo-projeto]')!.click();
    expect(criar).toHaveBeenCalledOnce();
    const nome = el.querySelector<HTMLInputElement>('[data-testid=nome-projeto]')!;
    nome.value = '  Horta da varanda ';
    nome.dispatchEvent(new Event('change'));
    fx.detectChanges();
    expect(store.nomeDoProjeto()).toBe('Horta da varanda');
    expect(nome.value).toBe('Horta da varanda');
  });

  it('projetos: lista vazia mostra a orientação', async () => {
    const { el } = await montar(ProjetosServidorComponent);
    expect(el.textContent).toContain('Nenhum projeto no servidor ainda.');
  });

  it('versões: Restaurar abre o diálogo próprio e só restaura depois de confirmar', async () => {
    store.versoesDoProjeto.set([{ id: 'v2', versao: 2, criadoEm: '2026-05-01T12:30:00Z' }, { id: 'v1', versao: 1, criadoEm: '2026-04-01T12:30:00Z' }]);
    const restaurar = vi.spyOn(store, 'restaurarVersao').mockImplementation(() => undefined);
    const versoes = await montar(VersoesProjetoComponent);
    const dialogo = await montar(DialogoConfirmacaoComponent);
    const botoes = versoes.el.querySelectorAll<HTMLButtonElement>('[data-testid=restaurar]');
    expect(botoes).toHaveLength(1);
    expect(versoes.el.textContent).toContain('Versão 2');
    botoes[0].click();
    dialogo.fx.detectChanges();
    expect(restaurar).not.toHaveBeenCalled();
    expect(dialogo.el.querySelector('[role=alertdialog]')?.textContent).toContain('versão 1');
    dialogo.el.querySelector<HTMLButtonElement>('[data-testid=confirmar]')!.click();
    expect(restaurar).toHaveBeenCalledWith('v1');
  });

  it('versões: cancelar o diálogo não restaura nada', async () => {
    store.versoesDoProjeto.set([{ id: 'v2', versao: 2, criadoEm: '2026-05-01T12:30:00Z' }, { id: 'v1', versao: 1, criadoEm: '2026-05-01T12:30:00Z' }]);
    const restaurar = vi.spyOn(store, 'restaurarVersao').mockImplementation(() => undefined);
    const { el } = await montar(VersoesProjetoComponent);
    el.querySelector<HTMLButtonElement>('[data-testid=restaurar]')!.click();
    store.cancelarConfirmacao();
    expect(restaurar).not.toHaveBeenCalled();
    expect(store.confirmacao()).toBeNull();
  });

  it('seção: ao abrir busca as listas; o copiar JSON segue funcionando', async () => {
    store.iniciarSincronizacao();
    http.expectOne(r => r.method === 'GET' && r.url === '/api/projetos').flush([]);
    http.expectOne(r => r.method === 'POST' && r.url === '/api/projetos').flush(
      { id: 'a', nome: 'Meu projeto', versao: 1, dados: {}, criadoEm: '2026-05-01T12:30:00Z', atualizadoEm: 'x' }, { status: 201, statusText: 'Created' });
    const { fx, el } = await montar(PainelComponent);
    const detalhes = el.querySelector<HTMLDetailsElement>('details.proj')!;
    detalhes.open = true;
    detalhes.dispatchEvent(new Event('toggle'));
    http.expectOne('/api/projetos').flush([{ id: 'a', nome: 'Meu projeto', versao: 1, atualizadoEm: 'x' }]);
    http.expectOne('/api/projetos/a/versoes').flush([{ id: 'v1', versao: 1, criadoEm: '2026-05-01T12:30:00Z' }]);
    // o catálogo de preços é lido junto: o texto exportado leva os nomes das lojas e os preços dele
    http.expectOne('/api/lojas').flush([{ id: 'l1', nome: 'Atacado', ordem: 1 }, { id: 'l2', nome: 'Loja 2', ordem: 2 }, { id: 'l3', nome: 'Loja 3', ordem: 3 }]);
    const consulta = http.expectOne('/api/precos/consulta');
    const chaves: string[] = consulta.request.body.chaves;
    consulta.flush(chaves.map((c, i) => ({ chave: c, valores: [i === 0 ? 12.5 : null, null, null] })));
    fx.detectChanges();
    expect(el.querySelectorAll('[data-testid=lista-de-projetos] button[aria-pressed]')).toHaveLength(1);
    expect(el.querySelector<HTMLTextAreaElement>('#json')!.value).toBe(store.json());
    const exportado = JSON.parse(store.json());
    expect(exportado.quotes.stores).toEqual(['Atacado', 'Loja 2', 'Loja 3']);
    expect(Object.keys(exportado.quotes.prices)).toEqual(chaves);
    expect(exportado.quotes.prices[chaves[0]]).toEqual([12.5, '', '']);
    expect(exportado.quotes.prices[chaves[1]]).toEqual(['', '', '']);
    expect(exportado.quotes.mode).toBe(store.projeto().quotes.mode);
    const escrever = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, 'clipboard', { value: { writeText: escrever }, configurable: true });
    el.querySelector<HTMLButtonElement>('#copy')!.click();
    expect(escrever).toHaveBeenCalledWith(store.json());
  });
});
