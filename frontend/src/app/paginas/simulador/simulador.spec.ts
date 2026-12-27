import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, input, output } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import type { Resultado } from '../../../dominio';
import { CenaComponent } from './cena/cena';
import type { EventoCena, ModoEscolha, OpcoesDaCena } from './cena/eventos';
import { ProjetoStore } from '../../nucleo/servicos/projeto.store';
import { Simulador } from './simulador';

@Component({ selector: 'app-cena', template: '<div data-testid="cena"></div>' })
class CenaFalsa {
  readonly resultado = input.required<Resultado>();
  readonly selecionadaId = input<string | null>(null);
  readonly opcoes = input<OpcoesDaCena>({ guias: true, soEmCotacao: false });
  readonly enquadrar = input<number>(0);
  readonly vista = input<unknown>(null);
  readonly modoEscolha = input<ModoEscolha | null>(null);
  readonly foco = input<{ id: string; n: number } | null>(null);
  readonly descricao = input('');
  readonly evento = output<EventoCena>();
}

describe('Simulador (página)', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [Simulador], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.overrideComponent(Simulador, { remove: { imports: [CenaComponent] }, add: { imports: [CenaFalsa] } });
  });

  it('"Animar" começa ligado e diz se a água corre ou por que está parada', async () => {
    const fx = TestBed.createComponent(Simulador);
    await fx.whenStable();
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement, store = TestBed.inject(ProjetoStore), estado = () => el.querySelector('[data-testid=estado-da-agua]')?.textContent;
    expect(el.querySelector<HTMLInputElement>('#animar')!.checked).toBe(true);
    expect(estado()).toContain('Água correndo');
    el.querySelector<HTMLInputElement>('#animar')!.click();
    fx.detectChanges();
    expect(store.opcoes().animar).toBe(false);
    expect(estado()).toBeUndefined();
    el.querySelector<HTMLInputElement>('#animar')!.click();
    fx.detectChanges();
    expect(estado()).toContain('Água correndo');
    store.selecionar('o7');
    store.excluirSelecionada();
    fx.detectChanges();
    expect(estado()).toContain('precisa de uma bomba dentro de');
  });

  it('recarregar mantém animação, aba, peça selecionada e câmera; mudar o cômodo enquadra de novo', async () => {
    const abrir = async () => { const fx = TestBed.createComponent(Simulador); await fx.whenStable(); fx.detectChanges(); TestBed.tick(); return TestBed.inject(ProjetoStore); };
    const a = await abrir(), vista = { pos: [10, 20, 30], alvo: [1, 2, 3] } as const;
    a.alternarOpcao('animar'); a.aba.set('mat'); a.selecionar('o5');
    a.aplicarEvento({ tipo: 'vista', vista: vista as never });
    TestBed.tick();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [Simulador], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.overrideComponent(Simulador, { remove: { imports: [CenaComponent] }, add: { imports: [CenaFalsa] } });
    const b = await abrir();
    expect([b.opcoes().animar, b.aba(), b.selecionadaId(), b.vistaGuardada()]).toEqual([false, 'mat', 'o5', vista]);
    b.alterarConfig('rw', '500');
    expect(b.vistaGuardada()).toBeNull();
  });

  it('o botão "Peça" fica desativado sem seleção, e a barra do 3D tem o ⚙ da seleção', async () => {
    const fx = TestBed.createComponent(Simulador);
    await fx.whenStable();
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement, store = TestBed.inject(ProjetoStore);
    expect(el.querySelector('.over [data-testid=abrir-ajustes]')).not.toBeNull();
    store.selecionar(null);
    fx.detectChanges();
    expect(el.querySelector<HTMLButtonElement>('button[data-v=sel]')!.disabled).toBe(true);
    expect(el.querySelector('[data-testid=anuncio-selecao]')!.textContent).toBe('Nenhuma peça selecionada');
    store.selecionar('o1');
    fx.detectChanges();
    expect(el.querySelector<HTMLButtonElement>('button[data-v=sel]')!.disabled).toBe(false);
    expect(el.querySelector('[data-testid=anuncio-selecao]')!.textContent).toMatch(/^Peça selecionada: ./);
    // atalhos: o botão abre a lista e o Fechar fecha; Enter num botão não vira atalho
    el.querySelector<HTMLButtonElement>('[data-testid=abrir-atalhos]')!.click();
    fx.detectChanges();
    expect(el.querySelectorAll('[data-testid=atalhos] dt').length).toBeGreaterThan(5);
    el.querySelector<HTMLButtonElement>('[data-testid=atalhos] button')!.click();
    fx.detectChanges();
    expect(el.querySelector('[data-testid=atalhos]')).toBeNull();
    const btn = el.querySelector<HTMLButtonElement>('[data-testid=abrir-atalhos]')!;
    btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(store.selecionadaId()).toBeNull();
    // aviso com Desfazer
    store.selecionar('o8');
    store.excluirSelecionada();
    fx.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-testid=desfazer-aviso]')!.click();
    expect(store.projeto().objs.some(o => o.id === 'o8')).toBe(true);
    const cena = fx.debugElement.query((d) => d.componentInstance instanceof CenaFalsa).componentInstance as CenaFalsa;
    expect(cena.opcoes().selecao).toEqual({ cor: '#ff2bd6', contorno: 'medio' });
  });

  it('monta o painel e o 3D, e leva os eventos da cena ao estado', async () => {
    const fx = TestBed.createComponent(Simulador);
    await fx.whenStable();
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement;
    expect(el.querySelector('app-painel')).not.toBeNull();
    expect(el.querySelector('[data-testid=cena]')).not.toBeNull();
    expect(el.querySelector('#extag')).not.toBeNull();
    expect([...el.querySelectorAll('.tabs a')].map(a => a.textContent?.trim())).toEqual(['Projetos', 'Caderno', 'Montagem 3D', 'Cotações e status', 'Configurações']);
    expect(el.querySelector('.tabs a[aria-disabled=true]')).toBeNull();
    const cena = fx.debugElement.query((d) => d.componentInstance instanceof CenaFalsa).componentInstance as CenaFalsa;
    cena.evento.emit({ tipo: 'selecionar', pecaId: 'o3' });
    expect(TestBed.inject(ProjetoStore).selecionadaId()).toBe('o3');
    expect(el.querySelectorAll('[data-v]')).toHaveLength(4);
  });

  it('Ctrl+Z desfaz pelo teclado e a barra de escolha aparece', async () => {
    const fx = TestBed.createComponent(Simulador);
    const store = TestBed.inject(ProjetoStore);
    store.adicionar('caixa');
    fx.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    expect(store.projeto().objs).toHaveLength(8);
    store.iniciarEscolha('o5', 'de');
    fx.detectChanges();
    expect((fx.nativeElement as HTMLElement).querySelector('.pickbar')).not.toBeNull();
  });
});
