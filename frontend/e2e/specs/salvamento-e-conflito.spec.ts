import { test, expect } from '../apoio/base';
import { adicionarPeca, abrirComProjeto, esperarSalvo, estado, indicador, peca, projeto } from '../apoio/cena';
import { esperarVinculo, lerVinculo, projetoNoServidor } from '../apoio/servidor';

const adicionar = (page: import('@playwright/test').Page, tipo: string) => adicionarPeca(page, `[data-t="${tipo}"]`);
const total = async (page: import('@playwright/test').Page) => (await estado(page))?.objs.length;

test.describe('salvamento automático', () => {
  test('salva sozinho no servidor depois da mudança e o projeto volta igual ao recarregar', async ({ page, request }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { x: 20, z: 20 })));
    const antes = await esperarVinculo(page);
    const servidorAntes = await projetoNoServidor(request, antes.id);

    await adicionar(page, 'bancada');

    await expect(indicador(page)).toHaveAttribute('data-estado', 'salvando');
    await esperarSalvo(page);
    const depois = await projetoNoServidor(request, antes.id);
    expect(depois.dados.objs).toHaveLength(2);
    expect(depois.versao).toBeGreaterThan(servidorAntes.versao);

    await page.reload();
    await expect.poll(() => total(page)).toBe(2);
    await esperarSalvo(page);
  });

  test('o histórico guarda as versões e uma versão antiga pode ser restaurada', async ({ page, request }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { x: 20, z: 20 })));
    const v = await esperarVinculo(page);
    await adicionar(page, 'bancada');
    await esperarSalvo(page);

    await expect.poll(async () => (await request.get(`/api/projetos/${v.id}/versoes`).then(r => r.json()) as unknown[]).length).toBeGreaterThanOrEqual(2);
    const restaurar = page.getByTestId('lista-de-versoes').getByTestId('restaurar').first();
    await restaurar.click();
    await page.getByTestId('confirmar').click();

    await expect.poll(() => total(page)).toBe(1);
    await esperarSalvo(page);
  });
});

test.describe('duas páginas no mesmo projeto', () => {
  /** A página A guarda o projeto; a B abre o mesmo projeto (mesma cópia local) e acompanha. */
  async function duasPaginas(context: import('@playwright/test').BrowserContext) {
    const a = await context.newPage();
    await abrirComProjeto(a, projeto(peca('c1', 'caixa', { x: 20, z: 20 })));
    await esperarVinculo(a);
    const b = await context.newPage();
    await b.goto('/montagem');
    await expect.poll(() => total(b)).toBe(1);
    await esperarSalvo(b);
    return { a, b };
  }

  test('quem salva depois recebe o aviso de conflito e pode carregar a versão do servidor', async ({ context, request }) => {
    const { a, b } = await duasPaginas(context);

    await adicionar(a, 'bancada');
    await adicionar(a, 'estante');
    await esperarSalvo(a);
    await adicionar(b, 'tambor');

    const aviso = b.getByTestId('aviso-conflito');
    await expect(aviso).toBeVisible({ timeout: 15_000 });
    await expect(aviso).toContainText('mudou no servidor');
    await expect(indicador(b)).toHaveAttribute('data-estado', 'conflito');

    await b.getByTestId('carregar-servidor').click();

    await expect(aviso).toBeHidden();
    await expect.poll(() => total(b)).toBe(3);
    expect((await estado(b))!.objs.map(o => o.type).sort()).toEqual(['bancada', 'caixa', 'estante']);
    await esperarSalvo(b);
    const v = await esperarVinculo(b);
    expect((await projetoNoServidor(request, v.id)).dados.objs).toHaveLength(3);
  });

  test('"Manter a minha" grava a versão local por cima e a do servidor continua no histórico', async ({ context, request }) => {
    const { a, b } = await duasPaginas(context);
    const v = await esperarVinculo(a);

    await adicionar(a, 'bancada');
    await esperarSalvo(a);
    await adicionar(b, 'tambor');
    await expect(b.getByTestId('aviso-conflito')).toBeVisible({ timeout: 15_000 });

    await b.getByTestId('manter-minha').click();

    await expect(b.getByTestId('aviso-conflito')).toBeHidden();
    await esperarSalvo(b);
    const servidor = await projetoNoServidor(request, v.id);
    expect(servidor.dados.objs.map(o => o.type).sort()).toEqual(['caixa', 'tambor']);
    const versoes = (await (await request.get(`/api/projetos/${v.id}/versoes`)).json()) as unknown[];
    expect(versoes.length).toBeGreaterThanOrEqual(3);
  });
});

test.describe('excluir projeto', () => {
  test('excluir o projeto aberto apaga no servidor e o app passa a salvar em outro projeto', async ({ page, request }) => {
    await abrirComProjeto(page, projeto(peca('c1', 'caixa', { x: 20, z: 20 })));
    const v = await esperarVinculo(page);
    const lixeira = page.locator(`[data-testid=excluir-projeto][data-id="${v.id}"]`);
    await expect(lixeira).toBeVisible();

    await lixeira.click();
    await expect(page.getByTestId('confirmar')).toHaveText('Excluir projeto');
    await page.getByTestId('confirmar').click();

    await expect.poll(async () => (await request.get(`/api/projetos/${v.id}`)).status()).toBe(404);
    await expect.poll(async () => (await lerVinculo(page))?.id).not.toBe(v.id);
    await expect(page.locator(`[data-testid=excluir-projeto][data-id="${v.id}"]`)).toHaveCount(0);
    await esperarSalvo(page);
  });
});
