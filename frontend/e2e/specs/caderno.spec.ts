import { test, expect } from '../apoio/base';

const unico = (base: string) => `${base} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

test('caderno: cria uma ideia, registra, define o próximo passo e desfaz', async ({ page }) => {
  const nome = unico('Minhocário');
  await page.goto('/');
  await page.getByTestId('nova-ideia').click();
  await page.locator('[data-testid=form-novo-projeto] input[name=nome]').fill(nome);
  await page.getByTestId('criar-projeto').click();
  await expect(page).toHaveURL(/\/caderno$/);
  await expect(page.getByTestId('situacao-1')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('novo-2').click();
  await page.locator('[name=texto]').fill('Usar caixas empilhadas');
  await page.locator('[name=motivo]').fill('Ocupam menos chão');
  await page.getByTestId('acrescentar').click();
  const registros = page.locator('[data-testid=registros] > li[data-tipo]');
  await expect(registros).toHaveCount(1);
  await expect(registros.first()).toContainText('Ocupam menos chão');

  await page.getByTestId('editar-passo').click();
  await page.locator('[data-testid=form-passo] [name=texto]').fill('Medir a área de serviço');
  await page.locator('[data-testid=form-passo] [name=data]').fill('2030-01-10');
  await page.getByTestId('salvar-passo').click();
  await expect(page.getByTestId('proximo-passo')).toContainText('10/01/2030');

  await page.getByTestId('aba-projetos').click();
  await page.getByTestId('busca-projetos').fill(nome);
  const item = page.locator('[data-testid=lista-de-projetos] > li[data-id]');
  await expect(item).toHaveCount(1);
  await expect(item.getByTestId('situacao-na-lista')).toHaveText('Ideia');
  await expect(item.getByTestId('passo-na-lista')).toContainText('Medir a área de serviço');

  await item.getByTestId('abrir-caderno').click();
  await registros.first().getByTestId('desfazer-registro').click();
  await expect(page.getByTestId('proximo-passo')).toContainText('Nenhum próximo passo');
  await expect(registros).toHaveCount(2);
});
