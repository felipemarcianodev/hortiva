import type { Locator, Page } from '@playwright/test';
import { expect } from './base';

/** Peça do JSON do protótipo: só o que os testes leem; o resto passa solto. */
export interface PecaJson { id: string; type: string; name?: string; x?: number; y?: number; z?: number; apoio?: string; apoioN?: number; [campo: string]: any }
export interface ProjetoJson { cfg: Record<string, number>; seq: number; objs: PecaJson[]; quotes?: unknown; sel?: string }
export interface Ponto { x: number; y: number }
export type Vista = '3D' | 'De cima' | 'De frente' | 'Peça';

interface GanchoNaPagina {
  projeto(): ProjetoJson | null;
  avisos(): string[];
  pontoNaTela(p: [number, number, number]): Ponto | null;
  pecaNaTela(id: string, onde?: 'topo' | 'centro'): Ponto | null;
  nivelNaTela(id: string, indice: number): Ponto | null;
  alcaNaTela(id: string, alca: 'a' | 'w' | 'b' | 'y'): Ponto | null;
}
declare global { interface Window { __hortivaE2E?: GanchoNaPagina } }

// ---------------------------------------------------------------- projetos de teste

/** Monta uma peça com os campos mínimos; o app completa o resto com os padrões do tipo ao carregar o projeto. */
export const peca = (id: string, type: string, extra: Record<string, unknown> = {}): PecaJson => ({ id, type, x: 0, y: 0, z: 0, ...extra });

/** Projeto no formato do protótipo, com o cômodo padrão de 300 x 200 x 260 cm. */
export const projeto = (...objs: PecaJson[]): ProjetoJson => ({ cfg: {}, seq: 100, objs });

// ---------------------------------------------------------------- abrir e ler o estado

/** Abre o simulador, cola o projeto no texto do painel, carrega e espera o servidor guardar. */
export async function abrirComProjeto(page: Page, p: ProjetoJson, vista: Vista = '3D'): Promise<void> {
  await page.goto('/montagem');
  await carregarTexto(page, p);
  await esperarSalvo(page);
  await mudarVista(page, vista);
}

/** Cola um projeto no texto do painel e clica em "Carregar o texto colado". */
export async function carregarTexto(page: Page, p: ProjetoJson): Promise<void> {
  const detalhes = page.locator('details.proj');
  // No celular o painel começa fechado, numa gaveta.
  await detalhes.waitFor({ state: 'attached' });
  const gaveta = page.getByTestId('gaveta');
  if (await gaveta.isVisible() && !(await detalhes.isVisible())) await gaveta.click();
  if (!(await detalhes.evaluate(d => (d as HTMLDetailsElement).open))) await detalhes.locator('summary').click();
  // Ao abrir a seção, o app lê as listas e o catálogo; quando chegam, o texto do projeto é reescrito (o JSON ganha os preços).
  // Se isso cair no meio do `fill`, o texto novo se junta ao antigo e o JSON fica inválido. Por isso confere o valor e repete.
  const texto = JSON.stringify(p);
  const area = page.locator('#json');
  await expect(async () => {
    await area.fill(texto);
    await expect(area).toHaveValue(texto, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await page.locator('#loadj').click();
  await expect(page.locator('#jmsg')).toHaveText('Projeto carregado.');
  await expect.poll(() => estado(page).then(e => e?.objs.length)).toBe(p.objs.length);
}

export async function mudarVista(page: Page, vista: Vista): Promise<void> {
  await page.locator('.views button', { hasText: new RegExp(`^${vista}$`) }).click();
  await esperarCamera(page);
}

/** Espera a câmera parar: trocar de vista ou escolher uma peça faz ela voar por uns 300 ms, e o ponto lido no meio do voo cai fora do lugar. */
export async function esperarCamera(page: Page): Promise<void> {
  await esperarQuadros(page, 3);
  let antes = '';
  await expect.poll(async () => {
    const agora = JSON.stringify(await page.evaluate(() => [[0, 0, 0], [150, 0, 100]].map(p => window.__hortivaE2E?.pontoNaTela(p as [number, number, number]) ?? null)),
      (_, v) => typeof v === 'number' ? Math.round(v * 2) / 2 : v);
    const parou = agora === antes;
    antes = agora;
    return parou;
  }, { intervals: [150] }).toBe(true);
}

/** Abre os grupos de peças do painel e toca no botão pedido (`[data-t=vaso]`, `#kitFiltroV`). */
export async function adicionarPeca(page: Page, botao: string): Promise<void> {
  await page.locator('details.add').evaluateAll(grupos => grupos.forEach(g => { (g as HTMLDetailsElement).open = true; }));
  await page.locator(`.add ${botao}`).click();
}

export const indicador = (page: Page): Locator => page.getByTestId('indicador-salvamento');

export async function esperarSalvo(page: Page): Promise<void> {
  await expect(indicador(page)).toHaveAttribute('data-estado', 'salvo', { timeout: 15_000 });
}

/** Deixa passar alguns quadros de animação (a cena só desenha a cada quadro). */
export async function esperarQuadros(page: Page, n = 3): Promise<void> {
  await page.evaluate(total => new Promise<void>(ok => {
    let i = 0;
    const passo = (): void => { if (++i >= total) ok(); else requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  }), n);
}

/** Projeto que a cena está mostrando (via gancho de teste). */
export const estado = (page: Page): Promise<ProjetoJson | null> => page.evaluate(() => window.__hortivaE2E?.projeto() ?? null);

export async function pecaDe(page: Page, id: string): Promise<PecaJson> {
  const e = await estado(page);
  const o = e?.objs.find(x => x.id === id);
  if (!o) throw new Error(`Peça ${id} não está no projeto.`);
  return o;
}

export const avisos = (page: Page): Promise<string[]> => page.evaluate(() => window.__hortivaE2E?.avisos() ?? []);

// ---------------------------------------------------------------- pontos da tela

async function pontoOuErro(page: Page, descricao: string, ler: () => Promise<Ponto | null>): Promise<Ponto> {
  const p = await ler();
  if (!p) throw new Error(`Sem ponto de tela para ${descricao}.`);
  return p;
}

export const pontoDaPeca = (page: Page, id: string, onde: 'topo' | 'centro' = 'topo'): Promise<Ponto> =>
  pontoOuErro(page, `a peça ${id}`, () => page.evaluate(([i, o]) => window.__hortivaE2E?.pecaNaTela(i, o as 'topo' | 'centro') ?? null, [id, onde] as const));

/** Ponto da peça depois que a câmera para de se mexer (o voo até a peça tocada dura 300 ms). */
export async function pontoDaPecaParada(page: Page, id: string): Promise<Ponto> {
  let antes: Ponto | null = null;
  await expect.poll(async () => {
    const p = await pontoDaPeca(page, id), parou = !!antes && Math.hypot(p.x - antes.x, p.y - antes.y) < 0.5;
    antes = p;
    return parou;
  }, { intervals: [150] }).toBe(true);
  return antes!;
}

export const pontoDoNivel = (page: Page, id: string, nivel: number): Promise<Ponto> =>
  pontoOuErro(page, `o andar ${nivel} de ${id}`, () => page.evaluate(([i, n]) => window.__hortivaE2E?.nivelNaTela(i as string, n as number) ?? null, [id, nivel] as const));

export const pontoDaAlca = (page: Page, id: string, alca: 'a' | 'w' | 'b' | 'y'): Promise<Ponto> =>
  pontoOuErro(page, `a alça ${alca} de ${id}`, () => page.evaluate(([i, a]) => window.__hortivaE2E?.alcaNaTela(i as string, a as 'a' | 'w' | 'b' | 'y') ?? null, [id, alca] as const));

/** Ponto da tela de um ponto do cômodo, em cm: [x ao longo da parede do fundo, altura, z para a frente]. */
export const pontoNoComodo = (page: Page, p: [number, number, number]): Promise<Ponto> =>
  pontoOuErro(page, `o ponto ${p.join(', ')}`, () => page.evaluate(q => window.__hortivaE2E?.pontoNaTela(q) ?? null, p));

// ---------------------------------------------------------------- gestos

/**
 * Arrasta com o mouse de um ponto a outro. O primeiro passo é curto e seguido de uma pausa: o app só fixa a referência do
 * arraste de peças de parede no primeiro movimento que ele processa, e sem a pausa esse movimento seria o último.
 */
export async function arrastar(page: Page, de: Ponto, para: Ponto): Promise<void> {
  await page.mouse.move(de.x, de.y);
  await page.mouse.down();
  await page.mouse.move(de.x + 8, de.y + 8, { steps: 2 });
  await esperarQuadros(page, 3);
  await page.mouse.move(para.x, para.y, { steps: 12 });
  await esperarQuadros(page, 3);
  await page.mouse.up();
  await esperarQuadros(page, 12);
}

export const clicarNaCena = (page: Page, p: Ponto): Promise<void> => page.mouse.click(p.x, p.y);

// ---------------------------------------------------------------- menus de contexto

export const menu = (page: Page): Locator => page.getByTestId('menu-contexto');

/** Espera o menu abrir e passar da trava de 180 ms que ignora o clique que o abriu. */
async function esperarMenu(page: Page): Promise<void> {
  await expect(menu(page)).toBeVisible();
  await page.waitForTimeout(260);
}

export async function abrirMenuComMouse(page: Page, p: Ponto): Promise<void> {
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await esperarMenu(page);
}

/** Dedo segurado sobre o ponto (toque longo de 550 ms do app). Exige `test.use({ hasTouch: true })`. */
export async function segurarComToque(page: Page, p: Ponto, ms = 750): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await cdp.detach();
  }
}

/**
 * Toque curto: touchStart e touchEnd em seguida, sem pausa nem outra chamada no meio. O app abre o menu se o dedo ficar
 * 550 ms embaixo (e o Chromium dispara o `contextmenu` do toque longo por volta de 500 ms); com um `waitForTimeout` entre os
 * dois eventos, uma máquina carregada podia estourar esse prazo e o toque "curto" virava longo.
 */
export async function tocarComToque(page: Page, p: Ponto): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await cdp.detach();
  }
}

/**
 * Arraste com o dedo, em passos, de `de` até `para`. Exige `test.use({ hasTouch: true })`. O toque e o primeiro passo vão
 * juntos, e o passo já passa do limite do app (10 px): numa máquina lenta, a espera entre os dois virava dedo segurado e abria o menu.
 */
export async function arrastarComToque(page: Page, de: Ponto, para: Ponto, passos = 8): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  try {
    const dist = Math.hypot(para.x - de.x, para.y - de.y), k = Math.min(1, 14 / dist);
    await Promise.all([
      cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: de.x, y: de.y }] }),
      cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: de.x + (para.x - de.x) * k, y: de.y + (para.y - de.y) * k }] }),
    ]);
    for (let i = Math.floor(k * passos) + 1; i <= passos; i++) {
      const x = de.x + (para.x - de.x) * i / passos, y = de.y + (para.y - de.y) * i / passos;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await cdp.detach();
  }
}

export async function abrirMenuComToque(page: Page, p: Ponto): Promise<void> {
  await segurarComToque(page, p);
  await esperarMenu(page);
}

export const itemDoMenu = (page: Page, acao: string): Locator => menu(page).locator(`button[data-c="${acao}"]`);

/** Escolhe um item do menu de contexto pelo código da ação (`data-c`). Se o item abrir um submenu, escolha o próximo em seguida. */
export async function escolherNoMenu(page: Page, acao: string): Promise<void> {
  await itemDoMenu(page, acao).click();
}
