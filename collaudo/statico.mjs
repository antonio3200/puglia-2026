// Server statico minimo per le build di collaudo: node collaudo/statico.mjs <cartella> <porta>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const [radice, porta] = process.argv.slice(2);
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try {
    const dati = await readFile(join(radice, normalize(p).replace(/^([\\/]|\.\.)+/, '')));
    r.writeHead(200, { 'content-type': TIPI[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(dati);
  } catch { r.writeHead(404); r.end('non trovato'); }
}).listen(+porta, '127.0.0.1', () => console.log('pronto', porta));
