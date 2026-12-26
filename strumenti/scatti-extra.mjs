// node strumenti/scatti-extra.mjs <cartella>: copia d'emergenza, desktop e fogli
import { chromium } from '@playwright/test'; import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const dir = process.argv[2], U = process.env.URL_APP ?? 'http://localhost:5180/'; fs.mkdirSync(dir, { recursive: true });
const R = `${process.env.LOCALAPPDATA}/ms-playwright`, exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
const b = await chromium.launch({ executablePath: exe }), err = [];
const nuova = async (nome, w, h, offline) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome', offline }); const p = await c.newPage(); p.on('pageerror', (e) => err.push(`${nome}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && err.push(`${nome}: ${m.text()}`)); return p; };
const entra = async (p) => { await p.goto(`${U}?ora=2026-12-30T10:20`); await p.getByLabel('Codice del gruppo').fill('PROVA-2026'); await p.getByRole('button', { name: 'Entra' }).click(); await p.getByRole('button', { name: /^Antonio/ }).click(); await p.waitForSelector('.barra-nav'); await p.waitForTimeout(7500); };
await Promise.all([
  (async () => { const p = await nuova('emergenza', 390, 844, true); await p.goto(pathToFileURL(path.resolve('dist-emergenza/emergenza.html')).href); await p.waitForTimeout(800); await p.screenshot({ path: `${dir}/emergenza.png`, fullPage: true }); })(),
  (async () => { const p = await nuova('desktop', 1280, 850); await entra(p); await p.screenshot({ path: `${dir}/desktop.png` }); })(),
  (async () => { const p = await nuova('fogli', 390, 844); await entra(p); await p.evaluate(() => { location.hash = '#/itinerario'; }); await p.waitForTimeout(900);
    await p.getByRole('button', { name: 'Ritardo' }).click(); await p.waitForTimeout(700); await p.screenshot({ path: `${dir}/ritardo.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(600); await p.getByRole('button', { name: 'Aggiungi' }).first().click(); await p.waitForTimeout(700); await p.screenshot({ path: `${dir}/aggiungi.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(600); await p.locator('.tappa h3, .tappa button').nth(1).click(); await p.waitForTimeout(700); await p.screenshot({ path: `${dir}/dettaglio.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.evaluate(() => { location.hash = '#/altro'; }); await p.waitForTimeout(900); await p.screenshot({ path: `${dir}/altro.png` }); })(),
].map((x) => x.catch((e) => err.push('SCRIPT ' + e.message.slice(0, 350)))));
await b.close(); console.log(err.length ? [...new Set(err)].join('\n') : 'nessun errore');
