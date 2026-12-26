import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CadernoDoProjeto } from '../../../nucleo/modelos/caderno';
import { horaDeBrasilia } from '../../../nucleo/modelos/lembrete';
import { Lembretes } from './lembretes';

const URL = '/api/projetos/a/lembretes';
const caderno: CadernoDoProjeto = { projetoId: 'a', nome: 'Horta', situacao: 2, proximoPasso: { texto: 'Medir a varanda', data: '2099-01-10' }, registros: [] };
const base = { id: 'l1', texto: 'Regar', doPasso: false, quando: '2027-01-10T11:00:00Z', estado: 1, tentativas: 0 };

describe('lembretes do caderno', () => {
  let http: HttpTestingController;
  const montar = (lembretes: object[] = [], c = caderno, emailConfigurado = true) => {
    const fx = TestBed.createComponent(Lembretes);
    fx.componentRef.setInput('caderno', c);
    fx.detectChanges();
    http.expectOne(URL).flush({ emailConfigurado, lembretes });
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement;
    return { fx, el, achar: <T extends HTMLElement>(id: string) => el.querySelector<T>(`[data-testid="${id}"]`)! };
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('mostra a hora de Brasília, o motivo da falha e o botão certo para cada estado', () => {
    const { el } = montar([
      base,
      { ...base, id: 'l2', estado: 3, erro: 'O servidor recusou.' },
      { ...base, id: 'l3', estado: 2, enviadoEm: '2027-01-10T14:00:00Z', erro: 'antigo' },
      { ...base, id: 'l4', estado: 1, tentativas: 1, erro: 'Caiu.', proximaTentativaEm: '2027-01-10T11:05:00Z' },
    ]);
    const itens = [...el.querySelectorAll('[data-testid=lembretes] > li')];
    expect(horaDeBrasilia(base.quando)).toContain('08:00');
    expect(itens[0].textContent).toContain('08:00');
    expect(itens.map(i => [!!i.querySelector('[data-testid=cancelar-lembrete]'), !!i.querySelector('[data-testid=tentar-lembrete]')]))
      .toEqual([[true, false], [false, true], [false, false], [true, false]]);
    expect(itens[1].textContent).toContain('O servidor recusou.');
    expect(itens[2].textContent).not.toContain('antigo');
    expect(itens[3].textContent).toContain('Nova tentativa em');
  });

  it('com próximo passo, sugere lembrar dele na data marcada', () => {
    const { fx, el, achar } = montar();
    achar<HTMLButtonElement>('novo-lembrete').click();
    fx.detectChanges();
    expect(el.querySelector('[name=texto]')).toBeNull();
    achar('form-lembrete').dispatchEvent(new Event('submit'));
    const post = http.expectOne(r => r.method === 'POST');
    expect(post.request.body).toEqual({ texto: undefined, doPasso: true, quando: '2099-01-10T08:00' });
    post.flush({ emailConfigurado: true, lembretes: [base] });
    fx.detectChanges();
    expect(achar('form-lembrete')).toBeNull();
  });

  it('com o próximo passo atrasado, deixa a data em branco', () => {
    const { fx, el, achar } = montar([], { ...caderno, proximoPasso: { texto: 'Medir', data: '2020-01-10' } });
    achar<HTMLButtonElement>('novo-lembrete').click();
    fx.detectChanges();
    expect(el.querySelector<HTMLInputElement>('[name=data]')!.value).toBe('');
  });

  it('sem próximo passo, pede o texto; sem e-mail cadastrado, avisa e leva até o cadastro', () => {
    const { fx, el, achar } = montar([], { ...caderno, proximoPasso: undefined }, false);
    achar<HTMLButtonElement>('novo-lembrete').click();
    fx.detectChanges();
    expect(el.querySelector('[name=texto]')).not.toBeNull();
    expect(achar('sem-email').querySelector('a')!.getAttribute('href')).toBe('/configuracoes');
  });

  it('lê a lista de novo quando o caderno muda', () => {
    const { fx, achar } = montar([base]);
    fx.componentRef.setInput('caderno', { ...caderno, proximoPasso: undefined });
    fx.detectChanges();
    http.expectOne(URL).flush({ emailConfigurado: true, lembretes: [{ ...base, estado: 4 }] });
    fx.detectChanges();
    expect(achar('lembretes').textContent).toContain('Cancelado');
  });
});
