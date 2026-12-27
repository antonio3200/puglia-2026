// Prova programma, schede e guida: SRV=... URL_APP=... node strumenti/prova-programma.mjs <cartella> [larghezza] [ora]
import { chromium } from '@playwright/test'; import fs from 'node:fs';
const dir = process.argv[2], W = +(process.argv[3] ?? 390), ora = process.argv[4] ?? '2026-12-26T18:00', U = process.env.URL_APP;
const R = `${process.env.LOCALAPPDATA}/ms-playwright`, exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
const b = await chromium.launch({ executablePath: exe }), c = await b.newContext({ viewport: { width: W, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' });
await c.addInitScript(() => localStorage.setItem('puglia-apertura', '1'));
const p = await c.newPage(), err = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => m.type() === 'error' && err.push(m.text().slice(0, 160)));
let falliti = 0; const ok = (t, v) => { if (!v) falliti++; console.log(v ? 'OK  ' : 'NO  ', t); }, foto = (n) => p.screenshot({ path: `${dir}/${W}-${n}.png` });
const largo = async (n) => ok(`${n}: niente fuori schermo`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
try {
  await p.goto(`${U}?ora=${ora}`); await p.getByRole('button', { name: /^Antonio/ }).click(); await p.waitForTimeout(1600); await p.keyboard.press('Escape');
  const avanti = p.locator('button.btn-primario', { hasText: /Entra|Avanti|Comincia/ }); if (!(await p.locator('.barra-nav').count()) && await avanti.count()) await avanti.first().click();
  await p.locator('.viaggio-scheda').first().waitFor(); await p.waitForTimeout(5200); await foto('1-oggi'); await largo('Oggi');
  ok('tre giorni in Oggi', (await p.locator('.viaggio-scheda').count()) === 3);
  const y = await p.locator('.viaggio-scheda').first().evaluate((e) => e.getBoundingClientRect().top); if (ora < '2026-12-29') ok(`programma visibile senza scorrere (y ${Math.round(y)})`, y < 700);
  await p.locator('.viaggio-scheda').nth(1).click(); await p.waitForTimeout(1900); ok('la scheda apre il giorno giusto', (await p.locator('.giorni [aria-selected=true] b').innerText()) === '30'); await foto('2-programma'); await largo('Programma');
  await p.evaluate(() => scrollTo(0, 500)); await p.waitForTimeout(1900); await foto('3-programma-giu');
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /^\d+ da vedere/ }).first().click(); await p.waitForTimeout(90); await foto('4a-apertura'); await p.waitForTimeout(700); await foto('4-tappa');
  ok('scheda aperta con le soste', (await p.locator('.sosta').count()) === 6); const f = p.locator('.foglio-corpo'); await f.evaluate((e) => e.querySelector('.percorso').scrollIntoView()); await p.waitForTimeout(300); await foto('5-soste');
  for (const x of await p.getByRole('button', { name: 'Visto', exact: true }).all()) await x.click(); await p.waitForTimeout(250); ok('sei soste viste', (await p.locator('.sosta[data-visto=true]').count()) === 6); await f.evaluate((e) => e.querySelector('.percorso-testa').scrollIntoView()); await p.waitForTimeout(500); await foto('6-visto');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500); ok('il programma ricorda le soste viste', await p.getByRole('button', { name: 'Visti 6 su 6' }).count() === 1);
  await p.evaluate(() => { const e = document.querySelector('.vt-giorno'), t = (x) => new Touch({ identifier: 1, target: e, clientX: x, clientY: 300 }); e.dispatchEvent(new TouchEvent('touchstart', { touches: [t(300)], changedTouches: [t(300)], bubbles: true })); e.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(120)], bubbles: true })); });
  await p.waitForTimeout(900); ok('col dito si passa al 31', (await p.locator('.giorni [aria-selected=true] b').innerText()) === '31');
  await p.getByRole('button', { name: 'Riordina' }).click(); await p.waitForTimeout(700); ok('riordino attivo', (await p.locator('.tappa-frecce').count()) > 2); await foto('7-riordina'); await p.getByRole('button', { name: /Ho finito/ }).click(); ok('riordino chiuso', !(await p.locator('.tappa-frecce').count()));
  await p.evaluate(() => { location.hash = '#/oggi'; }); await p.waitForTimeout(600); await p.getByRole('button', { name: 'Come funziona' }).click(); await p.waitForTimeout(900); await foto('8-come-funziona'); await largo('Come funziona');
  for (const n of [1, 2, 3]) { await p.getByRole('button', { name: 'Avanti', exact: true }).click(); await p.waitForTimeout(1000); await foto(`9-passo-${n + 1}`); }
  await p.getByRole('heading', { name: 'Il widget' }).evaluate((e) => e.scrollIntoView()); await p.waitForTimeout(300); await foto('10-widget'); await p.getByRole('button', { name: /Metti il mio sulla Home/ }).click(); await p.waitForTimeout(500); await p.getByRole('button', { name: /Prepara il mio/ }).click(); await p.waitForTimeout(900); ok('istruzioni del widget', await p.getByRole('button', { name: 'Copia', exact: true }).count() === 1); await foto('11-prepara-widget');
  await p.keyboard.press('Escape'); await p.emulateMedia({ colorScheme: 'dark' }); await p.evaluate(() => { location.hash = '#/mappa'; }); await p.waitForTimeout(2600); await foto('12-mappa-notte'); await p.evaluate(() => { location.hash = '#/itinerario'; }); await p.waitForTimeout(1900); await foto('13-programma-notte');
  ok('nessun errore: ' + err.slice(0, 2).join(' | '), !err.length);
} catch (e) { falliti++; console.log('NO  ', String(e).slice(0, 300)); await foto('errore'); }
await b.close(); console.log(falliti ? `falliti ${falliti}` : 'tutto bene'); process.exit(falliti ? 1 : 0);
