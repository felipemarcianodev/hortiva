import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConexaoService } from '../../nucleo/servicos/conexao.service';
import { CabecalhoAbasComponent } from './cabecalho-abas';

describe('CabecalhoAbasComponent: linha de sem internet', () => {
  it('aparece só quando o aparelho está sem conexão', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fx = TestBed.createComponent(CabecalhoAbasComponent);
    const el = fx.nativeElement as HTMLElement;
    const conexao = TestBed.inject(ConexaoService);
    conexao.online.set(true);
    fx.detectChanges();
    expect(el.querySelector('[data-testid=sem-internet]')).toBeNull();
    globalThis.dispatchEvent(new Event('offline'));
    fx.detectChanges();
    expect(el.querySelector('[data-testid=sem-internet]')?.textContent).toContain('Sem internet');
    globalThis.dispatchEvent(new Event('online'));
    fx.detectChanges();
    expect(el.querySelector('[data-testid=sem-internet]')).toBeNull();
  });
});
