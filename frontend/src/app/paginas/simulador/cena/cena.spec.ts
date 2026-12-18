import { TestBed } from '@angular/core/testing';
import { calcular, carregarProjeto, example } from '../../../../dominio';
import { CenaComponent } from './cena';

describe('CenaComponent', () => {
  it('sem WebGL mostra o aviso do protótipo em vez de quebrar a página', async () => {
    const fixture = TestBed.createComponent(CenaComponent);
    fixture.componentRef.setInput('resultado', calcular(carregarProjeto(example())));

    expect(() => fixture.detectChanges()).not.toThrow();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Não foi possível carregar o 3D. As listas continuam funcionando.',
    );
  });
});
