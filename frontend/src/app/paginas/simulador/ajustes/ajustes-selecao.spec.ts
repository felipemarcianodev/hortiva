import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { PreferenciasService } from '../../../nucleo/servicos/preferencias.service';
import { ProjetoStore } from '../../../nucleo/servicos/projeto.store';
import { AjustesSelecaoComponent } from './ajustes-selecao';

describe('ajustes da seleção', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  const montar = async () => {
    const fx = TestBed.createComponent(AjustesSelecaoComponent);
    await fx.whenStable();
    fx.detectChanges();
    return { fx, el: fx.nativeElement as HTMLElement };
  };

  it('abre pelo ⚙, troca a cor e o contorno, e a cena recebe a escolha; Esc e toque fora fecham', async () => {
    const { fx, el } = await montar();
    const prefs = TestBed.inject(PreferenciasService), store = TestBed.inject(ProjetoStore);
    expect(el.querySelector('[data-testid=ajustes-selecao]')).toBeNull();
    el.querySelector<HTMLButtonElement>('[data-testid=abrir-ajustes]')!.click();
    fx.detectChanges();
    expect(el.querySelectorAll('button.cor')).toHaveLength(6);
    expect(el.querySelector('button.cor[data-cor="#ff2bd6"]')!.getAttribute('aria-pressed')).toBe('true');

    el.querySelector<HTMLButtonElement>('button.cor[data-cor="#00c2ff"]')!.click();
    el.querySelector<HTMLButtonElement>('[data-contorno=forte]')!.click();
    fx.detectChanges();
    expect(prefs.selecao()).toEqual({ cor: '#00c2ff', contorno: 'forte' });
    expect(store.opcoesDaCena().selecao).toEqual({ cor: '#00c2ff', contorno: 'forte' });
    expect(el.querySelector('[data-contorno=forte]')!.getAttribute('aria-checked')).toBe('true');

    const livre = el.querySelector<HTMLInputElement>('[data-testid=cor-livre]')!;
    livre.value = '#123456';
    livre.dispatchEvent(new Event('input'));
    expect(prefs.selecao().cor).toBe('#123456');

    el.querySelector<HTMLButtonElement>('button.restaurar')!.click();
    expect(prefs.selecao()).toEqual({ cor: '#ff2bd6', contorno: 'medio' });

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fx.detectChanges();
    expect(el.querySelector('[data-testid=ajustes-selecao]')).toBeNull();

    el.querySelector<HTMLButtonElement>('[data-testid=abrir-ajustes]')!.click();
    fx.detectChanges();
    el.querySelector<HTMLElement>('[data-testid=ajustes-selecao]')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    fx.detectChanges();
    expect(el.querySelector('[data-testid=ajustes-selecao]')).not.toBeNull();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    fx.detectChanges();
    expect(el.querySelector('[data-testid=ajustes-selecao]')).toBeNull();
  });
});
