import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FIELDS } from '../../../../dominio';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';
import { BarraEscolhaComponent } from './barra-escolha';
import { DialogoConfirmacaoComponent } from '../../../compartilhado/componentes/dialogo-confirmacao/dialogo-confirmacao';
import { EditorPecaComponent } from './editor-peca';
import { MenuContextoComponent } from './menu-contexto';
import { PainelComponent } from './painel';

const projetoSemPecas = '{"cfg":{},"objs":[]}';

describe('painel', () => {
  let store: ProjetoStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(ProjetoStore);
  });

  const montar = async <T>(tipo: new () => T) => {
    const fx = TestBed.createComponent(tipo);
    await fx.whenStable();
    fx.detectChanges();
    return { fx, el: fx.nativeElement as HTMLElement };
  };

  describe('editor da peça', () => {
    it('sem peça mostra a orientação', async () => {
      store.importar(projetoSemPecas);
      const { el } = await montar(EditorPecaComponent);
      expect(el.textContent).toContain('Adicione uma peça ou toque numa delas no 3D para editar.');
    });

    it('desenha um controle para cada campo de FIELDS da peça (canteiro)', async () => {
      store.selecionar('o1');
      const { el } = await montar(EditorPecaComponent);
      const chaves = [...el.querySelectorAll('[data-k]')].map(e => e.getAttribute('data-k'));
      const esperadas = FIELDS['caixa'].map(f => f[0]).filter(k => !['nrod', 'hq', 'hl', 'hb', 'vao', 'esa', 'esb', 'meio', 'mea', 'meb', 'furo', 'trava'].includes(k));
      expect(chaves).toEqual(['st', 'name', ...esperadas]);
      expect(el.querySelector('h3')?.textContent).toContain('Canteiro');
      expect(el.querySelector<HTMLInputElement>('[data-k=L]')?.value).toBe('150');
      expect(el.querySelector<HTMLInputElement>('[data-k=fundo]')?.checked).toBe(true);
      expect(el.querySelector<HTMLSelectElement>('[data-k=rot]')?.value).toBe('0');
    });

    it('canteiro com andares mostra a carga de cada andar e recebe aquário e vaso', async () => {
      store.alterarCampo('o1', 'nband', '2', 'number');
      store.selecionar('o1');
      const { el } = await montar(EditorPecaComponent);
      expect(el.textContent).toMatch(/Carga dos andares \(estimativa, com a carga espalhada\): andar 1 com \d+ de \d+ kg; andar 2 com \d+ de \d+ kg\./);
      expect(el.textContent).toContain('Recebe: vaso, aquário, tambor, caixa d\'água, luz ou arco para trepadeira.');
      expect(el.querySelector('[data-k=vao]')).not.toBeNull();
      expect(el.querySelector('[data-k=mea]')).toBeNull();
    });

    it('escolher a bomba mostra a lista de vazões e a dica do recipiente', async () => {
      store.selecionar('o7');
      const { el } = await montar(EditorPecaComponent);
      const sel = el.querySelector<HTMLSelectElement>('[data-k=vz]')!;
      expect(sel.options).toHaveLength(8);
      expect(sel.value).toBe('3000');
      expect(el.textContent).toContain('então a vazão mínima é');
    });

    it('editar um campo grava no projeto; o status e os botões também agem', async () => {
      store.selecionar('o1');
      const { fx, el } = await montar(EditorPecaComponent);
      const campo = el.querySelector<HTMLInputElement>('[data-k=L]')!;
      campo.value = '200';
      campo.dispatchEvent(new Event('input'));
      expect((store.projeto().objs[0] as any).L).toBe(200);
      const st = el.querySelector<HTMLSelectElement>('[data-k=st]')!;
      st.value = '5';
      st.dispatchEvent(new Event('change'));
      expect(+(store.projeto().objs[0] as any).st).toBe(5);
      const tampa = el.querySelector<HTMLInputElement>('[data-k=tampa]')!;
      tampa.checked = true;
      tampa.dispatchEvent(new Event('change'));
      expect((store.projeto().objs[0] as any).tampa).toBe(true);
      const nome = el.querySelector<HTMLInputElement>('[data-k=name]')!;
      nome.value = 'Horta';
      nome.dispatchEvent(new Event('input'));
      expect(store.projeto().objs[0].name).toBe('Horta');
      fx.detectChanges();
      el.querySelector<HTMLButtonElement>('[data-passo="25"]')!.click();
      fx.detectChanges();
      expect(el.querySelector('[data-passo="25"]')!.getAttribute('aria-checked')).toBe('true');
      el.querySelector<HTMLButtonElement>('[data-m="+x"]')!.click();
      el.querySelector<HTMLButtonElement>('[data-passo="5"]')!.click();
      fx.detectChanges();
      expect((store.projeto().objs[0] as any).x).toBe(45);
    });

    it('cano mostra "Sai de", "Chega por cima de" e o campo de altura automático', async () => {
      store.selecionar('o5');
      const { el } = await montar(EditorPecaComponent);
      expect(el.querySelector<HTMLSelectElement>('[data-k=de]')?.value).toBe('o4');
      expect(el.querySelector<HTMLSelectElement>('[data-k=para]')?.value).toBe('o3');
      expect(el.querySelector<HTMLInputElement>('[data-k=ry]')?.placeholder).toContain('automático');
      expect(el.querySelector('[data-m=pick-de]')).not.toBeNull();
      expect(el.textContent).toContain('azul é a saída, amarela é a curva e verde é a chegada');
    });

    it('tamanho pronto do tambor troca as medidas', async () => {
      store.selecionar('o3');
      const { el } = await montar(EditorPecaComponent);
      const sel = el.querySelector<HTMLSelectElement>('[data-pre]')!;
      sel.value = '0';
      sel.dispatchEvent(new Event('change'));
      expect((store.projeto().objs.find(o => o.id === 'o3') as any)).toMatchObject({ vol: 20, D: 28 });
    });

    it('excluir pelo botão tira a peça; Duplicar e Excluir ficam na linha do rodapé', async () => {
      store.selecionar('o8');
      const { el } = await montar(EditorPecaComponent);
      expect([...el.querySelectorAll('.act.rodape button')].map(b => b.getAttribute('data-m'))).toEqual(['dup', 'del']);
      expect(el.querySelector('.act.rodape [data-m=del]')!.classList.contains('del')).toBe(true);
      expect(el.querySelector('.act.rodape [data-m=del]')!.getAttribute('title')).toBe('Excluir (Delete)');
      expect(el.querySelector('.act:not(.rodape) [data-m=dup]')).toBeNull();
      el.querySelector<HTMLButtonElement>('[data-m=del]')!.click();
      expect(store.projeto().objs.some(o => o.id === 'o8')).toBe(false);
    });
  });

  describe('painel lateral', () => {
    it('lista as peças e seleciona ao clicar; troca de aba', async () => {
      const { fx, el } = await montar(PainelComponent);
      const botoes = el.querySelectorAll<HTMLButtonElement>('[data-testid=lista-de-pecas] button');
      expect(botoes).toHaveLength(8);
      expect(botoes[4].textContent).toContain('Jardim vertical → Tambor');
      botoes[2].click();
      expect(store.selecionadaId()).toBe('o3');
      el.querySelector<HTMLButtonElement>('[data-st=comodo]')!.click();
      fx.detectChanges();
      expect(el.querySelector('[data-c=rw]')).not.toBeNull();
      expect(el.textContent).toContain('Medidas internas do cômodo');
      el.querySelector<HTMLButtonElement>('[data-st=mat]')!.click();
      fx.detectChanges();
      expect(el.querySelector('[data-c=th]')).not.toBeNull();
      expect(el.querySelector('[data-testid=kpis]')).not.toBeNull();
      expect(el.querySelector('[data-testid=planos]')?.textContent).toContain('Tábua 1');
      expect(el.querySelector('[data-testid=compras] tbody tr')).not.toBeNull();
      expect(el.querySelector('[data-testid=chamada]')?.textContent).toMatch(/tábuas? e \d+ caibros? montam o seu espaço/);
    });

    it('aba Material: canteiro com andares mostra o plano de corte e a linha de compra da madeira das estacas', async () => {
      store.alterarCampo('o1', 'nband', '2', 'number');
      store.aba.set('mat');
      const { el } = await montar(PainelComponent);
      expect(el.querySelector('[data-testid=planos]')?.textContent).toContain('Madeira 7 × 7 cm, barras de 300 cm');
      expect(el.querySelector('[data-testid=kpis]')?.textContent).toMatch(/barras? de outras seções/);
      expect(el.querySelector('[data-testid=chamada]')?.textContent).toMatch(/\d+ tábuas?, \d+ caibros? e \d+ barras? de outras seções montam o seu espaço/);
      expect(el.querySelector('[data-testid=compras]')?.textContent).toContain('Madeira 7 × 7 cm');
      expect(el.textContent).toContain('madeira de 7 × 7 cm');
    });

    it('a lista de avisos mostra o botão que seleciona a peça e volta para a aba Peças', async () => {
      store.alterarCampo('o7', 'vz', '300', 'texto');
      store.aba.set('mat');
      store.selecionar('o1');
      const { fx, el } = await montar(PainelComponent);
      const botoes = el.querySelectorAll<HTMLButtonElement>('[data-testid=avisos] button[data-wsel]');
      expect(botoes.length).toBeGreaterThan(0);
      const alvo = botoes[0].getAttribute('data-id')!;
      botoes[0].click();
      fx.detectChanges();
      expect(store.selecionadaId()).toBe(alvo);
      expect(store.aba()).toBe('pecas');
    });

    it('desfazer e refazer seguem o estado; adicionar, kit e isopor usam os botões', async () => {
      const { fx, el } = await montar(PainelComponent);
      const desfazer = el.querySelector<HTMLButtonElement>('#undo')!;
      expect(desfazer.disabled).toBe(true);
      expect(desfazer.getAttribute('aria-keyshortcuts')).toBe('Control+Z');
      // fixo acima das abas: continua lá na aba Cômodo
      el.querySelector<HTMLButtonElement>('[data-st=comodo]')!.click();
      fx.detectChanges();
      expect(el.querySelector('#undo')).toBe(desfazer);
      el.querySelector<HTMLButtonElement>('[data-st=pecas]')!.click();
      fx.detectChanges();
      el.querySelector<HTMLButtonElement>('[data-t=caixa]')!.click();
      fx.detectChanges();
      expect(store.projeto().objs).toHaveLength(9);
      expect(desfazer.disabled).toBe(false);
      desfazer.click();
      fx.detectChanges();
      expect(store.projeto().objs).toHaveLength(8);
      el.querySelector<HTMLButtonElement>('#redo')!.click();
      expect(store.projeto().objs).toHaveLength(9);
      el.querySelector<HTMLButtonElement>('#kit')!.click();
      expect(store.projeto().objs).toHaveLength(18);
      el.querySelector<HTMLButtonElement>('#isoAll')!.click();
      expect(store.projeto().objs.length).toBeGreaterThan(18);
    });

    it('guardar e carregar o projeto em texto, e voltar ao exemplo', async () => {
      const { fx, el } = await montar(PainelComponent);
      const area = el.querySelector<HTMLTextAreaElement>('#json')!;
      expect(JSON.parse(area.value).objs).toHaveLength(8);
      area.value = '{"cfg":{},"objs":[]}';
      area.dispatchEvent(new Event('input'));
      el.querySelector<HTMLButtonElement>('#loadj')!.click();
      fx.detectChanges();
      expect(store.projeto().objs).toHaveLength(0);
      expect(el.querySelector('#jmsg')?.textContent).toBe('Projeto carregado.');
      el.querySelector<HTMLButtonElement>('#reset')!.click();
      fx.detectChanges();
      expect(store.projeto().objs).toHaveLength(8);
      area.value = 'x';
      area.dispatchEvent(new Event('input'));
      el.querySelector<HTMLButtonElement>('#loadj')!.click();
      fx.detectChanges();
      expect(el.querySelector('#jmsg')?.textContent).toContain('não parece um projeto');
      Object.defineProperty(globalThis.navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
      el.querySelector<HTMLButtonElement>('#copy')!.click();
    });

    it('com o foco na caixa, uma mudança do projeto não reescreve o texto; ao sair sem editar, volta a seguir', async () => {
      const { fx, el } = await montar(PainelComponent);
      const area = el.querySelector<HTMLTextAreaElement>('#json')!;
      area.dispatchEvent(new Event('focus'));
      const antes = area.value;
      store.importar(projetoSemPecas);
      fx.detectChanges();
      expect(area.value).toBe(antes);
      area.dispatchEvent(new Event('blur'));
      fx.detectChanges();
      expect(JSON.parse(area.value).objs).toHaveLength(0);
    });
  });

  describe('menu de contexto', () => {
    it('desenha as opções do domínio e executa a escolhida; Esc e clique fora fecham', async () => {
      const { fx, el } = await montar(MenuContextoComponent);
      expect(el.querySelector('.cmenu')).toBeNull();
      store.aplicarEvento({ tipo: 'menuPeca', pecaId: 'o1', clienteX: 50, clienteY: 60 });
      await fx.whenStable();
      fx.detectChanges();
      const itens = [...el.querySelectorAll<HTMLButtonElement>('.cmenu button')];
      expect(itens.map(b => b.textContent?.trim())).toContain('Duplicar');
      expect(el.querySelector('.cmenu h4')?.textContent).toBe('Canteiro');
      const agora = performance.now();
      vi.spyOn(performance, 'now').mockReturnValue(agora + 1000);
      itens.find(b => b.dataset['c'] === 'sub:st')!.click();
      fx.detectChanges();
      expect(el.querySelector('.cmenu h4')?.textContent).toBe('Status de Canteiro');
      store.fecharMenu();
      store.aplicarEvento({ tipo: 'menuPeca', pecaId: 'o1', clienteX: 50, clienteY: 60 });
      fx.detectChanges();
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      fx.detectChanges();
      expect(store.menu()).toBeNull();
      expect(el.querySelector('.cmenu')).toBeNull();
    });

    it('menu da superfície mostra o título da parede', async () => {
      const { fx, el } = await montar(MenuContextoComponent);
      store.aplicarEvento({ tipo: 'menuSuperficie', superficie: { kind: 'parede', wall: 'esq', p: [0, 100, 50] }, clienteX: 5, clienteY: 5 });
      fx.detectChanges();
      expect(el.querySelector('.cmenu h4')?.textContent).toBe('Parede da esquerda: colocar aqui');
    });
  });

  describe('barra de escolha e diálogo', () => {
    it('a barra mostra o texto e cancela', async () => {
      const { fx, el } = await montar(BarraEscolhaComponent);
      expect(el.querySelector('.pickbar')).toBeNull();
      store.iniciarEscolha('o5', 'de');
      fx.detectChanges();
      expect(el.querySelector('.pickbar span')?.textContent?.trim()).toBe('Toque na peça de onde o cano sai (Esc cancela)');
      const lista = await montar(PainelComponent);
      expect(lista.el.querySelectorAll('#objs button.eleg').length).toBe(store.modoEscolha()!.elegiveis.length);
      el.querySelector<HTMLButtonElement>('.pickbar button')!.click();
      fx.detectChanges();
      expect(el.querySelector('.pickbar')).toBeNull();
    });

    it('o diálogo confirma ou cancela sem usar window.confirm', async () => {
      const confirmar = vi.spyOn(window, 'confirm');
      const { fx, el } = await montar(DialogoConfirmacaoComponent);
      const acao = vi.fn();
      store.pedirConfirmacao({ titulo: 'T', texto: 'Texto', rotuloConfirmar: 'Sim', aoConfirmar: acao });
      fx.detectChanges();
      expect(el.querySelector('#dlg-texto')?.textContent).toBe('Texto');
      el.querySelector<HTMLButtonElement>('[data-testid=cancelar]')!.click();
      fx.detectChanges();
      expect(acao).not.toHaveBeenCalled();
      store.pedirConfirmacao({ titulo: 'T', texto: 'Texto', rotuloConfirmar: 'Sim', aoConfirmar: acao });
      fx.detectChanges();
      el.querySelector<HTMLButtonElement>('[data-testid=confirmar]')!.click();
      expect(acao).toHaveBeenCalled();
      expect(confirmar).not.toHaveBeenCalled();
    });
  });
});
