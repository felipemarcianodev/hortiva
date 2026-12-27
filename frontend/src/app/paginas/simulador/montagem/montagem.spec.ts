import { TestBed } from '@angular/core/testing';
import { parts, passosDaMontagem } from '../../../../dominio';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';
import { desenharCorte } from './desenho-do-passo';
import { GuiaMontagemComponent } from './guia-montagem';
import { desenharIso } from './isometrica';
import { ListaMontagemComponent } from './lista-montagem';

describe('passo a passo da montagem', () => {
  let store: ProjetoStore;
  beforeEach(() => {
    localStorage.clear();
    store = TestBed.inject(ProjetoStore);
    store.importar(JSON.stringify({ cfg: {}, objs: [
      { id: 't', type: 'tanque', name: 'Tanque', L: 150, W: 70, H: 33, esp: 3, metodo: 'contramolde', molde: 'isopor', apoio: 'b' },
      { id: 'b', type: 'bancada', name: 'Bancada', L: 150, W: 70, H: 60, nprat: 0 },
    ] }));
  });

  it('a aba lista as peças na ordem e mostra o andamento', () => {
    store.alterarCampo('b', 'mont', '1', 'number');
    const fx = TestBed.createComponent(ListaMontagemComponent);
    fx.detectChanges();
    const bs = [...(fx.nativeElement as HTMLElement).querySelectorAll('[data-testid=lista-montagem] button')];
    expect(bs.map(b => b.getAttribute('data-id'))).toEqual(['b', 't']);
    expect(bs[0].textContent).toContain('1 de 4 passos');
  });

  it('abre no próximo passo a fazer, conclui, volta e oferece a peça seguinte no fim', () => {
    const fx = TestBed.createComponent(GuiaMontagemComponent), el = fx.nativeElement as HTMLElement;
    fx.detectChanges();
    expect(el.querySelector('[role=dialog]')).toBeNull();
    store.abrirMontagem('b');
    fx.detectChanges();
    expect(el.querySelector('h3')!.textContent).toContain('1. Corte, lixe');
    for (let i = 0; i < 4; i++) { el.querySelector<HTMLButtonElement>('[data-testid=concluir-passo]')!.click(); fx.detectChanges(); }
    expect(store.normalizado().objs.find(o => o.id === 'b')!.mont).toBe(4);
    const seguinte = [...el.querySelectorAll('footer button')].find(b => b.textContent!.includes('Montar Tanque')) as HTMLButtonElement;
    seguinte.click();
    fx.detectChanges();
    expect(el.querySelector('.guia-peca')!.textContent).toBe('Tanque');
    expect(el.querySelector('svg .c-piso, svg .c-apoio')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('.fechar')!.click();
    fx.detectChanges();
    expect(el.querySelector('[role=dialog]')).toBeNull();
  });

  it('o corte mostra o balde no contramolde e a perspectiva desenha três faces por tábua', () => {
    const p = store.resultado().projeto, t = p.objs[0], miolo = passosDaMontagem(p, t).find(x => x.id === 'miolo')!;
    expect(desenharCorte(t, miolo.corte!).rets.some(r => r.c === 'balde')).toBe(true);
    const ps = parts(p, p.objs[1]);
    expect(desenharIso([], ps).faces).toHaveLength(ps.length * 3);
    expect(desenharIso([], []).faces).toEqual([]);
    const inclinada = desenharIso([], [{ k: 'caibro', size: [35, 5, 5], pos: [0, 50, 0], rz: Math.PI / 6 } as any]).faces;
    expect(inclinada.map(f => f.tom)).toEqual(['lado', 'topo', 'frente']);
  });

  it('montar a partir de: informar a tábua cria o preparo, os cortes com desenho e o que falta comprar', () => {
    const fx = TestBed.createComponent(GuiaMontagemComponent), el = fx.nativeElement as HTMLElement, ver = () => { TestBed.tick(); fx.detectChanges(); };
    store.abrirMontagem('t');
    ver();
    const mais = (): void => { el.querySelector<HTMLButtonElement>('[data-testid=mais-material]')!.click(); ver(); };
    mais(); mais();
    const lista = () => store.normalizado().objs.find(o => o.id === 't')!.bruto;
    expect(lista().map((b: any) => [b.t, b.n])).toEqual([['tabua', 1], ['isopor', 0]]);
    expect(el.querySelector('[data-testid=resultado-bruto]')!.textContent).toContain('Falta comprar');
    const n = el.querySelector<HTMLInputElement>('[data-b=n]')!;
    n.value = '9'; n.dispatchEvent(new Event('change')); ver();
    expect(lista()[0].n).toBe(9);
    el.querySelector<HTMLButtonElement>('[aria-label^="Passo 3: Corte os pedaços"]')!.click(); ver();
    expect(el.querySelectorAll('svg.plano .c-pedaco').length).toBeGreaterThan(8);
    expect(el.querySelector('.letras')!.textContent).toContain('Base');
    const tipo = el.querySelector<HTMLSelectElement>('.a-partir select')!;
    tipo.value = 'compensado'; tipo.dispatchEvent(new Event('change')); ver();
    expect(lista()[0]).toEqual({ t: 'compensado', L: 220, W: 110, e: 1.5, n: 9 });
    el.querySelector<HTMLButtonElement>('[aria-label="Tirar o material 1"]')!.click(); ver();
    expect(lista()).toHaveLength(1);
  });
});
