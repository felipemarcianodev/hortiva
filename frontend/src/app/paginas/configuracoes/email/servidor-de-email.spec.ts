import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';
import { ServidorDeEmail } from './servidor-de-email';

const URL = '/api/configuracoes/email';
const salva = { configurado: true, servidor: 'smtp.exemplo.com.br', porta: 465, conexaoSegura: true, usuario: 'eu@exemplo.com.br', temSenha: true, remetente: 'eu@exemplo.com.br', destinatario: 'eu@exemplo.com.br' };

describe('Configurações > E-mail', () => {
  let http: HttpTestingController;
  const montar = (c: object = salva) => {
    const fx = TestBed.createComponent(ServidorDeEmail);
    http.expectOne(URL).flush(c);
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement;
    return { fx, el, campo: (n: string) => el.querySelector<HTMLInputElement>(`[name=${n}]`)!, achar: <T extends HTMLElement>(id: string) => el.querySelector<T>(`[data-testid="${id}"]`)! };
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('salva os campos, limpa a senha da tela e só então libera o teste', () => {
    const { fx, campo, achar } = montar();
    campo('senha').value = 'nova';
    campo('senha').dispatchEvent(new Event('input', { bubbles: true }));
    fx.detectChanges();
    expect(achar<HTMLButtonElement>('testar-email').disabled).toBe(true);
    achar('form-email').dispatchEvent(new Event('submit'));
    const put = http.expectOne(r => r.method === 'PUT');
    expect(put.request.body).toMatchObject({ servidor: 'smtp.exemplo.com.br', porta: 465, conexaoSegura: true, senha: 'nova', destinatario: 'eu@exemplo.com.br' });
    put.flush(salva);
    fx.detectChanges();
    expect(campo('senha').value).toBe('');
    achar<HTMLButtonElement>('testar-email').click();
    http.expectOne(`${URL}/teste`).flush({ codigo: 'operacao-recusada', mensagem: 'O servidor de e-mail recusou o usuário ou a senha.' }, { status: 409, statusText: 'x' });
    fx.detectChanges();
    expect(achar('erro-email').textContent).toContain('recusou o usuário');
  });

  it('sem cadastro, sugere a porta 465 e não oferece teste nem apagar', () => {
    const { campo, achar } = montar({ configurado: false, conexaoSegura: true, temSenha: false });
    expect(campo('porta').value).toBe('465');
    expect(achar('testar-email')).toBeNull();
    expect(achar('apagar-email')).toBeNull();
  });

  it('avisa quando a senha não pode mais ser lida e apaga só depois de confirmar', () => {
    const { fx, achar } = montar({ ...salva, temSenha: false });
    expect(achar('senha-perdida')).not.toBeNull();
    achar<HTMLButtonElement>('apagar-email').click();
    http.expectNone(r => r.method === 'DELETE');
    TestBed.inject(ProjetoStore).confirmar();
    http.expectOne(r => r.method === 'DELETE').flush({ configurado: false, conexaoSegura: true, temSenha: false });
    fx.detectChanges();
    expect(achar('apagar-email')).toBeNull();
  });
});
