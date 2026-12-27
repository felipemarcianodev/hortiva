import { test, expect } from '../apoio/base';
import { abrirComProjeto, peca, projeto } from '../apoio/cena';

// A animação vem ligada para quem abre pela primeira vez. O fixture a desliga; aqui vale o padrão do app.
test.use({ comAnimacao: true });

test('recarregar a página mantém a animação desligada, a aba e a peça selecionada', async ({ page }) => {
  await abrirComProjeto(page, projeto(peca('v1', 'vaso', { name: 'Vaso 1', x: 60, z: 60 }), peca('v2', 'vaso', { name: 'Vaso 2', x: 120, z: 60 })));
  await expect(page.locator('#animar')).toBeChecked();
  await page.locator('#animar').uncheck();
  await page.locator('#objs button[data-id=v2]').click();
  await page.locator('#aba-montar').click();
  // O app grava a tela junto com a troca de aba: recarregar antes disso perderia o clique.
  await expect(page.locator('#aba-montar')).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await expect(page.locator('#animar')).not.toBeChecked();
  await expect(page.locator('#aba-montar')).toHaveAttribute('aria-selected', 'true');
  await page.locator('#aba-pecas').click();
  await expect(page.locator('#objs button[data-id=v2]')).toHaveAttribute('aria-pressed', 'true');
});
