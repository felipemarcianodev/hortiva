import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';
import { AcessoDeAgentes } from './acesso-de-agentes';

const token = { id: 't1', nome: 'Notebook', prefixo: 'hor_mcp_abcd', escopo: 2, criadoEm: '2026-12-26T12:00:00Z', expiraEm: '2027-03-26T12:00:00Z', vale: true };

describe('Configurações > Acesso de agentes', () => {
  let http: HttpTestingController;
  const montar = () => {
    const fx = TestBed.createComponent(AcessoDeAgentes);
    http.expectOne('/api/agentes/endereco').flush({ endereco: 'http://localhost:5140/api/mcp' });
    http.expectOne('/api/agentes/tokens').flush([token, { ...token, id: 't2', nome: 'Antigo', vale: false, revogadoEm: '2026-12-20T12:00:00Z' }]);
    http.expectOne('/api/agentes/chamadas').flush([{ id: 1, tokenNome: 'Notebook', ferramenta: 'mudar_situacao', sucesso: false, mensagem: 'Projeto não encontrado.', duracaoMs: 3, criadoEm: '2026-12-26T12:00:00Z' }]);
    fx.detectChanges();
    return { fx, el: fx.nativeElement as HTMLElement };
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lista tokens e chamadas; o revogado não tem botão', () => {
    const { el } = montar();
    const itens = [...el.querySelectorAll('[data-testid=tokens] > li')];
    expect(itens[0].textContent).toContain('Lê e registra');
    expect(itens[1].textContent).toContain('Revogado');
    expect(el.querySelectorAll('[data-testid=revogar-token]').length).toBe(1);
    expect(el.querySelector('[data-testid=chamadas]')!.textContent).toContain('Projeto não encontrado.');
  });

  it('cria só de leitura por padrão, mostra o comando uma vez e esconde depois', () => {
    const { fx, el } = montar();
    const form = el.querySelector<HTMLFormElement>('[data-testid=form-token]')!;
    form.querySelector<HTMLInputElement>('[name=nome]')!.value = 'Novo';
    form.dispatchEvent(new Event('submit'));
    const post = http.expectOne(r => r.method === 'POST' && r.url === '/api/agentes/tokens');
    expect(post.request.body).toEqual({ nome: 'Novo', escopo: 1, validadeEmDias: 90 });
    post.flush({ token: { ...token, id: 't3', nome: 'Novo' }, texto: 'hor_mcp_segredo' });
    fx.detectChanges();
    expect(el.querySelector('[data-testid=comando-mcp]')!.textContent)
      .toBe('claude mcp add --scope user --transport http hortiva http://localhost:5140/api/mcp --header "Authorization: Bearer hor_mcp_segredo"');
    [...el.querySelectorAll<HTMLButtonElement>('[data-testid=token-criado] button')].at(-1)!.click();
    fx.detectChanges();
    expect(el.textContent).not.toContain('hor_mcp_segredo');
  });

  it('revoga só depois de confirmar', () => {
    const { fx, el } = montar();
    el.querySelector<HTMLButtonElement>('[data-testid=revogar-token]')!.click();
    http.expectNone('/api/agentes/tokens/t1/revogar');
    TestBed.inject(ProjetoStore).confirmar();
    http.expectOne('/api/agentes/tokens/t1/revogar').flush({ ...token, vale: false, revogadoEm: '2026-12-26T13:00:00Z' });
    fx.detectChanges();
    expect(el.querySelector('[data-testid=revogar-token]')).toBeNull();
  });
});
