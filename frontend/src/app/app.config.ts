import { ApplicationConfig, inject, isDevMode, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { routes } from './app.routes';
import { sessaoInterceptor } from './nucleo/servicos/sessao.interceptor';
import { AparenciaService } from './nucleo/servicos/aparencia.service';
import { SessaoService } from './nucleo/servicos/sessao.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withFetch(), withInterceptors([sessaoInterceptor])),
    // Entra (ou vai para o login) e lê a cópia local de quem entrou, antes de os stores nascerem.
    provideAppInitializer(() => inject(SessaoService).iniciar()),
    // Aplica a paleta guardada neste navegador logo na abertura e acompanha a do servidor.
    provideAppInitializer(() => { inject(AparenciaService); }),
    // Service worker só fora do desenvolvimento; o /api não passa por ele (ver ngsw-config.json).
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' }),
  ],
};
