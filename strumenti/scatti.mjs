// node strumenti/scatti.mjs <cartella> [larghezza] [tema] [pagine,separate,da,virgole]
import { chromium } from '@playwright/test'; import fs from 'fs';
const [dir, w = '390', tema = 'notte', pag = 'oggi,itinerario,spese,mappa,altro'] = process.argv.slice(2);
const URL = process.env.URL_APP ?? 'http://localhost:5180/', ORA = process.env.ORA ?? '2026-12-29T14:40';
fs.mkdirSync(dir, { recursive: true });
const R = `${process.env.LOCALAPPDATA}/ms-playwright`; // usa il Chromium già installato, qualunque versione sia
const exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
const b = await chromium.launch({ executablePath: exe }), c = await b.newContext({ viewport: { width: +w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' });
const p = await c.newPage(), err = [];
p.on('pageerror', (e) => err.push('PAGINA ' + e.message)); p.on('console', (m) => m.type() === 'error' && err.push('CONSOLE ' + m.text()));
await p.addInitScript((t) => { localStorage.setItem('puglia-tema', t); }, tema);
await p.goto(`${URL}?ora=${ORA}`); await p.waitForTimeout(1500);
await p.screenshot({ path: `${dir}/accesso-${tema}-${w}.png` });
try {
  await p.getByLabel('Codice del gruppo').fill('PROVA-2026'); await p.getByRole('button', { name: 'Entra' }).click();
  await p.getByRole('button', { name: /^Antonio/ }).click(); await p.waitForSelector('.barra-nav', { timeout: 8000 });
  if (!process.env.VUOTA) for (const [imp, nome, chi] of [['50', 'Pranzo a Trani', 'Antonio'], ['20', 'Caffè e taralli', 'Valentina'], ['10', 'Parcheggio', 'Filippo']]) {
    await p.goto(`${URL}?ora=${ORA}#/spese`); await p.locator('.btn-pollice').click();
    await p.getByLabel('Importo in euro').fill(imp); await p.getByLabel('Per cosa').fill(nome);
    await p.getByRole('group', { name: 'Ha pagato' }).getByRole('button', { name: chi }).click();
    if (chi === 'Antonio') await p.screenshot({ path: `${dir}/modulo-spesa-${tema}-${w}.png` });
    await p.locator('.foglio-azioni .btn-primario').click(); await p.waitForTimeout(500);
  }
  await p.waitForTimeout(7200);
  for (const x of pag.split(',')) {
    await p.evaluate((h) => { location.hash = '#/' + h; }, x); await p.waitForTimeout(900);
    const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) err.push(`${x}: sborda di ${o}px`);
    await p.screenshot({ path: `${dir}/${x}-${tema}-${w}.png` }); await p.screenshot({ path: `${dir}/${x}-${tema}-${w}-intera.png`, fullPage: true });
  }
} catch (e) { err.push('SCRIPT ' + e.message.slice(0, 400)); await p.screenshot({ path: `${dir}/errore.png` }); }
await b.close(); console.log(err.length ? [...new Set(err)].join('\n') : 'nessun errore');
