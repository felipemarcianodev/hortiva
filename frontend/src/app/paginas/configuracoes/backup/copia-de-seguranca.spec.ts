import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { tamanho } from '../../../nucleo/modelos/backup';
import { CopiaDeSeguranca } from './copia-de-seguranca';

const URL = '/api/configuracoes/backup';
const vazio = { configurado: false, ligado: false, horario: '20:00', temChave: false, temSenha: false, atrasado: false, emAndamento: false, execucoes: [] };
const salvo = { ...vazio, configurado: true, ligado: true, endereco: 'https://s3.us-west-004.backblazeb2.com', bucket: 'hortiva-copias', chaveId: '004abc', temChave: true, temSenha: true };

describe('Configurações > Backup', () => {
  let http: HttpTestingController;
  const montar = (b: object = salvo) => {
    const fx = TestBed.createComponent(CopiaDeSeguranca);
    http.expectOne(URL).flush(b);
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement;
    return { fx, el, campo: (n: string) => el.querySelector<HTMLInputElement>(`[name=${n}]`)!, achar: <T extends HTMLElement>(id: string) => el.querySelector<T>(`[data-testid="${id}"]`)! };
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { vi.useRealTimers(); http.verify(); });

  it('gera uma senha forte, mostra e pede a confirmação de que foi guardada', () => {
    const { fx, campo, achar } = montar(vazio);
    expect(achar('fazer-backup')).toBeNull();
    achar('gerar-senha').click();
    fx.detectChanges();
    campo('senhaGuardada').checked = true;
    achar('gerar-senha').click();
    expect(campo('senhaGuardada').checked).toBe(false);
    const senha = campo('senha').value;
    expect(senha).toMatch(/^[0-9a-f]{48}$/);
    expect(campo('senha').type).toBe('text');
    expect(campo('senhaGuardada').required).toBe(true);
    campo('senhaGuardada').checked = true;
    campo('bucket').value = 'hortiva-copias';
    achar('form-backup').dispatchEvent(new Event('submit'));
    const put = http.expectOne(r => r.method === 'PUT');
    expect(put.request.body).toMatchObject({ senha, senhaGuardada: true, bucket: 'hortiva-copias', horario: '20:00' });
    put.flush(salvo);
    fx.detectChanges();
    expect(campo('senha').value).toBe('');
    expect(campo('senha').type).toBe('password');
    expect(achar('gerar-senha')).toBeNull();
  });

  it('com mudança na tela, o teste e a cópia esperam o salvamento', () => {
    const { fx, campo, achar } = montar();
    campo('bucket').dispatchEvent(new Event('input', { bubbles: true }));
    fx.detectChanges();
    expect(achar<HTMLButtonElement>('testar-backup').disabled).toBe(true);
    expect(achar<HTMLButtonElement>('fazer-backup').disabled).toBe(true);
  });

  it('acompanha a cópia até terminar e mostra o tamanho', () => {
    vi.useFakeTimers();
    const { fx, achar } = montar();
    achar('fazer-backup').click();
    const execucao = { id: '1', origem: 2, estado: 2, criadaEm: '2027-01-10T23:00:00Z' };
    http.expectOne(`${URL}/executar`).flush({ ...salvo, emAndamento: true, execucoes: [execucao] });
    fx.detectChanges();
    expect(achar<HTMLButtonElement>('fazer-backup').disabled).toBe(true);
    vi.advanceTimersByTime(3000);
    http.expectOne(URL).flush({ ...salvo, ultimaCopiaEm: '2027-01-10T23:01:00Z', execucoes: [{ ...execucao, estado: 3, bytesTotais: 2 * 1048576, bytesNovos: 10240 }] });
    fx.detectChanges();
    expect(achar('historico-backup').textContent).toContain('2 MB no total e 10 KB novos');
    vi.advanceTimersByTime(10000);
  });

  it('mostra o motivo da falha, o atraso e a recusa do teste', () => {
    const { fx, achar } = montar({ ...salvo, atrasado: true, execucoes: [{ id: '1', origem: 1, estado: 4, criadaEm: '2027-01-10T23:00:00Z', motivo: 'O Backblaze não respondeu.' }] });
    expect(achar('backup-atrasado')).not.toBeNull();
    expect(achar('historico-backup').textContent).toContain('Falhou (agendado): O Backblaze não respondeu.');
    achar('testar-backup').click();
    http.expectOne(`${URL}/teste`).flush({ codigo: 'operacao-recusada', mensagem: 'A chave pode apagar.' }, { status: 409, statusText: 'x' });
    fx.detectChanges();
    expect(achar('erro-backup').textContent).toContain('A chave pode apagar.');
  });

  it('escreve o tamanho com vírgula', () => {
    expect(tamanho(1.5 * 1048576)).toBe('1,5 MB');
    expect(tamanho(undefined)).toBe('');
  });
});
