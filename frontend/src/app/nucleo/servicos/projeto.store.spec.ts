import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CHAVE_DO_PROJETO } from './armazenamento-local.service';
import { ProjetoStore } from './projeto.store';

const tecla = (key: string, extra: Record<string, boolean> = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, preventDefault: vi.fn(), ...extra });

describe('ProjetoStore', () => {
  let store: ProjetoStore;
  const criar = (): ProjetoStore => { TestBed.resetTestingModule(); TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }); return TestBed.inject(ProjetoStore); };

  beforeEach(() => { localStorage.clear(); store = criar(); });

  it('começa do projeto de exemplo, com a primeira peça selecionada', () => {
    expect(store.projeto().objs).toHaveLength(8);
    expect(store.selecionadaId()).toBe('o1');
    expect(store.exemploVisivel()).toBe(true);
    expect(store.podeDesfazer()).toBe(false);
    expect(store.resultado().objs).toHaveLength(8);
  });

  it('aviso curto sobre o 3D: peça adicionada, peça empilhada e recusa; some sozinho e o último vence', () => {
    vi.useFakeTimers();
    try {
      store.adicionar('caixa');
      expect(store.aviso3d()?.texto).toMatch(/^Peça adicionada: /);
      const nome = (store.projeto().objs.find(o => o.id === 'o1') as { name: string }).name;
      store.aplicarEvento({ tipo: 'alterar', pecaId: 'o9', patch: { x: 10 }, sobre: 'o1' });
      expect(store.aviso3d()?.texto).toBe(`Em cima de ${nome}`);
      vi.advanceTimersByTime(2000);
      store.avisar('outro');
      vi.advanceTimersByTime(2500);
      expect(store.aviso3d()?.texto).toBe('outro');
      vi.advanceTimersByTime(1600);
      expect(store.aviso3d()).toBeNull();
      store.aplicarEvento({ tipo: 'alterar', pecaId: 'o9', patch: { x: 20 }, sobre: '' });
      expect(store.aviso3d()).toBeNull();
      store.aplicar({ projeto: store.projeto(), aviso: 'Não cabe aqui' });
      expect(store.aviso3d()?.texto).toBe('Não cabe aqui');
      expect(store.mensagem()).toBe('Não cabe aqui');
      store.aplicarEvento({ tipo: 'alterar', pecaId: 'o5', patch: { ry: 140 } });
      expect(store.aviso3d()?.texto).toBe('Curva do cano a 140 cm do chão');
      store.aplicarEvento({ tipo: 'alterar', pecaId: 'o9', patch: { x: 30 }, sobre: 'xx' });
      expect(store.aviso3d()?.texto).toBe('Em cima de Peça');
    } finally { vi.useRealTimers(); }
  });

  it('cada ação vira um passo; desfazer e refazer andam pelos instantâneos', () => {
    store.adicionar('caixa');
    expect(store.projeto().objs).toHaveLength(9);
    expect(store.selecionadaId()).toBe('o9');
    expect(store.podeDesfazer()).toBe(true);
    store.desfazer();
    expect(store.projeto().objs).toHaveLength(8);
    expect(store.podeRefazer()).toBe(true);
    store.refazer();
    expect(store.projeto().objs).toHaveLength(9);
    expect(store.podeRefazer()).toBe(false);
    store.desfazer(); store.desfazer();
    expect(store.projeto().objs).toHaveLength(8);
  });

  it('nova ação depois de desfazer descarta o refazer; limite de 150 passos', () => {
    store.adicionar('caixa'); store.desfazer();
    store.adicionar('bancada');
    expect(store.podeRefazer()).toBe(false);
    for (let i = 0; i < 160; i++) store.acaoDoEditor('o1', i % 2 ? '-x' : '+x');
    let n = 0;
    while (store.podeDesfazer()) { store.desfazer(); n++; }
    expect(n).toBe(150);
  });

  it('digitar seguido no mesmo campo é um passo só', () => {
    store.alterarCampo('o1', 'L', '1', 'number');
    store.alterarCampo('o1', 'L', '16', 'number');
    store.alterarCampo('o1', 'L', '160', 'number');
    expect(store.normalizado().objs[0]['L']).toBe(160);
    store.desfazer();
    expect(store.normalizado().objs[0]['L']).toBe(150);
    expect(store.podeDesfazer()).toBe(false);
  });

  it('o evento alterar da cena é um passo e aplica o patch (apoio vazio desapoia)', () => {
    store.aplicarEvento({ tipo: 'alterar', pecaId: 'o3', patch: { x: 100, z: 50, apoio: '' } });
    const o3: any = store.projeto().objs.find(o => o.id === 'o3');
    expect(o3).toMatchObject({ x: 100, z: 50, apoio: '' });
    store.desfazer();
    expect((store.projeto().objs.find(o => o.id === 'o3') as any).x).toBe(220);
  });

  it('selecionar não cria passo; menus e escolha vêm dos eventos', () => {
    store.aplicarEvento({ tipo: 'selecionar', pecaId: 'o3' });
    expect(store.selecionadaId()).toBe('o3');
    expect(store.podeDesfazer()).toBe(false);
    store.aplicarEvento({ tipo: 'menuPeca', pecaId: 'o2', clienteX: 10, clienteY: 20 });
    expect(store.menu()).toMatchObject({ tipo: 'peca', pecaId: 'o2', x: 10, y: 20 });
    expect(store.selecionadaId()).toBe('o2');
    store.aplicarEvento({ tipo: 'menuSuperficie', superficie: { kind: 'piso', p: [100, 0, 100] }, clienteX: 1, clienteY: 2 });
    expect(store.menu()?.tipo).toBe('superficie');
    store.fecharMenu();
    expect(store.menu()).toBeNull();
  });

  it('menu da peça: navega no submenu e executa a ação', () => {
    store.aplicarEvento({ tipo: 'menuPeca', pecaId: 'o1', clienteX: 0, clienteY: 0 });
    store.executarNoMenu('sub:st');
    expect(store.menu()).toMatchObject({ vista: 'st' });
    store.executarNoMenu('back');
    expect(store.menu()).toMatchObject({ vista: undefined });
    store.executarNoMenu('st:4');
    expect(store.menu()).toBeNull();
    expect(+(store.projeto().objs[0] as any).st).toBe(4);
    expect(store.podeDesfazer()).toBe(true);
  });

  it('menu da superfície cria a peça no ponto; isopor existente pede confirmação no menu', () => {
    store.aplicarEvento({ tipo: 'menuSuperficie', superficie: { kind: 'parede', wall: 'fundo', p: [150, 100, 0] }, clienteX: 0, clienteY: 0 });
    store.executarNoMenu('new:isofull');
    expect(store.menu()).toBeNull();
    const n = store.projeto().objs.length;
    store.aplicarEvento({ tipo: 'menuSuperficie', superficie: { kind: 'parede', wall: 'fundo', p: [150, 100, 0] }, clienteX: 0, clienteY: 0 });
    store.executarNoMenu('new:isofull');
    expect(store.menu()).toMatchObject({ vista: 'conf' });
    expect(store.projeto().objs).toHaveLength(n);
    store.executarNoMenu('close');
    expect(store.menu()).toBeNull();
  });

  it('modo de escolha: liga o cano, recusa a mesma ponta e cancela com Esc', () => {
    store.acaoDoEditor('o1', 'pipe');
    expect(store.escolha()).toMatchObject({ campo: 'para', texto: 'Toque na peça onde o cano chega' });
    expect(store.modoEscolha()?.elegiveis).toContain('o1');
    const cano = store.selecionadaId()!;
    store.aplicarEvento({ tipo: 'escolhida', pecaId: 'o1' });
    expect(store.escolha()?.texto).toBe('Escolha uma peça diferente da outra ponta');
    store.aplicarEvento({ tipo: 'escolhida', pecaId: 'o3' });
    expect(store.escolha()).toBeNull();
    expect((store.projeto().objs.find(o => o.id === cano) as any).para).toBe('o3');
    store.acaoDoEditor('o1', 'pick-de');
    expect(store.aoTeclar(tecla('Escape'))).toBe(true);
    expect(store.escolha()).toBeNull();
    store.aplicarEvento({ tipo: 'escolhida', pecaId: 'o3' });
  });

  it('aviso de operação impossível vai para a mensagem sem criar passo', () => {
    store.importar('{"cfg":{},"objs":[]}');
    store.adicionar('timer');
    expect(store.mensagem()).toBe('Adicione antes um cano ligando duas peças.');
    expect(store.projeto().objs).toHaveLength(0);
  });

  it('atalhos: Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z, Delete e Esc do menu; ignora campos de texto', () => {
    store.adicionar('caixa');
    expect(store.aoTeclar(tecla('z', { ctrlKey: true }))).toBe(true);
    expect(store.projeto().objs).toHaveLength(8);
    expect(store.aoTeclar(tecla('y', { ctrlKey: true }))).toBe(true);
    expect(store.projeto().objs).toHaveLength(9);
    store.aoTeclar(tecla('z', { ctrlKey: true }));
    expect(store.aoTeclar(tecla('Z', { ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(store.projeto().objs).toHaveLength(9);
    expect(store.aoTeclar(tecla('z', { ctrlKey: true }), true)).toBe(false);
    expect(store.aoTeclar(tecla('Delete'), true)).toBe(false);
    expect(store.aoTeclar(tecla('Delete'))).toBe(true);
    expect(store.projeto().objs).toHaveLength(8);
    expect(store.aoTeclar(tecla('a'))).toBe(false);
    store.aplicarEvento({ tipo: 'menuPeca', pecaId: 'o1', clienteX: 0, clienteY: 0 });
    expect(store.aoTeclar(tecla('Escape'))).toBe(true);
    expect(store.menu()).toBeNull();
    // sem menu nem escolha, o Esc tira a seleção (num campo de texto, não)
    expect(store.aoTeclar(tecla('Escape'), true)).toBe(false);
    expect(store.aoTeclar(tecla('Escape'))).toBe(true);
    expect(store.selecionadaId()).toBeNull();
    expect(store.aoTeclar(tecla('Escape'))).toBe(false);
  });

  it('atalhos sem Ctrl: setas (5, Shift 1, Alt 25), Page Up, R, F, ? e Ctrl+D; setas seguidas são um passo só', () => {
    const x0 = (store.projeto().objs[2] as any).x, z0 = (store.projeto().objs[2] as any).z;
    store.selecionar('o3');
    expect(store.aoTeclar(tecla('ArrowRight'))).toBe(true);
    expect(store.aoTeclar(tecla('ArrowRight', { shiftKey: true }))).toBe(true);
    expect(store.aoTeclar({ ...tecla('ArrowDown'), altKey: true })).toBe(true);
    const t = store.projeto().objs[2] as any;
    expect([t.x, t.z]).toEqual([x0 + 6, z0 + 25]);
    store.desfazer();
    expect((store.projeto().objs[2] as any).x).toBe(x0);
    expect(store.aoTeclar(tecla('PageUp'))).toBe(true);
    expect((store.projeto().objs[2] as any).y).toBe(5);
    expect(store.aoTeclar(tecla('r'))).toBe(true);
    expect((store.projeto().objs[2] as any).rot).toBe(90);
    expect(store.aoTeclar(tecla('f'))).toBe(true);
    expect(store.foco()?.id).toBe('o3');
    expect(store.aoTeclar(tecla('d', { ctrlKey: true }))).toBe(true);
    expect(store.projeto().objs).toHaveLength(9);
    // cano não anda pelas setas nem gira; texto digitado não vira atalho
    store.selecionar('o5');
    expect(store.aoTeclar(tecla('ArrowLeft'))).toBe(false);
    expect(store.aoTeclar(tecla('r'))).toBe(false);
    expect(store.aoTeclar(tecla('ArrowLeft'), true)).toBe(false);
    expect(store.aoTeclar(tecla('?'))).toBe(true);
    expect(store.ajudaDeAtalhos()).toBe(true);
    expect(store.aoTeclar(tecla('Escape'))).toBe(true);
    expect(store.ajudaDeAtalhos()).toBe(false);
    store.selecionar(null);
    expect(store.aoTeclar(tecla('f'))).toBe(false);
  });

  it('excluir avisa o que saiu, oferece Desfazer e seleciona a vizinha na lista', () => {
    store.selecionar('o3');
    store.excluirSelecionada();
    // o tambor leva junto a bomba de dentro dele; os canos ficam sem a ponta
    expect(store.aviso3d()).toMatchObject({ desfazer: true });
    expect(store.aviso3d()!.texto).toMatch(/^Peça excluída: .+ \(e 1 peça ligada\)$/);
    expect(store.selecionadaId()).toBe('o4');
    store.desfazerPeloAviso();
    expect(store.projeto().objs.some(o => o.id === 'o3')).toBe(true);
    expect(store.aviso3d()).toBeNull();
    store.selecionar('o8');
    store.acaoDoEditor('o8', 'del');
    expect(store.selecionadaId()).toBe('o7');
    expect(store.aviso3d()!.texto).toMatch(/^Peça excluída: [^(]+$/);
    store.acaoDoEditor('xx', 'del');
  });

  it('selecionar pela lista, por um aviso ou peça nova pede a câmera na peça', () => {
    store.selecionarEFocar('o3');
    expect(store.selecionadaId()).toBe('o3');
    expect(store.foco()).toEqual({ id: 'o3', n: 1 });
    store.adicionar('caixa');
    expect(store.foco()).toEqual({ id: 'o9', n: 2 });
  });

  it('persiste no localStorage e reabre o que foi salvo', () => {
    store.adicionar('caixa');
    const salvo = JSON.parse(localStorage.getItem(CHAVE_DO_PROJETO)!);
    expect(salvo.objs).toHaveLength(9);
    const outra = criar();
    expect(outra.projeto().objs).toHaveLength(9);
    expect(outra.selecionadaId()).toBe('o9');
  });

  it('texto salvo ilegível cai no exemplo', () => {
    localStorage.setItem(CHAVE_DO_PROJETO, '{lixo');
    expect(criar().projeto().objs).toHaveLength(8);
  });

  it('exporta e importa o JSON do protótipo; texto inválido não altera nada', () => {
    const json = store.json();
    expect(Object.keys(JSON.parse(json))).toEqual(['cfg', 'objs', 'seq', 'quotes']);
    expect(store.importar('não é json')).toBe(false);
    expect(store.mensagemDoProjeto()).toBe('Esse texto não parece um projeto deste simulador.');
    expect(store.importar('{"objs":[]}')).toBe(false);
    const antigo = { cfg: { rw: 400 }, seq: 2, objs: [{ id: 'o1', type: 'bancada', name: 'B', prat: true, x: 0, z: 0, L: 100, W: 50, H: 90 }] };
    const enquadrar = store.enquadrar();
    expect(store.importar(JSON.stringify(antigo))).toBe(true);
    expect(store.mensagemDoProjeto()).toBe('Projeto carregado.');
    expect(store.enquadrar()).toBe(enquadrar + 1);
    expect(store.projeto().objs[0]).toMatchObject({ nprat: 1, st: 1 });
    expect(store.projeto().cfg.rw).toBe(400);
    expect(store.projeto().quotes.stores).toHaveLength(3);
    store.desfazer();
    expect(store.projeto().objs).toHaveLength(8);
  });

  it('restaurar o exemplo e copiar', async () => {
    store.excluirSelecionada();
    store.restaurarExemplo();
    expect(store.projeto().objs).toHaveLength(8);
    expect(store.mensagemDoProjeto()).toBe('Exemplo restaurado.');
    const escrever = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, 'clipboard', { value: { writeText: escrever }, configurable: true });
    expect(await store.copiar()).toBe(true);
    expect(escrever).toHaveBeenCalledWith(store.json());
    escrever.mockRejectedValue(new Error('x'));
    expect(await store.copiar()).toBe(false);
    expect(store.mensagemDoProjeto()).toBe('Selecionei o texto, copie com o teclado.');
  });

  it('isopor nas 3 paredes confirma antes de apagar o que já existe', () => {
    store.isoporEmTudo();
    expect(store.confirmacao()).toBeNull();
    const n = store.projeto().objs.length;
    store.isoporEmTudo();
    expect(store.confirmacao()?.texto).toContain('Já existem');
    store.cancelarConfirmacao();
    expect(store.projeto().objs).toHaveLength(n);
    store.isoporEmTudo();
    store.confirmar();
    expect(store.confirmacao()).toBeNull();
    expect(store.projeto().objs).toHaveLength(n);
  });

  it('kit, cômodo, status, tamanho, opções e cotação', () => {
    store.kit();
    expect(store.projeto().objs).toHaveLength(17);
    const e = store.enquadrar();
    store.alterarConfig('rw', '500');
    expect(store.projeto().cfg.rw).toBe(500);
    expect(store.enquadrar()).toBe(e + 1);
    store.alterarConfig('th', '250');
    expect(store.enquadrar()).toBe(e + 1);
    store.alterarStatus('o1', '3');
    expect(+(store.projeto().objs[0] as any).st).toBe(3);
    store.alterarTamanho('o3', '0');
    expect((store.projeto().objs.find(o => o.id === 'o3') as any).vol).toBe(20);
    store.alternarOpcao('guias');
    expect(store.opcoes().guias).toBe(false);
    store.pedirEnquadrar();
    store.escolherModoDaCotacao('st1');
    expect(store.projeto().quotes.mode).toBe('st1');
  });

  it('excluir a última peça selecionada passa a seleção para a primeira', () => {
    store.excluirSelecionada();
    expect(store.selecionadaId()).toBe('o2');
    expect(store.projeto().objs).toHaveLength(7);
  });
});
