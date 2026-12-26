import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Aparencia } from './aparencia';

describe('Configurações > Aparência', () => {
  beforeEach(() => localStorage.clear());

  it('mostra as duas paletas, com a Sálvia marcada, e troca para a Brisa', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fx = TestBed.createComponent(Aparencia);
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement;
    const marcadas = () => [...el.querySelectorAll('.paleta')].map(b => b.getAttribute('aria-pressed'));
    expect([...el.querySelectorAll('.paleta')].map(b => b.textContent!.trim())).toEqual(['Sálvia', 'Brisa']);
    expect(marcadas()).toEqual(['true', 'false']);
    el.querySelector<HTMLButtonElement>('[data-testid=paleta-brisa]')!.click();
    fx.detectChanges();
    expect(marcadas()).toEqual(['false', 'true']);
    expect(document.documentElement.dataset['paleta']).toBe('brisa');
  });
});
