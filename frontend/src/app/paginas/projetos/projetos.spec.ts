import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ProjetoStore, nomeDoClone } from '../../nucleo/servicos/projeto.store';
import { Projetos } from './projetos';

const lista = [
  { id: 'a', nome: 'Horta da varanda', versao: 3, atualizadoEm: '2026-12-18T10:30:00Z' },
  { id: 'b', nome: 'Aquaponia do quintal', versao: 1, atualizadoEm: '2026-12-17T08:00:00Z' },
];

describe('tela de projetos', () => {
  let store: ProjetoStore;
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;

  const montar = async () => {
    const fx = TestBed.createComponent(Projetos);
    // abertura: cria o projeto local no servidor e busca a lista
    http.expectOne(r => r.method === 'POST' && r.url === '/api/projetos').flush({ id: 'a', nome: 'Horta da varanda', versao: 3, dados: { cfg: {}, objs: [], seq: 1 }, criadoEm: 'x', atualizadoEm: 'x' });
    http.match(r => r.method === 'GET' && r.url === '/api/projetos').forEach(r => r.flush(lista));
    await fx.whenStable();
    fx.detectChanges();
    return { fx, el: fx.nativeElement as HTMLElement };
  };
  const itens = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[data-testid=lista-de-projetos] > li[data-id]')];

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    store = TestBed.inject(ProjetoStore);
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });
  afterEach(() => http.verify());

  it('lista os projetos com data e versão, marca o aberto e procura pelo nome', async () => {
    const { fx, el } = await montar();
    expect(itens(el).map(i => i.dataset['id'])).toEqual(['a', 'b']);
    expect(itens(el)[0].classList).toContain('aberto');
    expect(itens(el)[0].textContent).toContain('versão 3');
    expect(itens(el)[0].textContent).toContain('aberto agora');
    const busca = el.querySelector<HTMLInputElement>('[data-testid=busca-projetos]')!;
    busca.value = 'AQUA';
    busca.dispatchEvent(new Event('input'));
    fx.detectChanges();
    expect(itens(el).map(i => i.dataset['id'])).toEqual(['b']);
    busca.value = 'zzz';
    busca.dispatchEvent(new Event('input'));
    fx.detectChanges();
    expect(el.querySelector('[data-testid=lista-vazia]')!.textContent).toContain('Nenhum projeto com esse nome');
  });

  it('abrir o projeto aberto vai direto para a montagem; outro carrega antes', async () => {
    const { el } = await montar();
    itens(el)[0].querySelector<HTMLButtonElement>('[data-testid=abrir-projeto]')!.click();
    expect(navegar).toHaveBeenCalledWith('/montagem');
    navegar.mockClear();
    itens(el)[1].querySelector<HTMLButtonElement>('[data-testid=abrir-projeto]')!.click();
    expect(navegar).not.toHaveBeenCalled();
    http.expectOne('/api/projetos/b').flush({ id: 'b', nome: 'Aquaponia do quintal', versao: 1, dados: { cfg: {}, objs: [], seq: 1 }, criadoEm: 'x', atualizadoEm: 'x' });
    expect(store.nomeDoProjeto()).toBe('Aquaponia do quintal');
    expect(navegar).toHaveBeenCalledWith('/montagem');
  });

  it('novo projeto: pede o nome, cria no servidor e abre a montagem; Esc cancela', async () => {
    const { fx, el } = await montar();
    el.querySelector<HTMLButtonElement>('[data-testid=novo-projeto]')!.click();
    fx.detectChanges();
    const form = el.querySelector<HTMLFormElement>('[data-testid=form-novo-projeto]')!;
    const nome = form.querySelector<HTMLInputElement>('input[name=nome]')!;
    nome.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fx.detectChanges();
    expect(el.querySelector('[data-testid=form-novo-projeto]')).toBeNull();
    el.querySelector<HTMLButtonElement>('[data-testid=novo-projeto]')!.click();
    fx.detectChanges();
    const form2 = el.querySelector<HTMLFormElement>('[data-testid=form-novo-projeto]')!;
    form2.querySelector<HTMLInputElement>('input[name=nome]')!.value = '  Estufa nova ';
    form2.dispatchEvent(new Event('submit'));
    const post = http.expectOne(r => r.method === 'POST' && r.url === '/api/projetos');
    expect(post.request.body.nome).toBe('Estufa nova');
    post.flush({ id: 'c', nome: 'Estufa nova', versao: 1, dados: { cfg: {}, objs: [], seq: 1 }, criadoEm: 'x', atualizadoEm: 'x' });
    expect(navegar).toHaveBeenCalledWith('/montagem');
    expect(store.projetoDoServidorId()).toBe('c');
  });

  it('nova ideia: cria só com o nome e abre no caderno; a lista mostra situação e próximo passo e filtra', async () => {
    const { fx, el } = await montar();
    store.projetosDoServidor.set([
      { ...lista[0], situacao: 1, proximoPasso: { texto: 'Medir a parede', data: '2020-01-10' } },
      { ...lista[1], situacao: 3 },
    ]);
    fx.detectChanges();
    expect(itens(el)[0].textContent).toContain('Ideia');
    expect(itens(el)[0].textContent).toContain('Medir a parede');
    expect(itens(el)[0].textContent).toContain('10/01/2020 · atrasado');
    itens(el)[0].querySelector<HTMLButtonElement>('[data-testid=abrir-projeto]')!.click();
    expect(navegar).toHaveBeenLastCalledWith('/caderno');
    el.querySelector<HTMLButtonElement>('[data-testid=filtro-3]')!.click();
    fx.detectChanges();
    expect(itens(el).map(i => i.dataset['id'])).toEqual(['b']);

    el.querySelector<HTMLButtonElement>('[data-testid=nova-ideia]')!.click();
    fx.detectChanges();
    const form = el.querySelector<HTMLFormElement>('[data-testid=form-novo-projeto]')!;
    form.querySelector<HTMLInputElement>('input[name=nome]')!.value = ' Minhocário ';
    form.dispatchEvent(new Event('submit'));
    const post = http.expectOne('/api/projetos/ideias');
    expect(post.request.body).toEqual({ nome: 'Minhocário' });
    post.flush({ id: 'i', nome: 'Minhocário', versao: 1, dados: { cfg: {}, objs: [], seq: 1, quotes: {} }, criadoEm: 'x', atualizadoEm: 'x' });
    expect(store.projetoDoServidorId()).toBe('i');
    expect(navegar).toHaveBeenLastCalledWith('/caderno');
  });

  it('renomear outro projeto lê do servidor e grava com o nome novo; o aberto só troca o nome', async () => {
    const { fx, el } = await montar();
    itens(el)[1].querySelector<HTMLButtonElement>('[data-testid=renomear-projeto]')!.click();
    fx.detectChanges();
    const form = el.querySelector<HTMLFormElement>('[data-testid=form-renomear]')!;
    expect(form.querySelector<HTMLInputElement>('input')!.value).toBe('Aquaponia do quintal');
    form.querySelector<HTMLInputElement>('input')!.value = 'Aquaponia grande';
    form.dispatchEvent(new Event('submit'));
    const dados = { cfg: {}, objs: [{ id: 'o1' }], seq: 2 };
    http.expectOne(r => r.method === 'GET' && r.url === '/api/projetos/b').flush({ id: 'b', nome: 'Aquaponia do quintal', versao: 1, dados, criadoEm: 'x', atualizadoEm: 'x' });
    const put = http.expectOne(r => r.method === 'PUT' && r.url === '/api/projetos/b');
    expect(put.request.body).toEqual({ nome: 'Aquaponia grande', dados, versao: 1 });
    put.flush({ id: 'b', nome: 'Aquaponia grande', versao: 2, dados, criadoEm: 'x', atualizadoEm: '2026-12-19T00:00:00Z' });
    fx.detectChanges();
    expect(itens(el)[1].textContent).toContain('Aquaponia grande');
    expect(itens(el)[1].textContent).toContain('versão 2');
    // o aberto: muda o nome do projeto aberto e o salvamento normal leva ao servidor
    const marcar = vi.spyOn(store, 'renomear');
    store.renomearProjeto('a', ' Varanda ');
    expect(marcar).toHaveBeenCalledWith('Varanda');
    expect(store.projetosDoServidor()[0].nome).toBe('Varanda');
    store.renomearProjeto('a', '   ');
    expect(marcar).toHaveBeenCalledTimes(1);
    vi.useFakeTimers();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    http.match(() => true).forEach(r => r.flush({ id: 'a', nome: 'Varanda', versao: 4, dados: { cfg: {}, objs: [], seq: 1 }, criadoEm: 'x', atualizadoEm: 'x' }));
  });

  it('clonar outro projeto lê do servidor, cria a cópia no topo da lista e não troca o projeto aberto', async () => {
    const { fx, el } = await montar();
    const botao = (i: number) => itens(el)[i].querySelector<HTMLButtonElement>('[data-testid=clonar-projeto]')!;
    botao(1).click();
    fx.detectChanges();
    expect(botao(1).textContent).toContain('Clonando');
    expect(botao(0).disabled).toBe(true);
    store.clonarProjeto('a'); // já há um clone em andamento: não dispara outro
    const dados = { cfg: { rw: 400 }, objs: [{ id: 'o1', st: 3 }], seq: 2, quotes: { ids: ['o1'] } };
    http.expectOne(r => r.method === 'GET' && r.url === '/api/projetos/b').flush({ id: 'b', nome: 'Aquaponia do quintal', versao: 7, dados, criadoEm: 'x', atualizadoEm: 'x' });
    const post = http.expectOne(r => r.method === 'POST' && r.url === '/api/projetos');
    expect(post.request.body).toEqual({ nome: 'Aquaponia do quintal (cópia)', dados });
    post.flush({ id: 'c', nome: 'Aquaponia do quintal (cópia)', versao: 1, dados, criadoEm: 'x', atualizadoEm: '2026-12-24T00:00:00Z' });
    fx.detectChanges();
    expect(itens(el).map(i => i.dataset['id'])).toEqual(['c', 'a', 'b']);
    expect(store.projetoDoServidorId()).toBe('a');
    expect(navegar).not.toHaveBeenCalled();
    expect(el.querySelector('[data-testid=mensagem-projetos]')!.textContent).toContain('clonado como "Aquaponia do quintal (cópia)"');
    expect(botao(0).disabled).toBe(false);
  });

  it('clonar o projeto aberto copia o que está na tela; se falhar, avisa e libera o botão', async () => {
    const { fx, el } = await montar();
    store.adicionar('vaso');
    store.clonarProjeto('a');
    const post = http.expectOne(r => r.method === 'POST' && r.url === '/api/projetos');
    expect(post.request.body.nome).toBe('Horta da varanda (cópia)');
    expect(post.request.body.dados.objs.at(-1).type).toBe('vaso');
    post.flush(null, { status: 0, statusText: 'erro' });
    fx.detectChanges();
    expect(el.querySelector('[data-testid=mensagem-projetos]')!.textContent).toContain('Não deu para clonar o projeto');
    expect(store.clonando()).toBeNull();
    expect(itens(el)).toHaveLength(2);
    store['cancelarTemporizadores']();
  });

  it('nome do clone: numera sem repetir, não acumula "(cópia)" e respeita o limite', () => {
    expect(nomeDoClone('Horta', ['Horta'])).toBe('Horta (cópia)');
    expect(nomeDoClone('Horta', ['Horta', 'horta (CÓPIA)', 'Horta (cópia 2)'])).toBe('Horta (cópia 3)');
    expect(nomeDoClone('Horta (cópia)', ['Horta (cópia)'])).toBe('Horta (cópia 2)');
    expect(nomeDoClone('x'.repeat(200), [])).toHaveLength(200);
  });

  it('menu de ações: fecha ao escolher, ao tocar fora e com Esc, que devolve o foco ao botão', async () => {
    const { fx, el } = await montar();
    document.body.append(fx.nativeElement);
    const menu = itens(el)[1].querySelector<HTMLDetailsElement>('.menu-acoes')!;
    menu.open = true;
    menu.querySelector<HTMLButtonElement>('[data-testid=renomear-projeto]')!.click();
    expect(menu.open).toBe(false);
    menu.open = true;
    menu.querySelector('div')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(menu.open).toBe(true);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(menu.open).toBe(false);
    menu.open = true;
    menu.querySelector('button')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(menu.querySelector('summary'));
  });

  it('excluir pede confirmação no diálogo do app', async () => {
    const { el } = await montar();
    const excluir = vi.spyOn(store, 'excluirProjeto').mockImplementation(() => undefined);
    itens(el)[1].querySelector<HTMLButtonElement>('[data-testid=excluir-projeto]')!.click();
    expect(excluir).toHaveBeenCalledWith('b');
  });

  it('sem servidor: mostra o erro, tenta de novo e deixa seguir com o projeto do aparelho', async () => {
    const fx = TestBed.createComponent(Projetos);
    http.expectOne(r => r.method === 'POST' && r.url === '/api/projetos').flush(null, { status: 0, statusText: 'erro' });
    http.expectOne(r => r.method === 'GET' && r.url === '/api/projetos').flush(null, { status: 0, statusText: 'erro' });
    await fx.whenStable();
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid=erro-projetos]')).not.toBeNull();
    const botoes = el.querySelectorAll<HTMLButtonElement>('[data-testid=erro-projetos] button');
    botoes[1].click();
    expect(navegar).toHaveBeenCalledWith('/montagem');
    botoes[0].click();
    http.expectOne(r => r.method === 'GET' && r.url === '/api/projetos').flush(lista);
    fx.detectChanges();
    expect(el.querySelector('[data-testid=erro-projetos]')).toBeNull();
    store['cancelarTemporizadores']();
  });
});
