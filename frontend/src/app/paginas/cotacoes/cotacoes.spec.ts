import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CatalogoStore, ESPERA_PARA_GRAVAR_MS } from '../../nucleo/servicos/catalogo.store';
import { ProjetoStore } from '../../nucleo/servicos/projeto.store';
import { Cotacoes } from './cotacoes';

const LOJAS = [{ id: 'l1', nome: 'Loja 1', ordem: 1 }, { id: 'l2', nome: 'Loja 2', ordem: 2 }, { id: 'l3', nome: 'Loja 3', ordem: 3 }];

describe('aba Cotações e status', () => {
  let http: HttpTestingController;
  let fx: ComponentFixture<Cotacoes>;
  let el: HTMLElement;
  let store: ProjetoStore;
  let consulta: TestRequest;

  const atualizar = async () => { fx.detectChanges(); await fx.whenStable(); fx.detectChanges(); };

  /** Abre a aba e responde a leitura das lojas e dos preços (a chave dada ganha os preços dados). */
  const abrir = async (precos: Record<string, Array<number | null>> = {}) => {
    fx = TestBed.createComponent(Cotacoes);
    el = fx.nativeElement as HTMLElement;
    fx.detectChanges();
    await fx.whenStable();
    http.expectOne('/api/lojas').flush(LOJAS);
    consulta = http.expectOne('/api/precos/consulta');
    consulta.flush((consulta.request.body.chaves as string[]).map(c => ({ chave: c, valores: precos[c] ?? [null, null, null] })));
    await atualizar();
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ProjetoStore);
    // sem a sincronização do projeto no servidor: esta aba só fala do catálogo
    vi.spyOn(store, 'iniciarSincronizacao').mockImplementation(() => undefined);
  });
  afterEach(() => { vi.useRealTimers(); });

  it('lê lojas e preços do servidor e desenha título, chips, tabela, rodapé, KPIs e status', async () => {
    await abrir();
    const chaves: string[] = consulta.request.body.chaves;
    expect(chaves.length).toBeGreaterThan(3);
    expect(el.querySelector('#qhead')?.textContent).toBe('Cotações: todas as peças');
    expect(el.querySelectorAll('#qchips button')).toHaveLength(store.projeto().objs.filter(o => o.type !== 'cano').length);
    expect(el.querySelectorAll('#qtb tr')).toHaveLength(chaves.length);
    expect(el.querySelectorAll('#qk .kpi')).toHaveLength(5);
    expect(el.querySelector('#qk .kpi.main')?.textContent).toContain('comprando cada item onde é mais barato');
    expect(el.querySelector('#qk .kpi:last-child')?.textContent).toContain('nenhuma loja tem todos os preços');
    expect(el.querySelectorAll('#sts > div')).toHaveLength(8);
    expect(el.querySelectorAll('#stb tr')).toHaveLength(store.projeto().objs.length);
    expect(el.querySelectorAll('#stb select')[0].querySelectorAll('option')).toHaveLength(8);
    expect(el.querySelector('#qtf')?.textContent).toContain('0 de');
    expect([...el.querySelectorAll('.tabs a')].map(a => a.getAttribute('aria-current'))).toEqual([null, null, null, null, null]);
  });

  it('mostra o preço do catálogo, destaca o menor e calcula melhor total, totais e loja mais barata', async () => {
    fx = TestBed.createComponent(Cotacoes);
    el = fx.nativeElement as HTMLElement;
    fx.detectChanges();
    await fx.whenStable();
    http.expectOne('/api/lojas').flush(LOJAS);
    const req = http.expectOne('/api/precos/consulta');
    // loja 2 cota tudo mais barato que a loja 1; a loja 3 não tem nada
    req.flush((req.request.body.chaves as string[]).map(c => ({ chave: c, valores: [10, 6, null] })));
    await atualizar();
    const linha = el.querySelector('#qtb tr')!;
    const entradas = linha.querySelectorAll<HTMLInputElement>('input');
    expect(entradas[0].value).toBe('10');
    expect(entradas[1].value).toBe('6');
    expect(entradas[2].value).toBe('');
    expect([...entradas].map(i => i.classList.contains('win'))).toEqual([false, true, false]);
    expect(linha.querySelector('.best')?.textContent).toMatch(/^R\$ /);
    expect(el.querySelector('#qk .kpi:last-child b')?.textContent).toBe('Loja 2');
    expect(el.querySelector('#qk .kpi:last-child span')?.textContent).toBe('loja mais barata para comprar tudo junto');
  });

  it('digitar um preço grava no servidor só depois de 800 ms parado, com a chave, o item e a loja', async () => {
    await abrir();
    const campo = el.querySelectorAll<HTMLInputElement>('#qtb tr')[0].querySelectorAll('input')[1];
    const chave = campo.dataset['q']!;
    campo.value = '3'; campo.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_GRAVAR_MS - 100);
    campo.value = '35'; campo.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_GRAVAR_MS - 100);
    http.expectNone('/api/precos');
    await vi.advanceTimersByTimeAsync(150);
    const req = http.expectOne('/api/precos');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({ chave, lojaId: 'l2', valor: 35 });
    expect(typeof req.request.body.nome).toBe('string');
    expect(typeof req.request.body.unidade).toBe('string');
    req.flush({ chave, valores: [null, 35, null] });
    await atualizar();
    expect(el.querySelector('[data-testid=aviso-catalogo]')).toBeNull();
    expect(campo.value).toBe('35');
    expect(campo.classList.contains('win')).toBe(true);
  });

  it('apagar o campo grava valor nulo', async () => {
    await abrir({});
    const campo = el.querySelector<HTMLInputElement>('#qtb input')!;
    campo.value = '4'; campo.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_GRAVAR_MS + 10);
    http.expectOne('/api/precos').flush({ chave: campo.dataset['q'], valores: [4, null, null] });
    campo.value = ''; campo.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_GRAVAR_MS + 10);
    expect(http.expectOne('/api/precos').request.body.valor).toBeNull();
  });

  it('recusa do servidor ao gravar: mostra o aviso de falha e mantém o valor digitado', async () => {
    await abrir();
    const campo = el.querySelector<HTMLInputElement>('#qtb input')!;
    campo.value = '3'; campo.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_GRAVAR_MS + 10);
    http.expectOne('/api/precos').flush({ codigo: 'validacao', mensagem: 'Valor inválido.' }, { status: 400, statusText: 'Bad Request' });
    await atualizar();
    expect(el.querySelector('[data-testid=aviso-catalogo]')?.textContent).toContain('Não foi possível gravar o preço');
    expect(campo.value).toBe('3');
  });

  it('sem conexão ao gravar: guarda no aparelho, mantém o valor digitado e tenta de novo pelo botão', async () => {
    await abrir();
    const campo = el.querySelector<HTMLInputElement>('#qtb input')!;
    campo.value = '12,5'.replace(',', '.'); campo.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_GRAVAR_MS + 10);
    http.expectOne('/api/precos').error(new ProgressEvent('error'));
    await atualizar();
    const aviso = el.querySelector('[data-testid=aviso-catalogo]');
    expect(aviso?.textContent).toContain('ficou guardado neste aparelho');
    expect(campo.value).toBe('12.5');
    expect(campo.classList.contains('win')).toBe(true); // o valor digitado continua valendo na tela
    (el.querySelector('[data-testid=tentar-de-novo]') as HTMLButtonElement).click();
    const req = http.expectOne('/api/precos');
    expect(req.request.body.valor).toBe(12.5);
    req.flush({ chave: campo.dataset['q'], valores: [12.5, null, null] });
    await atualizar();
    expect(el.querySelector('[data-testid=aviso-catalogo]')).toBeNull();
  });

  it('renomear uma loja grava depois de 800 ms e o nome vai para os cabeçalhos', async () => {
    await abrir();
    const campo = el.querySelector<HTMLInputElement>('#qs1')!;
    campo.value = 'Casa do Cultivo'; campo.dispatchEvent(new Event('input'));
    await atualizar();
    expect(el.querySelectorAll('#qtable thead th')[3].textContent).toContain('Casa do Cultivo');
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_GRAVAR_MS + 10);
    const req = http.expectOne('/api/lojas/l2');
    expect(req.request.body).toEqual({ nome: 'Casa do Cultivo' });
    req.flush({ id: 'l2', nome: 'Casa do Cultivo', ordem: 2 });
    expect(TestBed.inject(CatalogoStore).nomes()[1]).toBe('Casa do Cultivo');
  });

  it('nome da loja apagado volta ao padrão', async () => {
    await abrir();
    const campo = el.querySelector<HTMLInputElement>('#qs0')!;
    campo.value = ''; campo.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_GRAVAR_MS + 10);
    expect(http.expectOne('/api/lojas/l1').request.body).toEqual({ nome: 'Loja 1' });
  });

  it('os botões de modo, os chips e o select de status mudam o projeto pela store', async () => {
    await abrir();
    const botao = (m: string) => el.querySelector<HTMLButtonElement>(`.qq button[data-qm=${m}]`)!;
    expect(botao('all').getAttribute('aria-pressed')).toBe('true');
    botao('st1').click();
    await atualizar();
    expect(store.projeto().quotes.mode).toBe('st1');
    expect(el.querySelector('#qhead')?.textContent).toBe('Cotações: peças em cotação');
    botao('none').click();
    await atualizar();
    expect(store.projeto().quotes).toMatchObject({ mode: 'custom', ids: [] });
    expect(el.querySelector('#qhead')?.textContent).toBe('Cotações: 0 peças escolhidas');
    expect(el.querySelector('#qtb')?.textContent).toContain('Nenhum material para essa seleção.');
    expect(el.querySelector('#qtf')).toBeNull();
    el.querySelector<HTMLButtonElement>('#qchips button')!.click();
    await atualizar();
    expect(store.projeto().quotes.ids).toHaveLength(1);
    expect(el.querySelector('#qhead')?.textContent).toBe('Cotações: 1 peça escolhida');
    expect(el.querySelector('#qchips button')?.getAttribute('aria-pressed')).toBe('true');

    const select = el.querySelector<HTMLSelectElement>('#stb select')!;
    select.value = '3'; select.dispatchEvent(new Event('change'));
    await atualizar();
    expect(store.projeto().objs.find(o => o.id === select.dataset['st'])?.st).toBe(3);
    expect(store.podeDesfazer()).toBe(true);
    expect(el.querySelectorAll('#sts > div b')[2].textContent).toContain('1');
  });

  it('falha ao ler os preços avisa e deixa os campos vazios', async () => {
    fx = TestBed.createComponent(Cotacoes);
    el = fx.nativeElement as HTMLElement;
    fx.detectChanges();
    await fx.whenStable();
    http.expectOne('/api/lojas').error(new ProgressEvent('error'));
    http.expectOne('/api/precos/consulta').error(new ProgressEvent('error'));
    await atualizar();
    expect(el.querySelector('[data-testid=aviso-catalogo]')?.textContent).toContain('Não foi possível ler');
    expect(el.querySelector<HTMLInputElement>('#qtb input')?.value).toBe('');
    expect(el.querySelector('#qs0') && (el.querySelector('#qs0') as HTMLInputElement).value).toBe('Loja 1');
  });

  it('uma importação no servidor faz a aba ler os preços de novo', async () => {
    await abrir();
    TestBed.inject(CatalogoStore).invalidar();
    await atualizar();
    http.expectOne('/api/lojas').flush(LOJAS);
    const req = http.expectOne('/api/precos/consulta');
    req.flush((req.request.body.chaves as string[]).map(c => ({ chave: c, valores: [7, null, null] })));
    await atualizar();
    expect(el.querySelector<HTMLInputElement>('#qtb input')?.value).toBe('7');
  });
});
