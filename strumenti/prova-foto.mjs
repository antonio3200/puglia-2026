// Installa l'app, toglie la rete e controlla che tutte le foto delle soste si vedano. Solo contro il server di prova.
// Uso: URL_APP=http://127.0.0.1:4193/ node strumenti/prova-foto.mjs <cartella>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const D = process.argv[2], U = process.env.URL_APP; if (!/127\.0\.0\.1|localhost/.test(U ?? '')) throw new Error('solo in locale');
fs.mkdirSync(D, { recursive: true });
const R = `${process.env.LOCALAPPDATA}/ms-playwright`, exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
const b = await chromium.launch({ executablePath: exe }), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' });
await c.addInitScript(() => localStorage.setItem('puglia-apertura', '1'));
const p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message));
let no = 0; const ok = (n, v) => { if (!v) no++; console.log(v ? 'OK  ' : 'NO  ', n); };
await p.goto(U); await p.getByRole('button', { name: /^Antonio/ }).click(); await p.waitForSelector('.barra-nav');
await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(2500); await c.setOffline(true); await p.reload(); await p.waitForSelector('.barra-nav');
let viste = 0, rotte = 0;
for (const [i, g] of ['29', '30', '31'].entries()) {
  await p.evaluate(() => { location.hash = '#/itinerario'; }); await p.waitForTimeout(700);
  await p.getByRole('tab').nth(i).click(); await p.waitForTimeout(700);
  const n = await p.getByRole('button', { name: /da vedere/ }).count();
  for (let k = 0; k < n; k++) {
    await p.getByRole('button', { name: /da vedere/ }).nth(k).click(); await p.waitForSelector('.sosta'); await p.waitForTimeout(500);
    const foto = p.locator('.sosta-foto img'), q = await foto.count();
    for (let j = 0; j < q; j++) { await foto.nth(j).scrollIntoViewIfNeeded(); await foto.nth(j).evaluate((e) => e.complete || new Promise((s) => { e.onload = e.onerror = s; })); if (await foto.nth(j).evaluate((e) => e.naturalWidth > 0)) viste++; else rotte++; }
    if (k < 2) { await p.locator('.sosta').nth(1).evaluate((e) => e.scrollIntoView()); await p.waitForTimeout(250); await p.screenshot({ path: `${D}/${g}-${k}.png` }); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(450);
  }
}
ok(`${viste} foto visibili senza rete`, viste === 34 && !rotte); ok('niente fuori schermo', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); ok(`nessun errore ${err.slice(0, 2)}`, !err.length);
await b.close(); process.exit(no ? 1 : 0);
