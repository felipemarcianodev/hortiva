import { test as base, expect } from '@playwright/test';

/**
 * `test` do Hortiva: liga o gancho de teste da cena (`localStorage['hortiva-e2e'] = '1'`) em toda página do contexto,
 * antes de qualquer script do app. Sem essa chave o app não publica nada em `window`.
 */
export const test = base.extend({
  context: async ({ context }, usar) => {
    await context.addInitScript(() => {
      try { localStorage.setItem('hortiva-e2e', '1'); } catch { /* página sem armazenamento: o teste falha adiante com mensagem clara */ }
    });
    await usar(context);
  },
});

export { expect };
