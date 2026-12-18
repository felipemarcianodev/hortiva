import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Inicio } from './inicio';

describe('Inicio', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Inicio],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mostra o status da API quando ela responde', async () => {
    const fixture = TestBed.createComponent(Inicio);
    http.expectOne('/api/health').flush({ status: 'Healthy', verificacoes: { banco: 'Healthy' } });
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="status-api"]')?.textContent).toContain('Healthy');
    expect(el.textContent).toContain('banco: Healthy');
  });

  it('mostra o erro quando a API não responde', async () => {
    const fixture = TestBed.createComponent(Inicio);
    http.expectOne('/api/health').flush('fora', { status: 503, statusText: 'Service Unavailable' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('A API não respondeu.');
  });
});
