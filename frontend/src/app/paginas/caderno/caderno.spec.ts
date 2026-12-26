import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CadernoDoProjeto, dataCurta, estaAtrasado, hojeIso } from '../../nucleo/modelos/caderno';
import { ProjetoStore } from '../../nucleo/servicos/projeto.store';
import { Caderno } from './caderno';

const URL = '/api/projetos/a/caderno';
const base: CadernoDoProjeto = {
  projetoId: 'a', nome: 'Horta', situacao: 2, proximoPasso: { texto: 'Medir a varanda', data: '2020-01-10' },
  registros: [
    { id: 'r5', tipo: 1, texto: '<img src=x onerror=alert(1)>', origem: 2, origemNome: 'Notebook', criadoEm: '2026-12-26T12:00:00Z' },
    { id: 'r4', tipo: 4, situacaoAnterior: 3, situacaoNova: 2, origem: 1, criadoEm: '2026-12-25T12:00:00Z' },
    { id: 'r3', tipo: 4, situacaoAnterior: 1, situacaoNova: 3, origem: 1, criadoEm: '2026-12-24T12:00:00Z' },
    { id: 'r2', tipo: 3, url: 'https://exemplo.com/a', origem: 1, criadoEm: '2026-12-23T12:00:00Z', desfeitoEm: '2026-12-23T13:00:00Z' },
  ],
};

describe('aba Caderno', () => {
  let http: HttpTestingController;

  const montar = async (responder: (r: ReturnType<HttpTestingController['expectOne']>) => void = r => r.flush(base)) => {
    const fx = TestBed.createComponent(Caderno);
    http.expectOne(r => r.method === 'GET' && r.url === '/api/projetos').flush([]);
    http.expectOne(r => r.method === 'POST' && r.url === '/api/projetos')
      .flush({ id: 'a', nome: 'Horta', versao: 1, dados: { cfg: {}, objs: [], seq: 1 }, criadoEm: 'x', atualizadoEm: 'x' });
    fx.detectChanges();
    responder(http.expectOne(URL));
    fx.detectChanges();
    return { fx, el: fx.nativeElement as HTMLElement };
  };
  const achar = <T extends HTMLElement>(el: HTMLElement, id: string) => el.querySelector<T>(`[data-testid="${id}"]`)!;

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });
  // Os lembretes têm teste próprio: aqui o pedido deles só é descartado.
  afterEach(() => { http.match(r => r.url.endsWith('/lembretes')); http.verify(); });

  it('mostra situação, próximo passo atrasado e registros como texto, sem interpretar HTML', async () => {
    const { el } = await montar();
    expect(achar(el, 'situacao-2').getAttribute('aria-pressed')).toBe('true');
    expect(achar(el, 'proximo-passo').textContent).toContain('10/01/2020 · atrasado');
    const itens = [...el.querySelectorAll('[data-testid=registros] > li')];
    expect(itens[0].querySelector('img')).toBeNull();
    expect(itens[0].textContent).toContain('<img src=x');
    expect(itens[0].textContent).toContain('pelo Claude');
    expect(itens[1].textContent).toContain('De Parado para Ativo');
    expect(itens[3].classList).toContain('desfeito');
  });

  it('só oferece desfazer na mudança mais nova e no que ainda vale', async () => {
    const { el } = await montar();
    const tem = [...el.querySelectorAll('[data-testid=registros] > li')].map(i => !!i.querySelector('[data-testid=desfazer-registro]'));
    expect(tem).toEqual([true, true, false, false]);
    el.querySelectorAll<HTMLButtonElement>('[data-testid=desfazer-registro]')[1].click();
    http.expectOne(`${URL}/registros/r4/desfazer`).flush({ ...base, situacao: 3 });
  });

  it('guarda uma decisão com motivo e limpa o formulário só depois de gravar', async () => {
    const { fx, el } = await montar();
    achar(el, 'novo-2').click();
    fx.detectChanges();
    const form = achar<HTMLFormElement>(el, 'form-registro');
    const texto = form.querySelector<HTMLTextAreaElement>('[name=texto]')!;
    texto.value = ' Usar pallets ';
    form.querySelector<HTMLTextAreaElement>('[name=motivo]')!.value = 'Sai de graça';
    form.dispatchEvent(new Event('submit'));
    http.expectOne(`${URL}/registros`).flush({ codigo: 'validacao', mensagem: 'Não deu.' }, { status: 400, statusText: 'x' });
    fx.detectChanges();
    expect(achar(el, 'erro-caderno').textContent).toContain('Não deu.');
    expect(texto.value).toBe(' Usar pallets ');
    form.dispatchEvent(new Event('submit'));
    const post = http.expectOne(`${URL}/registros`);
    expect(post.request.body).toEqual({ tipo: 2, texto: 'Usar pallets', motivo: 'Sai de graça', url: undefined });
    post.flush(base);
    expect(texto.value).toBe('');
  });

  it('muda a situação e o próximo passo', async () => {
    const { fx, el } = await montar();
    achar(el, 'situacao-4').click();
    const put = http.expectOne(`${URL}/situacao`);
    expect(put.request.body).toEqual({ situacao: 4 });
    put.flush({ ...base, situacao: 4 });
    fx.detectChanges();
    expect(achar(el, 'proximo-passo').textContent).not.toContain('atrasado');
    achar(el, 'editar-passo').click();
    fx.detectChanges();
    const form = achar<HTMLFormElement>(el, 'form-passo');
    form.querySelector<HTMLInputElement>('[name=texto]')!.value = '';
    form.dispatchEvent(new Event('submit'));
    const passo = http.expectOne(`${URL}/proximo-passo`);
    expect(passo.request.body).toEqual({ texto: '', data: null });
    passo.flush({ ...base, proximoPasso: undefined });
    fx.detectChanges();
    expect(achar(el, 'proximo-passo').textContent).toContain('Nenhum próximo passo');
  });

  it('sem servidor, mostra a última cópia só para leitura', async () => {
    const { fx, el } = await montar();
    achar(el, 'atualizar-caderno').click();
    http.expectOne(URL).error(new ProgressEvent('error'));
    fx.detectChanges();
    expect(achar(el, 'caderno-da-copia')).not.toBeNull();
    expect(achar<HTMLButtonElement>(el, 'acrescentar').disabled).toBe(true);
    expect(achar(el, 'proximo-passo').textContent).toContain('Medir a varanda');
  });

  it('trocar de projeto descarta a resposta atrasada do anterior', async () => {
    const { fx, el } = await montar();
    achar(el, 'atualizar-caderno').click();
    const velha = http.expectOne(URL);
    TestBed.inject(ProjetoStore).projetoDoServidorId.set('b');
    fx.detectChanges();
    http.expectOne('/api/projetos/b/caderno').flush({ ...base, projetoId: 'b', proximoPasso: undefined, registros: [] });
    velha.flush(base);
    fx.detectChanges();
    expect(achar(el, 'sem-registros')).not.toBeNull();
  });

  it('datas: formato curto, dia local e atraso', () => {
    expect(dataCurta('2027-01-10')).toBe('10/01/2027');
    expect(hojeIso(new Date(2027, 0, 9, 23, 30))).toBe('2027-01-09');
    expect(estaAtrasado({ texto: 'x', data: '2027-01-09' }, 2, '2027-01-09')).toBe(false);
    expect(estaAtrasado({ texto: 'x', data: '2027-01-08' }, 2, '2027-01-09')).toBe(true);
    expect(estaAtrasado({ texto: 'x', data: '2027-01-08' }, 4, '2027-01-09')).toBe(false);
  });
});
