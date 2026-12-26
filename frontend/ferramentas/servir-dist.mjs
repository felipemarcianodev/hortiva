// Serve o build de produção (dist/hortiva-web/browser) com volta ao index.html nas rotas do Angular,
// para testar o service worker em http://localhost. O /api vai para a API (API_URL, padrão http://localhost:5140)
// e o /sso para o Keycloak (KEYCLOAK_URL, padrão http://localhost:8290);
// sem API no ar, o app se comporta como sem rede. Só atende esta máquina; dentro de um container, HOST=0.0.0.0. Uso: node ferramentas/servir-dist.mjs [porta]
import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../dist/hortiva-web/browser/', import.meta.url));
const porta = +(process.argv[2] ?? 4300);
const api = new URL(process.env.API_URL ?? 'http://localhost:5140');
const keycloak = new URL(process.env.KEYCLOAK_URL ?? 'http://localhost:8290');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

createServer(async (req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const destino = /^\/api(\/|$)/.test(caminho) ? api : /^\/sso(\/|$)/.test(caminho) ? keycloak : null;
  if (destino) {
    const p = request({ host: destino.hostname, port: destino.port, path: req.url, method: req.method, headers: { ...req.headers, host: destino.host, 'x-forwarded-host': req.headers.host, 'x-forwarded-proto': 'http' } }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    p.on('error', () => { res.writeHead(502); res.end(); });
    req.pipe(p);
    return;
  }
  const arquivo = join(raiz, normalize(caminho).replace(/^(\.\.[/\\])+/, ''));
  let corpo, tipo;
  try { corpo = await readFile(arquivo); tipo = tipos[extname(arquivo)] ?? 'application/octet-stream'; }
  catch { corpo = await readFile(join(raiz, 'index.html')); tipo = tipos['.html']; }
  res.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-cache' });
  res.end(corpo);
}).listen(porta, process.env.HOST ?? '127.0.0.1', () => console.log(`Hortiva (dist) em http://localhost:${porta}`));
