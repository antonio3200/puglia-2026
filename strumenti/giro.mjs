// Registra un giro dell'app con dati finti sul server di prova: node strumenti/giro.mjs <cartella>
import { chromium } from '@playwright/test'; import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
const dir = process.argv[2], U = process.env.URL_APP, SRV = process.env.SRV; fs.mkdirSync(dir, { recursive: true });
const R = `${process.env.LOCALAPPDATA}/ms-playwright`, exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
await fetch(`${SRV}/__reset`, { method: 'POST' });
const b = await chromium.launch({ executablePath: exe }), base = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' };
const apri = async (c, chi) => { await c.addInitScript(() => localStorage.setItem('puglia-apertura', '1')); const p = await c.newPage(); p.setDefaultTimeout(8000); await p.goto(`${U}?ora=2026-12-29T14:40`); await p.getByRole('button', { name: new RegExp('^' + chi) }).waitFor(); return p; };
const dentro = async (p, chi) => { await p.getByRole('button', { name: new RegExp('^' + chi) }).click(); await p.waitForTimeout(1500); await p.keyboard.press('Escape'); if (!(await p.locator('.barra-nav').count())) await p.locator('button.btn-primario').first().click(); await p.waitForSelector('.barra-nav'); };
const vai = async (p, h, ms = 700) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(ms); };
const spesa = async (p, imp, nome, lento = 0) => { await vai(p, 'spese'); await p.locator('.btn-pollice').click(); await p.waitForTimeout(400 + lento); await p.getByLabel('Importo in euro').pressSequentially(imp, { delay: lento ? 120 : 0 }); await p.getByLabel('Per cosa').pressSequentially(nome, { delay: lento ? 60 : 0 }); await p.waitForTimeout(lento); if (lento) await scatta(p, 'nuova-spesa'); await p.locator('.foglio-azioni .btn-primario').click(); await p.waitForTimeout(700); };
let n = 0; const scatta = (p, nome) => p.screenshot({ path: path.join(dir, `${String(++n).padStart(2, '0')}-${nome}.png`) });
// dati finti messi dagli altri
const altri = await b.newContext(base);
try {
  const g = await apri(altri, 'Giulio'); await dentro(g, 'Giulio'); await spesa(g, '118,40', 'Pieno'); await spesa(g, '18,10', 'Pedaggio');
  const png = await sharp({ create: { width: 700, height: 1000, channels: 3, background: '#f6efe0' } }).composite([{ input: Buffer.from('<svg width="700" height="1000"><text x="60" y="140" font-size="54" font-family="Arial" fill="#0b1a33">Biglietto di prova</text><g fill="#0b1a33">' + Array.from({ length: 196 }, (_, i) => ((i * 7919 + (i >> 2) * 31) % 5 < 2 ? `<rect x="${140 + (i % 14) * 30}" y="${320 + Math.floor(i / 14) * 30}" width="30" height="30"/>` : '')).join('') + '</g></svg>') }]).png().toBuffer();
  const f = path.join(dir, 'biglietto.png'); fs.writeFileSync(f, png);
  await vai(g, 'biglietti'); await g.locator('.pagina button', { hasText: /Aggiungi|Carica/ }).first().click(); await g.locator('.foglio input[type=file]').first().setInputFiles(f); await g.locator('.foglio').getByLabel('Nome', { exact: true }).fill('Castello di Barletta'); await g.locator('.foglio').getByText('Tutto il gruppo', { exact: true }).click(); await g.locator('.foglio-azioni .btn-primario').click(); await g.waitForTimeout(1500); fs.rmSync(f);
  // il giro, visto da Antonio
  const c = await b.newContext({ ...base, deviceScaleFactor: 1, recordVideo: { dir, size: { width: 390, height: 844 } } }), t0 = Date.now(), p = await apri(c, 'Antonio'); await p.waitForTimeout(1200); await scatta(p, 'scegli-il-nome'); await dentro(p, 'Antonio');
  const ferma = (ms) => p.waitForTimeout(ms), scorri = async (y) => { await p.evaluate((q) => scrollTo({ top: q, behavior: 'smooth' }), y); await p.waitForTimeout(1100); };
  await vai(p, 'oggi', 6500); await scatta(p, 'oggi'); await scorri(500); await ferma(900);
  await vai(p, 'itinerario', 1800); await scorri(0); await scatta(p, 'programma'); await scorri(450);
  await scorri(0); await p.locator('.giorni button').nth(1).click(); await ferma(1500); await scorri(330); await p.locator('.tappa', { hasText: 'Polignano a Mare' }).getByRole('button', { name: /da vedere/ }).click(); await ferma(1900); await scatta(p, 'tappa');
  for (const q of [420, 900, 1500]) { await p.locator('.foglio-corpo').evaluate((e, y) => e.scrollTo({ top: y, behavior: 'smooth' }), q); await ferma(1100); } await scatta(p, 'cosa-vedere');
  await p.locator('.foglio-corpo').evaluate((e) => e.scrollTo({ top: 380, behavior: 'smooth' })); await ferma(800); for (const x of (await p.getByRole('button', { name: 'Visto', exact: true }).all()).slice(0, 2)) { await x.evaluate((e) => e.click()); await ferma(700); }
  await p.keyboard.press('Escape'); await ferma(500);
  await p.getByRole('button', { name: 'Ritardo', exact: true }).evaluate((e) => e.click()); await ferma(1500); await scatta(p, 'siamo-in-ritardo'); await p.locator('.foglio .btn-primario').click(); await ferma(1500);
  await spesa(p, '96,00', 'Pranzo a Trani', 700); await ferma(1200); await scorri(0); await scatta(p, 'spese'); await scorri(420); await ferma(1200); await scatta(p, 'chi-deve-a-chi');
  await vai(p, 'mappa', 2200); await scorri(0); await scatta(p, 'mappa');
  await vai(p, 'biglietti', 1800); await scatta(p, 'biglietti');
  await vai(p, 'prenotazioni', 1800); await scatta(p, 'prenotazioni');
  await vai(p, 'auto', 1800); await scatta(p, 'auto');
  await vai(p, 'altro', 1800); await scatta(p, 'altro');
  await vai(p, 'guida', 1500); await scatta(p, 'come-funziona'); for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Avanti', exact: true }).click(); await ferma(1600); } await p.getByRole('heading', { name: 'Il widget' }).evaluate((e) => e.scrollIntoView({ behavior: 'smooth' })); await ferma(1500); await scatta(p, 'widget'); await vai(p, 'oggi', 1500);
  const v = p.video(); await c.close(); await v.saveAs(path.join(dir, 'giro.webm')); console.log('durata', Math.round((Date.now() - t0) / 1000), 's, schermate', n);
} catch (e) { console.log('ERRORE', e.message.slice(0, 400)); }
await b.close();
