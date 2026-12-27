// Un telefono ha gia' l'app, sul sito arriva una versione nuova: deve passarci da solo. Tutto in locale.
// Uso: node strumenti/prova-aggiornamento.mjs <cartella con una compilazione di prova>
import { chromium } from '@playwright/test';
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const D = path.resolve(process.argv[2]); let nuova = false;
const tipi = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const s = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(D, u);
  if (!f.startsWith(D) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  let b = fs.readFileSync(f);
  if (nuova && u === '/index.html') b = String(b).replace('<head>', '<head><meta name="versione" content="nuova">');
  if (nuova && u === '/sw.js') { const t = String(b), n = t.replace(/"revision":"[0-9a-f]{32}"(?=,"url":"index\.html")/, '"revision":"nuova"'); if (n === t) throw new Error('revisione di index.html non trovata'); b = n; }
  r.writeHead(200, { 'content-type': tipi[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'max-age=0, must-revalidate' }).end(b);
}); await new Promise((k) => s.listen(0, '127.0.0.1', k)); const U = `http://127.0.0.1:${s.address().port}/`;
const R = `${process.env.LOCALAPPDATA}/ms-playwright`, exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
const b = await chromium.launch({ executablePath: exe }); let no = 0;
const versione = (p) => p.evaluate(() => document.querySelector('meta[name=versione]')?.content ?? 'vecchia').catch(() => '...');
const aspetta = async (p, v, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await versione(p) === v) return Date.now() - t; await p.waitForTimeout(150); } return -1; };
const ok = (n, v) => { if (!v) no++; console.log(v ? 'OK  ' : 'NO  ', n); };
for (const caso of ['riapre l’app dal link', 'torna sull’app rimasta aperta']) {
  nuova = false; const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await c.addInitScript(() => localStorage.setItem('puglia-apertura', '1'));
  let p = await c.newPage(); await p.goto(U); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500); await p.reload(); await p.waitForTimeout(800);
  ok(`${caso}: parte dalla vecchia`, await versione(p) === 'vecchia' && await p.evaluate(() => !!navigator.serviceWorker.controller));
  nuova = true;
  if (caso.startsWith('riapre')) { await p.close(); p = await c.newPage(); await p.goto(U); } else await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const t = await aspetta(p, 'nuova', 15000); ok(`${caso}: passa da sola alla nuova${t < 0 ? '' : ` in ${(t / 1000).toFixed(1)} s`}`, t >= 0);
  await p.waitForTimeout(2500); ok(`${caso}: resta sulla nuova`, await versione(p) === 'nuova'); await c.close();
}
await b.close(); s.close(); process.exit(no ? 1 : 0);
