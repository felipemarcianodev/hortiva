import { test, expect } from '../apoio/base';
import { esperarSalvo } from '../apoio/cena';

/** Os testes rodam em paralelo contra o mesmo servidor: cada um usa nomes próprios. */
const unico = (base: string) => `${base} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

test.describe('tela de projetos', () => {
  test('cria, procura, renomeia, abre e exclui projetos', async ({ page, request }) => {
    const nome = unico('Estufa');
    await page.goto('/');
    await expect(page.getByTestId('tela-projetos')).toBeVisible();

    // incluir: pede o nome, cria e vai para a montagem com o projeto vazio aberto
    await page.getByTestId('novo-projeto').click();
    await page.locator('[data-testid=form-novo-projeto] input[name=nome]').fill(nome);
    await page.getByTestId('criar-projeto').click();
    await expect(page).toHaveURL(/\/montagem$/);
    await expect(page.getByTestId('projeto-atual')).toContainText(nome);
    await esperarSalvo(page);

    // consultar: volta à lista e procura pelo nome
    await page.getByTestId('aba-projetos').click();
    await page.getByTestId('busca-projetos').fill(nome.toUpperCase());
    const item = page.locator('[data-testid=lista-de-projetos] > li[data-id]');
    await expect(item).toHaveCount(1);
    await expect(item).toContainText(nome);
    await expect(item).toContainText('aberto agora');

    // alterar: renomeia pela lista
    const novo = unico('Estufa grande');
    await item.getByTestId('menu-do-projeto').locator('summary').click();
    await item.getByTestId('renomear-projeto').click();
    await page.locator('[data-testid=form-renomear] input').fill(novo);
    await page.getByTestId('salvar-nome').click();
    await page.getByTestId('busca-projetos').fill(novo);
    await expect(item).toContainText(novo);
    const id = (await item.getAttribute('data-id'))!;
    await expect.poll(async () => (await (await request.get(`/api/projetos/${id}`)).json()).nome).toBe(novo);

    // abrir: leva à montagem
    await item.getByTestId('abrir-projeto').click();
    await expect(page).toHaveURL(/\/montagem$/);
    await page.getByTestId('aba-projetos').click();

    // excluir: confirma no diálogo e some da lista e do servidor
    await page.getByTestId('busca-projetos').fill(novo);
    await item.getByTestId('menu-do-projeto').locator('summary').click();
    await page.locator(`[data-testid=lista-de-projetos] > li[data-id="${id}"] [data-testid=excluir-projeto]`).click();
    await page.getByTestId('confirmar').click();
    await expect.poll(async () => (await request.get(`/api/projetos/${id}`)).status()).toBe(404);
    await expect(page.locator(`[data-testid=lista-de-projetos] > li[data-id="${id}"]`)).toHaveCount(0);
  });

  test('clona um projeto com as peças; a cópia é independente do original', async ({ page, request }) => {
    const nome = unico('Canteiro'), dados = { cfg: {}, seq: 5, objs: [{ id: 'o1', type: 'tanque', name: 'Tanque', x: 10, y: 0, z: 10, st: 3 }] };
    const original = (await (await request.post('/api/projetos', { data: { nome, dados } })).json()).id as string;
    // Aparelho novo abre o projeto mais recente: este, criado depois, deixa o original fechado.
    const outro = (await (await request.post('/api/projetos', { data: { nome: unico('Aberto'), dados } })).json()).id as string;
    await page.goto('/');
    await page.getByTestId('busca-projetos').fill(nome);
    await page.locator(`li[data-id="${original}"]`).getByTestId('menu-do-projeto').locator('summary').click();
    await page.locator(`li[data-id="${original}"]`).getByTestId('clonar-projeto').click();
    const copia = page.locator('[data-testid=lista-de-projetos] > li[data-id]').filter({ hasText: `${nome} (cópia)` });
    await expect(copia).toHaveCount(1);
    const id = (await copia.getAttribute('data-id'))!;
    expect(id).not.toBe(original);
    expect((await (await request.get(`/api/projetos/${id}`)).json()).dados).toEqual(dados);
    await request.delete(`/api/projetos/${id}`);
    expect((await request.get(`/api/projetos/${original}`)).status()).toBe(200);
    await request.delete(`/api/projetos/${original}`);
    await request.delete(`/api/projetos/${outro}`);
  });
});
