import { test, expect } from '../apoio/base';
import { abrirComProjeto, adicionarPeca, arrastar, mudarVista, pecaDe, peca, pontoNoComodo, projeto } from '../apoio/cena';

test.describe('peças de dentro do aquário', () => {
  test('põe areia, planta e aquecedor no tanque de cimento pelo painel', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('t1', 'tanque', { name: 'Tanque', x: 60, z: 60, L: 50, W: 50, H: 50 })));
    await page.locator('details[data-grupo="Dentro do aquário"] > summary').click();
    for (const nome of ['Areia do fundo', 'Planta aquática', 'Aquecedor com termostato']) await page.getByRole('button', { name: nome, exact: true }).click();
    await expect(page.locator('#objs button[data-id]')).toHaveCount(4);
    const id = await page.locator('#objs button[data-id][aria-pressed=true]').getAttribute('data-id');
    await expect.poll(async () => (await pecaDe(page, id!))['em']).toBe('t1');
  });

  test('excluir o aquário leva junto o que está dentro dele', async ({ page }) => {
    await abrirComProjeto(page, projeto(peca('q1', 'aquario', { name: 'Aquário', x: 60, z: 60 }), peca('a1', 'tronco', { name: 'Tronco', em: 'q1' }), peca('v1', 'vaso', { name: 'Vaso', x: 10, z: 10 })));
    await page.locator('#objs button[data-id=q1]').click();
    await page.locator('.act.rodape button[data-m=del]').click();
    await expect(page.locator('#objs button[data-id]')).toHaveCount(1);
  });
});

test('põe o tanque sobre lajotas e muda os andares', async ({ page }) => {
  await abrirComProjeto(page, projeto(peca('t1', 'tanque', { name: 'Tanque', x: 60, z: 60, L: 50, W: 50, H: 50 })));
  await page.locator('#objs button[data-id=t1]').click();
  const controle = page.getByTestId('sobre-lajotas');
  await controle.getByRole('button', { name: 'Pôr sobre lajotas' }).click();
  await expect.poll(async () => (await pecaDe(page, 't1'))['y']).toBe(18);
  await controle.getByRole('spinbutton').fill('3');
  await controle.getByRole('button', { name: 'Mudar os andares' }).click();
  await expect.poll(async () => (await pecaDe(page, 't1'))['y']).toBe(27);
});

test('arrasta o balde do sifão pelo chão sem tirar o tubo do lugar', async ({ page }) => {
  await abrirComProjeto(page, projeto(peca('t1', 'tanque', { name: 'Tanque', x: 100, z: 60, L: 50, W: 50, H: 50 }),
    peca('s1', 'sifao', { name: 'Sifão', em: 't1', lado: 'livre', baldex: 60, baldez: 0 })));
  await page.locator('#objs button[data-id=s1]').click();
  await mudarVista(page, 'De cima');
  const antes = await pecaDe(page, 's1');
  await arrastar(page, await pontoNoComodo(page, [185, 10, 85]), await pontoNoComodo(page, [185, 10, 125]));
  await expect.poll(async () => (await pecaDe(page, 's1'))['baldez']).toBeGreaterThan(20);
  expect((await pecaDe(page, 's1'))['px']).toBe(antes['px']);
});

test('põe a bacia, troca o que vai dentro e só aceita areia com água', async ({ page }) => {
  await abrirComProjeto(page, projeto());
  await adicionarPeca(page, '[data-t="bacia"]');
  await expect(page.locator('#editor')).toContainText('Cabem uns 80 L até a borda');
  const conteudo = page.locator('#editor [data-k="conteudo"]'), id = (await page.locator('#objs button[data-id]').getAttribute('data-id'))!;
  await conteudo.selectOption('terra');
  await expect.poll(async () => (await pecaDe(page, id))['conteudo']).toBe('terra');
  await expect(page.locator('#editor [data-k="horta"]')).toBeVisible();
  await conteudo.selectOption('peixes');
  await expect(page.locator('#editor [data-k="horta"]')).toHaveCount(0);
  await adicionarPeca(page, '[data-t="areia"]');
  await expect(page.locator('#objs button[data-id]')).toHaveCount(2);
});
