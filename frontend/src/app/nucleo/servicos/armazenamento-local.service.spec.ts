import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { TestBed } from '@angular/core/testing';
import { ArmazenamentoLocal, CHAVE_DO_PROJETO, CHAVE_DO_SERVIDOR, type PrecoNaFila } from './armazenamento-local.service';

const ITEM = { chave: 'tabua', nome: 'Tábua', unidade: 'un' };
const preco = (texto: string, loja = 0): PrecoNaFila => ({ celula: `tabua\u0000${loja}`, item: ITEM, loja, texto });

// Os arquivos de teste dividem o mesmo processo: sem isto, o banco falso continuaria ligado no próximo.
afterAll(() => { globalThis.indexedDB = undefined as never; });

describe('ArmazenamentoLocal (IndexedDB)', () => {
  const novo = (): ArmazenamentoLocal => { TestBed.resetTestingModule(); return TestBed.inject(ArmazenamentoLocal); };

  beforeEach(() => { globalThis.indexedDB = new IDBFactory(); localStorage.clear(); });

  it('grava e lê a cópia do projeto, o vínculo e o catálogo depois de reabrir', async () => {
    const a = novo();
    await a.abrir();
    a.gravarProjeto({ objs: [{ id: 'o1' }], seq: 2 });
    a.gravarVinculo({ id: 'p1', versao: 3, nome: 'Horta', pendente: true });
    a.gravarCatalogo({ lojas: [{ id: 'l1', nome: 'A', ordem: 1 }], precos: { tabua: [10, null, null] } });
    await a.descarregar();

    const b = novo();
    expect(b.projeto()).toBeNull(); // antes de abrir, nada na memória
    await b.abrir();
    expect(b.projeto()).toEqual({ objs: [{ id: 'o1' }], seq: 2 });
    expect(b.vinculo()).toEqual({ id: 'p1', versao: 3, nome: 'Horta', pendente: true });
    expect(b.catalogo()?.precos['tabua']).toEqual([10, null, null]);
  });

  it('migra o localStorage na primeira abertura e apaga as chaves antigas', async () => {
    localStorage.setItem(CHAVE_DO_PROJETO, JSON.stringify({ objs: [], seq: 9 }));
    localStorage.setItem(CHAVE_DO_SERVIDOR, JSON.stringify({ id: 'p9', versao: 4, nome: 'Antigo', pendente: false }));
    const a = novo();
    await a.abrir();
    expect(a.projeto()).toEqual({ objs: [], seq: 9 });
    expect(a.vinculo()).toMatchObject({ id: 'p9', versao: 4 });
    expect(localStorage.getItem(CHAVE_DO_PROJETO)).toBeNull();
    expect(localStorage.getItem(CHAVE_DO_SERVIDOR)).toBeNull();

    const b = novo();
    await b.abrir();
    expect(b.projeto()).toEqual({ objs: [], seq: 9 });
    expect(b.vinculo()).toMatchObject({ id: 'p9', versao: 4 });
  });

  it('separa a cópia por usuário; quem entra primeiro leva a de antes do login', async () => {
    const antes = novo();
    await antes.abrir();
    antes.gravarProjeto({ objs: [], seq: 7 });
    antes.gravarVinculo({ id: 'p1', versao: 2, pendente: true });
    antes.enfileirarPreco(preco('10'));
    await antes.descarregar();

    const ana = novo();
    await ana.abrir('ana');
    expect(ana.projeto()).toEqual({ objs: [], seq: 7 });
    expect(ana.vinculo()).toMatchObject({ id: 'p1', pendente: true });
    expect(ana.fila()).toHaveLength(1);

    const bia = novo();
    await bia.abrir('bia');
    expect(bia.projeto()).toBeNull();
    expect(bia.fila()).toHaveLength(0);

    const anaDeNovo = novo();
    await anaDeNovo.abrir('ana');
    expect(anaDeNovo.projeto()).toEqual({ objs: [], seq: 7 });
  });

  it('sem IndexedDB, o localStorage também separa por usuário', async () => {
    vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => { throw new Error('indisponível'); });
    localStorage.setItem(CHAVE_DO_PROJETO, JSON.stringify({ objs: [], seq: 3 }));
    const ana = novo();
    await ana.abrir('ana');
    expect(ana.projeto()).toEqual({ objs: [], seq: 3 });
    ana.gravarProjeto({ objs: [], seq: 4 });

    const bia = novo();
    await bia.abrir('bia');
    expect(bia.projeto()).toBeNull();
    const anaDeNovo = novo();
    await anaDeNovo.abrir('ana');
    expect(anaDeNovo.projeto()).toEqual({ objs: [], seq: 4 });
  });

  it('o banco tem prioridade sobre chaves antigas que sobraram', async () => {
    const a = novo();
    await a.abrir();
    a.gravarProjeto({ objs: [], seq: 5 });
    await a.descarregar();
    localStorage.setItem(CHAVE_DO_PROJETO, JSON.stringify({ objs: [], seq: 1 }));
    const b = novo();
    await b.abrir();
    expect(b.projeto()).toEqual({ objs: [], seq: 5 });
    expect(localStorage.getItem(CHAVE_DO_PROJETO)).toBeNull();
  });

  it('vínculo nulo apaga o vínculo guardado', async () => {
    const a = novo();
    await a.abrir();
    a.gravarVinculo({ id: 'p1', versao: 1 });
    a.gravarVinculo(null);
    await a.descarregar();
    const b = novo();
    await b.abrir();
    expect(b.vinculo()).toBeNull();
  });

  it('fila de preços: o último valor da célula vence e a fila sobrevive à reabertura', async () => {
    const a = novo();
    await a.abrir();
    a.enfileirarPreco(preco('10'));
    a.enfileirarPreco(preco('12,5'));
    a.enfileirarPreco(preco('7', 1));
    await a.descarregar();
    expect(a.fila().map(p => p.texto).sort()).toEqual(['12,5', '7']);

    const b = novo();
    await b.abrir();
    expect(b.fila()).toHaveLength(2);
    expect(b.fila().find(p => p.loja === 0)?.texto).toBe('12,5');
  });

  it('remover da fila só vale se o texto ainda é o enviado', async () => {
    const a = novo();
    await a.abrir();
    a.enfileirarPreco(preco('10'));
    a.removerDaFila(preco('10').celula, '9'); // outro texto: continua
    expect(a.fila()).toHaveLength(1);
    a.removerDaFila(preco('10').celula, '10');
    expect(a.fila()).toHaveLength(0);
    await a.descarregar();
    const b = novo();
    await b.abrir();
    expect(b.fila()).toHaveLength(0);
  });

  it('banco que não abre cai no localStorage', async () => {
    localStorage.setItem(CHAVE_DO_PROJETO, JSON.stringify({ objs: [], seq: 7 }));
    vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => { throw new Error('bloqueado'); });
    const a = novo();
    await a.abrir();
    expect(a.projeto()).toEqual({ objs: [], seq: 7 });
    a.gravarProjeto({ objs: [], seq: 8 });
    expect(JSON.parse(localStorage.getItem(CHAVE_DO_PROJETO)!).seq).toBe(8);
    a.gravarVinculo({ id: 'x', versao: 1 });
    expect(JSON.parse(localStorage.getItem(CHAVE_DO_SERVIDOR)!).id).toBe('x');
    a.gravarVinculo(null);
    expect(localStorage.getItem(CHAVE_DO_SERVIDOR)).toBeNull();
    vi.restoreAllMocks();
  });
});
