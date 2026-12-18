import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { AtualizacaoAppService } from './atualizacao-app.service';

describe('AtualizacaoAppService', () => {
  const eventos = new Subject<{ type: string }>();
  const ativar = vi.fn(() => Promise.resolve(true));
  const recarregar = vi.fn();

  beforeEach(() => {
    ativar.mockClear();
    recarregar.mockClear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: SwUpdate, useValue: { versionUpdates: eventos, activateUpdate: ativar } }] });
    vi.stubGlobal('location', { reload: recarregar });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('avisa só quando a versão nova está pronta', () => {
    const s = TestBed.inject(AtualizacaoAppService);
    eventos.next({ type: 'VERSION_DETECTED' });
    expect(s.disponivel()).toBe(false);
    eventos.next({ type: 'VERSION_READY' });
    expect(s.disponivel()).toBe(true);
  });

  it('atualizar ativa a versão e recarrega a página', async () => {
    const s = TestBed.inject(AtualizacaoAppService);
    await s.atualizar();
    expect(ativar).toHaveBeenCalled();
    expect(recarregar).toHaveBeenCalled();
  });
});
