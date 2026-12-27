// Abre o build de produção num navegador sem janela, sem Docker, sem API e com um login de mentira, para conferir a tela
// com fotos e pelo estado da cena. Não substitui a suíte de ponta a ponta. Antes de usar: npm run build.
// Uso (ver a skill conferir-na-tela):
//   import { abrirTela } from '<repositório>/frontend/ferramentas/tela.mjs';
//   const { p, estado, fechar } = await abrirTela({ projeto: { cfg: {}, seq: 1, objs: [] } });
//   await p.screenshot({ path: '...' }); await fechar();
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

export const CELULAR = { width: 390, height: 844 };
export const COMPUTADOR = { width: 1280, height: 800 };

/** Uma porta livre: a máquina roda outros projetos, e porta fixa colide. */
async function portaLivre() {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address();
  s.close();
  await once(s, 'close');
  return port;
}

const base64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');

async function loginDeMentira(p, origem) {
  const emissor = `${origem}/sso/realms/hortiva`, oidc = `${emissor}/protocol/openid-connect`;
  let nonce = '';
  await p.route('**/api/**', r => r.fulfill({ status: 404, json: { codigo: 'nao-encontrado', mensagem: 'Sem API nesta conferência.' } }));
  await p.route('**/sso/**', r => {
    const u = new URL(r.request().url()), pagina = script => r.fulfill({ contentType: 'text/html', body: `<script>${script}</script>` });
    if (u.pathname.endsWith('openid-configuration')) return r.fulfill({ json: { issuer: emissor, authorization_endpoint: `${oidc}/auth`, token_endpoint: `${oidc}/token` } });
    if (u.pathname.includes('3p-cookies')) return pagina(`parent.postMessage('supported','*')`);
    if (u.pathname.endsWith('/auth')) {
      nonce = u.searchParams.get('nonce');
      const volta = `${u.searchParams.get('redirect_uri')}#state=${u.searchParams.get('state')}&code=1&iss=${encodeURIComponent(emissor)}`;
      return pagina(`location.replace(${JSON.stringify(volta)})`);
    }
    const agora = Math.floor(Date.now() / 1000);
    const token = `${base64({ alg: 'none' })}.${base64({ sub: 'conferencia', name: 'Conferência', roles: [], nonce, iat: agora, exp: agora + 900, iss: emissor })}.x`;
    return r.fulfill({ json: { access_token: token, id_token: token, refresh_token: token, expires_in: 900 } });
  });
}

/** `tela`: CELULAR (padrão, com toque) ou COMPUTADOR. `projeto`: JSON do projeto; vale só na primeira abertura, para recarregar manter o que mudou. */
export async function abrirTela({ projeto = null, tela = CELULAR, rota = '/montagem' } = {}) {
  const porta = await portaLivre(), origem = `http://localhost:${porta}`;
  const servidor = spawn(process.execPath, [fileURLToPath(new URL('servir-dist.mjs', import.meta.url)), String(porta)], { stdio: ['ignore', 'pipe', 'inherit'] });
  const parar = () => { servidor.kill(); };
  process.once('exit', parar);
  await Promise.race([once(servidor.stdout, 'data'), once(servidor, 'exit').then(() => { throw new Error('O servidor do build não subiu. Rode npm run build antes.'); })]);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const toque = tela.width < 700;
  const c = await b.newContext({ viewport: tela, hasTouch: toque, isMobile: toque, serviceWorkers: 'block' });
  await c.addInitScript(o => {
    localStorage.setItem('hortiva-e2e', '1');
    if (o && !localStorage.getItem('hortiva-projeto')) localStorage.setItem('hortiva-projeto', JSON.stringify(o));
  }, projeto);
  const p = await c.newPage();
  p.on('pageerror', e => console.log('ERRO NA PÁGINA:', e.message));
  await loginDeMentira(p, origem);
  await p.goto(origem + rota);
  if (rota === '/montagem') await p.locator('canvas').waitFor();
  await p.waitForTimeout(900);
  return {
    p, c, origem,
    estado: () => p.evaluate(() => window.__hortivaE2E?.projeto() ?? null),
    avisos: () => p.evaluate(() => window.__hortivaE2E?.avisos() ?? []),
    fechar: async () => { await b.close(); parar(); },
  };
}
