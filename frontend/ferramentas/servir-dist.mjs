// Serve o build de produção (dist/hortiva-web/browser) com volta ao index.html nas rotas do Angular,
// para testar o service worker em http://localhost. O /api vai para a API (API_URL, padrão http://localhost:5140);
// sem API no ar, o app se comporta como sem rede. Uso: node ferramentas/servir-dist.mjs [porta]
import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../dist/hortiva-web/browser/', import.meta.url));
const porta = +(process.argv[2] ?? 4300);
const api = new URL(process.env.API_URL ?? 'http://localhost:5140');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

createServer(async (req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (caminho.startsWith('/api')) {
    const p = request({ host: api.hostname, port: api.port, path: req.url, method: req.method, headers: { ...req.headers, host: api.host } }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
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
}).listen(porta, () => console.log(`Hortiva (dist) em http://localhost:${porta}`));
