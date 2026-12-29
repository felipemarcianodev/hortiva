import { provideRouter } from '@angular/router';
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
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    store = TestBed.inject(ProjetoStore);
  });

  const montar = async <T>(tipo: new () => T) => {
    const fx = TestBed.createComponent(tipo);
    await fx.whenStable();
    fx.detectChanges();
    return { fx, el: fx.nativeElement as HTMLElement };
  };

  describe('editor da peça', () => {
    it('mesa de quatro pés mostra a resistência, e a sugestão aplicada muda a mesa e pode ser desfeita', async () => {
      store.importar(JSON.stringify({ cfg: {}, objs: [{ id: 'm1', type: 'mesa', name: 'Mesa', modelo: 'pes', L: 150, W: 55, H: 87, et: 1.5, ntab: 2, quadro: '5', recl: 10, recw: 2.5, pisa: 70, x: 60, y: 0, z: 60 }] }));
      store.selecionar('m1');
      const { fx, el } = await montar(EditorPecaComponent), quadro = (): HTMLElement => el.querySelector('[data-testid=resistencia]')!;
      expect(quadro().textContent).toContain('Aguenta, com ressalva');
      const carga = quadro().querySelector('select')!;
      carga.value = 'bacia'; carga.dispatchEvent(new Event('change')); fx.detectChanges();
      expect(quadro().textContent).toContain('Não aguenta com segurança');
      quadro().querySelector<HTMLButtonElement>('.mudancas button')!.click(); fx.detectChanges();
      expect(quadro().textContent).toContain('Aguenta bem');
      expect(store.projeto().objs[0]['pmeio']).toBe(true);
      store.desfazer();
      expect(store.projeto().objs[0]['pmeio']).toBeUndefined();
    });

    it('sem peça mostra a orientação', async () => {
      store.importar(projetoSemPecas);
      const { el } = await montar(EditorPecaComponent);
      expect(el.textContent).toContain('Adicione uma peça ou toque numa delas no 3D para editar.');
    });

    it('aquário, caixa d\'água e tambor mostram os litros, que mudam com as medidas digitadas', async () => {
      store.importar(JSON.stringify({ cfg: {}, objs: [
        { id: 'a', type: 'aquario', name: 'Aquário', vol: 50, L: 60, W: 30, H: 30 },
        { id: 'd', type: 'caixad', name: 'Caixa', vol: '', D: 100, A: 60 }, { id: 't', type: 'tambor', name: 'Tambor', vol: '', D: 58, A: 93 },
      ] }));
      store.selecionar('a');
      const { fx, el } = await montar(EditorPecaComponent);
      expect(el.textContent).toContain('Cabem uns 50 L, o volume de fábrica.');
      for (const [k, v] of [['L', '150'], ['W', '70'], ['H', '30']]) {
        const campo = el.querySelector<HTMLInputElement>(`[data-k=${k}]`)!;
        campo.value = v;
        campo.dispatchEvent(new Event('input'));
        fx.detectChanges();
      }
      expect(el.textContent).toContain('Cabem uns 315 L até a borda, com as medidas por dentro.');
      store.selecionar('d');
      fx.detectChanges();
      expect(el.textContent).toContain('Cabem uns 401 L com as medidas digitadas.');
      store.selecionar('t');
      fx.detectChanges();
      expect(el.textContent).toContain('Cabem uns 246 L com as medidas digitadas.');
    });

    it('desenha um controle para cada campo de FIELDS da peça (canteiro)', async () => {
      store.selecionar('o1');
      const { el } = await montar(EditorPecaComponent);
      const chaves = [...el.querySelectorAll('[data-k]')].map(e => e.getAttribute('data-k'));
      const esperadas = FIELDS['caixa'].map(f => f[0]).filter(k => !['nrod', 'hq', 'hl', 'hb', 'vao', 'esa', 'esb', 'meio', 'mea', 'meb', 'furo', 'trava'].includes(k));
      // agrupados em seções: os mesmos controles, com Medidas antes de Posição
      expect([...chaves].sort()).toEqual(['st', 'name', ...esperadas].sort());
      expect([...el.querySelectorAll('h4.secao')].map(h => h.textContent)).toEqual(['Medidas', 'Posição']);
      expect(chaves.indexOf('L')).toBeLessThan(chaves.indexOf('x'));
      expect(el.querySelector('h3')?.textContent).toContain('Canteiro');
      expect(el.querySelector('h3')?.getAttribute('aria-live')).toBe('polite');
      // unidade como sufixo do campo, fora do rótulo
      const l = el.querySelector<HTMLInputElement>('[data-k=L]')!;
      expect(l.closest('label')!.firstChild!.textContent!.trim()).toBe('Comprimento');
      expect(l.parentElement!.querySelector('.un')?.textContent).toBe('cm');
      expect(l.getAttribute('aria-label')).toBe('Comprimento em cm');
      expect(l.getAttribute('min')).toBe('0');
      expect(el.querySelector<HTMLInputElement>('[data-k=L]')?.value).toBe('150');
      expect(el.querySelector<HTMLInputElement>('[data-k=fundo]')?.checked).toBe(true);
      expect(el.querySelector<HTMLSelectElement>('[data-k=rot]')?.value).toBe('0');
    });

    it('canteiro com andares mostra a carga de cada andar e recebe aquário e vaso', async () => {
      store.alterarCampo('o1', 'nband', '2', 'number');
      store.selecionar('o1');
      const { el } = await montar(EditorPecaComponent);
      expect(el.textContent).toMatch(/Carga dos andares \(estimativa, com a carga espalhada\): andar 1 com \d+ de \d+ kg; andar 2 com \d+ de \d+ kg\./);
      expect(el.textContent).toContain('Recebe: vaso, aquário, tambor, caixa d\'água, sementeira (filtro), luz ou arco para trepadeira.');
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
      expect(el.textContent).toContain('A seta branca acima da curva muda a altura');
    });

    it('valor inválido marca o campo enquanto a pessoa digita e some ao sair', async () => {
      store.selecionar('o1');
      const { fx, el } = await montar(EditorPecaComponent);
      const l = el.querySelector<HTMLInputElement>('[data-k=L]')!;
      l.value = '-5';
      l.dispatchEvent(new Event('input'));
      fx.detectChanges();
      expect(l.getAttribute('aria-invalid')).toBe('true');
      expect(el.querySelector(`#${l.getAttribute('aria-describedby')}`)?.textContent).toContain('de 0 para cima');
      l.value = '';
      l.dispatchEvent(new Event('input'));
      fx.detectChanges();
      expect(el.querySelector('#erro-L')).not.toBeNull();
      l.value = '120';
      l.dispatchEvent(new Event('input'));
      fx.detectChanges();
      expect(l.getAttribute('aria-invalid')).toBeNull();
      const x = el.querySelector<HTMLInputElement>('[data-k=x]')!;
      x.value = '';
      x.dispatchEvent(new Event('input'));
      fx.detectChanges();
      expect(el.querySelector('#erro-x')?.textContent).toBe('Digite um número.');
      x.dispatchEvent(new Event('blur'));
      fx.detectChanges();
      expect(el.querySelector('#erro-x')).toBeNull();
      el.querySelector<HTMLInputElement>('[data-k=L]')!.dispatchEvent(new Event('blur'));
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
      const cano = el.querySelector<HTMLButtonElement>('#objs button[data-id=o5]')!;
      expect(cano.textContent).toContain('Jardim vertical → Tambor');
      expect(cano.closest('.grupo')!.getAttribute('aria-label')).toBe('Canos');
      // a bancada sobre o canteiro e a bomba no tambor ficam recuadas embaixo da base
      expect([...el.querySelectorAll('.grupo')].map(g => g.getAttribute('aria-label'))).toContain('Canteiro');
      const ordem = [...botoes].map(b => b.dataset['id']);
      expect(el.querySelector('#objs button[data-id=o7]')!.getAttribute('data-nivel')).toBe('1');
      expect(ordem.indexOf('o7')).toBe(ordem.indexOf('o3') + 1);
      expect(el.querySelector('[data-testid=filtro-pecas]')).toBeNull();
      el.querySelector<HTMLButtonElement>('#objs button[data-id=o3]')!.click();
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

    it('aba Material: a peça já comprada sai do que falta e volta no projeto inteiro', async () => {
      const p = store.projeto(), pronto = p.objs.find(o => o.type === 'caixa')!;
      for (const o of p.objs) store.alterarStatus(o.id, o.id === pronto.id ? '8' : '1');
      store.aba.set('mat');
      const { fx, el } = await montar(PainelComponent), escolher = (v: string): void => {
        const s = el.querySelector<HTMLSelectElement>('[data-testid=escopo-material]')!;
        s.value = v; s.dispatchEvent(new Event('change')); fx.detectChanges();
      };
      const cortes = (): string => el.querySelector('[data-testid=cortes]')!.textContent!;
      expect(cortes()).not.toContain(pronto.name);
      const kpis = (): string => el.querySelector('[data-testid=kpis]')!.textContent!, energia = /\d+ kWh/;
      expect(kpis()).toContain('de terra');
      const antes = kpis().match(energia)?.[0];
      escolher('tudo');
      expect(kpis().match(energia)?.[0]).toBe(antes);
      expect(cortes()).toContain(pronto.name);
      store.selecionar(pronto.id);
      escolher('peca');
      expect(el.querySelector('[data-testid=chamada]')!.textContent).toContain(`${pronto.name}: `);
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

    it('filtro aparece com mais de 8 peças e mostra só as que batem, sem recuo', async () => {
      store.adicionar('caixa');
      const { fx, el } = await montar(PainelComponent);
      const f = el.querySelector<HTMLInputElement>('[data-testid=filtro-pecas]')!;
      f.value = 'tambor';
      f.dispatchEvent(new Event('input'));
      fx.detectChanges();
      const ids = [...el.querySelectorAll<HTMLButtonElement>('#objs button')].map(b => b.dataset['id']);
      // o tambor e a "Bomba do tambor", as duas sem recuo
      expect(ids).toEqual(['o3', 'o7']);
      expect(el.querySelector('#objs button[data-id=o7]')!.getAttribute('data-nivel')).toBe('0');
      f.value = 'zzz';
      f.dispatchEvent(new Event('input'));
      fx.detectChanges();
      expect(el.querySelector('#objs')!.textContent).toContain('Nenhuma peça com esse nome');
    });

    it('abas: setas, Home e End trocam de aba e levam o foco; o conteúdo é o tabpanel da aba', async () => {
      const { fx, el } = await montar(PainelComponent);
      const lista = el.querySelector<HTMLElement>('[role=tablist]')!;
      const tecla = (key: string) => { lista.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); fx.detectChanges(); };
      tecla('ArrowRight');
      expect(store.aba()).toBe('comodo');
      expect(document.activeElement?.id).toBe('aba-comodo');
      expect(el.querySelector('[role=tabpanel]')!.getAttribute('aria-labelledby')).toBe('aba-comodo');
      tecla('End'); expect(store.aba()).toBe('montar');
      tecla('ArrowRight'); expect(store.aba()).toBe('pecas');
      tecla('ArrowLeft'); expect(store.aba()).toBe('montar');
      tecla('Home'); expect(store.aba()).toBe('pecas');
      tecla('a'); expect(store.aba()).toBe('pecas');
      expect(el.querySelector('#aba-pecas')!.getAttribute('tabindex')).toBe('0');
      expect(el.querySelector('#aba-mat')!.getAttribute('tabindex')).toBe('-1');
      expect(el.querySelector('#objs button .so-leitor')!.textContent).toMatch(/^, ./);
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

    it('grupos de peças: Madeira começa aberto; a busca ignora acentos, mostra só o que combina e abre o grupo', async () => {
      const { fx, el } = await montar(PainelComponent);
      const grupos = () => [...el.querySelectorAll<HTMLDetailsElement>('details.add')].map(g => [g.dataset['grupo'], g.open]);
      expect(grupos()).toEqual([['Madeira', true], ['Mesas e bases', false], ['Água', false], ['Dentro do aquário', false], ['Luz, janela e isolamento', false]]);
      const agua = el.querySelector<HTMLDetailsElement>('[data-grupo="Água"]')!;
      agua.open = true;
      agua.dispatchEvent(new Event('toggle'));
      fx.detectChanges();
      const busca = el.querySelector<HTMLInputElement>('[data-testid=filtro-adicionar]')!;
      const procurar = (texto: string) => { busca.value = texto; busca.dispatchEvent(new Event('input')); fx.detectChanges(); };
      procurar('aquario');
      expect(grupos()).toEqual([['Água', true]]);
      expect([...el.querySelectorAll('.add button')].map(b => b.textContent)).toEqual(['Aquário']);
      procurar('geladeira');
      expect(el.textContent).toContain('Nenhuma peça para adicionar com esse nome.');
      procurar('');
      expect(grupos()).toEqual([['Madeira', true], ['Mesas e bases', false], ['Água', true], ['Dentro do aquário', false], ['Luz, janela e isolamento', false]]);
    });

    it('gaveta do celular: mostra os avisos e a peça escolhida, e abre sozinha num conflito', async () => {
      const { fx, el } = await montar(PainelComponent);
      const puxador = el.querySelector<HTMLButtonElement>('[data-testid=gaveta]')!;
      store.selecionadaId.set(null);
      fx.detectChanges();
      expect(puxador.getAttribute('aria-expanded')).toBe('false');
      expect(puxador.textContent).toContain('Peças e medidas');
      store.selecionar('o1');
      store.aba.set('mat');
      fx.detectChanges();
      expect(puxador.textContent).toContain('Editar Canteiro');
      puxador.click();
      fx.detectChanges();
      expect(el.querySelector('.side')!.classList).toContain('aberta');
      expect(store.aba()).toBe('pecas');
      puxador.click();
      store.estadoDeSalvamento.set('conflito');
      fx.detectChanges();
      expect(puxador.getAttribute('aria-expanded')).toBe('true');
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

    it('teclado no menu: setas, Home e End; direita abre o submenu com Voltar no topo, esquerda volta ao item de origem; o foco volta para quem abriu', async () => {
      const origem = document.createElement('button');
      document.body.appendChild(origem);
      origem.focus();
      const { fx, el } = await montar(MenuContextoComponent);
      store.aplicarEvento({ tipo: 'menuPeca', pecaId: 'o1', clienteX: 50, clienteY: 60 });
      vi.spyOn(performance, 'now').mockReturnValue(store.menuAbertoEm + 1000);
      await fx.whenStable();
      fx.detectChanges();
      await fx.whenStable();
      const menu = el.querySelector<HTMLElement>('.cmenu')!;
      const bs = () => [...el.querySelectorAll<HTMLButtonElement>('.cmenu button:not(:disabled)')];
      const tecla = (key: string) => { menu.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); fx.detectChanges(); };
      bs()[0].focus();
      tecla('ArrowDown');
      expect(document.activeElement).toBe(bs()[1]);
      tecla('ArrowUp'); tecla('ArrowUp');
      expect(document.activeElement).toBe(bs().at(-1));
      tecla('Home');
      expect(document.activeElement).toBe(bs()[0]);
      tecla('End');
      expect(document.activeElement).toBe(bs().at(-1));
      tecla('x');
      bs().find(b => b.dataset['c'] === 'sub:st')!.focus();
      tecla('ArrowRight');
      await fx.whenStable();
      fx.detectChanges();
      expect(bs()[0].dataset['c']).toBe('back');
      tecla('ArrowLeft');
      await fx.whenStable();
      fx.detectChanges();
      await fx.whenStable();
      expect((document.activeElement as HTMLElement).dataset['c']).toBe('sub:st');
      tecla('ArrowRight'); // não é submenu: nada
      bs()[0].focus();
      tecla('ArrowLeft'); // sem Voltar: nada
      expect(store.menu()).not.toBeNull();
      store.fecharMenu();
      fx.detectChanges();
      await fx.whenStable();
      expect(document.activeElement).toBe(origem);
      origem.remove();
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
