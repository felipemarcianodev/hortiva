import { test, expect } from '../apoio/base';

test('aparelho novo abre um projeto que já existe, sem criar o "Meu projeto"', async ({ page, request }) => {
  const nome = `Tanque ${Date.now().toString(36)}`;
  const { id } = await (await request.post('/api/projetos', { data: { nome, dados: { cfg: {}, seq: 1, objs: [] } } })).json() as { id: string };
  const criados: string[] = [];
  page.on('request', r => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/projetos') criados.push(r.url()); });
  await page.goto('/montagem');
  await expect(page.getByTestId('indicador-salvamento')).toHaveAttribute('data-estado', 'salvo', { timeout: 15_000 });
  expect(criados).toEqual([]);
  await request.delete(`/api/projetos/${id}`);
});
