import { test as base, expect } from '@playwright/test';
import { pedidosComToken } from './login';

/**
 * `test` do Hortiva: liga o gancho de teste da cena (`localStorage['hortiva-e2e'] = '1'`) em toda página do contexto,
 * antes de qualquer script do app. Sem essa chave o app não publica nada em `window`.
 * A animação começa desligada: sem placa de vídeo, a cena redesenhada sem parar atrasa os gestos. Quem testa a animação usa `test.use({ comAnimacao: true })`.
 * O `request` já vai com o token do login.
 */
export const test = base.extend<{ comAnimacao: boolean }>({
  comAnimacao: [false, { option: true }],
  context: async ({ context, comAnimacao }, usar) => {
    await context.addInitScript(animar => {
      try {
        localStorage.setItem('hortiva-e2e', '1');
        if (!animar && !localStorage.getItem('hortiva-preferencias')) localStorage.setItem('hortiva-preferencias', JSON.stringify({ tela: { opcoes: { animar: false } } }));
      } catch { /* página sem armazenamento: o teste falha adiante com mensagem clara */ }
    }, comAnimacao);
    await usar(context);
  },
  request: async ({ baseURL }, usar) => {
    const pedidos = await pedidosComToken(baseURL!);
    await usar(pedidos);
    await pedidos.dispose();
  },
});

export { expect };
