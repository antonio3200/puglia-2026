// Prova con due telefoni sulla build vera e sul server di sviluppo. node strumenti/prova-telefoni.mjs <cartella>
import { chromium } from '@playwright/test'; import sharp from 'sharp'; import fs from 'fs'; import path from 'path';
const dir = process.argv[2], U = process.env.URL_APP ?? 'http://localhost:4173/', SRV = process.env.SRV ?? 'http://127.0.0.1:54999'; fs.mkdirSync(dir, { recursive: true });
const R = `${process.env.LOCALAPPDATA}/ms-playwright`, exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
const b = await chromium.launch({ executablePath: exe }), err = [], esiti = [];
const ok = (nome, v, extra = '') => { esiti.push(v); console.log(`${v ? 'OK ' : 'NO '} ${nome} ${extra}`); };
const CODICE = process.env.ONLINE ? fs.readFileSync('privato/online/codice-gruppo.txt', 'utf8').trim() : 'PROVA-2026', LENTO = process.env.ONLINE ? 2 : 1; // ONLINE=1: server vero, alla fine elimina i dati di prova
if (process.env.ONLINE && process.env.GRUPPO_VUOTO !== 'si') { console.log('Alla fine cancella i dati del viaggio: solo con il gruppo vuoto (GRUPPO_VUOTO=si)'); process.exit(1); }
if (!process.env.ONLINE) await fetch(`${SRV}/__reset`, { method: 'POST' });
const telefono = async (nome) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' }); await c.addInitScript(() => localStorage.setItem('puglia-apertura', '1')); const p = await c.newPage(); p.on('pageerror', (e) => err.push(`${nome}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET|Failed to fetch|Failed to load resource/.test(m.text()) && err.push(`${nome}: ${m.text()}`)); p.setDefaultTimeout(9000); return { nome, c, p }; };
const vai = async (t, h) => { await t.p.evaluate((x) => { location.hash = '#/' + x; }, h); await t.p.waitForTimeout(500); };
const entra = async (t, chi) => { const { p } = t; await p.goto(`${U}?ora=2026-12-29T14:40`); await p.getByRole('button', { name: new RegExp('^' + chi) }).click(); await p.waitForTimeout(1500 * LENTO); await p.screenshot({ path: `${dir}/scelto-${chi}.png` });
  ok(`${chi}: nessun codice`, !(await p.getByText(/codice personale/i).count()));
  if (!(await p.locator('.barra-nav').count())) await p.locator('button.btn-primario').first().click(); await p.waitForSelector('.barra-nav'); };
const spesa = async (t, imp, nome) => { await vai(t, 'spese'); await t.p.locator('.btn-pollice').click(); await t.p.getByLabel('Importo in euro').fill(imp); await t.p.getByLabel('Per cosa').fill(nome); await t.p.locator('.foglio-azioni .btn-primario').click(); await t.p.waitForTimeout(700); };
const conta = (t, testo) => t.p.locator('.pagina').getByText(testo, { exact: true }).count();
try {
  const A = await telefono('A'), B = await telefono('B');
  const A2 = await telefono('A2'); await A.p.goto(U); await A.p.getByText('Chi sei?').waitFor(); ok('dal link corto si vedono subito i sei nomi', (await A.p.locator('.chi-sei button').count()) === 6 && !(await A.p.locator('input').count())); await A.p.screenshot({ path: `${dir}/ingresso.png` });
  const premi = async (n) => { await A2.p.getByRole('button', { name: n }).click(); await A2.p.getByText('Chi sei?').waitFor(); };
  await A2.p.goto(U); await A2.p.getByRole('button', { name: /^Filippo/ }).click(); await A2.p.getByText('Nome scelto: Filippo').waitFor(); await A2.p.screenshot({ path: `${dir}/nome-sbagliato.png` }); await premi('Non sono io'); ok('nome sbagliato: si torna alla scelta', true);
  await A2.p.getByRole('button', { name: /^Filippo/ }).click(); await A2.p.waitForSelector('.barra-nav'); await vai(A2, 'impostazioni'); await A2.p.screenshot({ path: `${dir}/impostazioni.png` }); await premi(/Non sono Filippo/); ok('cambio nome anche dalle impostazioni', true);
  await entra(A2, 'Antonio'); ok('stesso nome da un altro telefono', true); await A2.c.close();
  await entra(A, 'Antonio'); await entra(B, 'Giulio'); ok('entrano Antonio e Giulio', true);
  await spesa(A, '30', 'Taralli'); await vai(B, 'spese'); await B.p.waitForTimeout(2500); ok('la spesa di A arriva a B', (await conta(B, 'Taralli')) === 1);
  // documenti
  const png = await sharp({ create: { width: 600, height: 400, channels: 3, background: '#cc8844' } }).png().toBuffer(), file = path.join(dir, 'finto.png'); fs.writeFileSync(file, png);
  for (const [n, chi] of [['Biglietto mio', 'Solo io'], ['Biglietto di tutti', 'Tutto il gruppo']]) { await vai(A, 'biglietti'); await A.p.locator('.pagina button', { hasText: /Aggiungi|Carica/ }).first().click(); await A.p.locator('.foglio input[type=file]').first().setInputFiles(file); await A.p.locator('.foglio').getByLabel('Nome', { exact: true }).fill(n); await A.p.locator('.foglio').getByText(chi, { exact: true }).click(); await A.p.locator('.foglio .btn-primario').click(); await A.p.waitForTimeout(1500 * LENTO); }
  await vai(B, 'biglietti'); await B.p.waitForTimeout(3000 * LENTO); ok('biglietto privato invisibile a B', (await conta(B, 'Biglietto mio')) === 0); ok('biglietto del gruppo visibile a B', (await conta(B, 'Biglietto di tutti')) === 1);
  // offline
  await Promise.all([A, B].map((t) => t.p.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready, null, { timeout: 15000 }))); await A.p.waitForTimeout(2500);
  for (const t of [A, B]) await t.c.setOffline(true);
  for (const t of [A, B]) { await t.p.reload(); await t.p.waitForSelector('.barra-nav'); } ok('riapertura senza rete', true);
  await Promise.all([spesa(A, '50', 'Offline di A'), spesa(B, '20', 'Offline di B')]);
  await vai(A, 'oggi'); await A.p.screenshot({ path: `${dir}/offline-oggi.png` }); ok('indicatore modifiche da inviare', /da inviare/i.test(await A.p.locator('body').innerText()));
  for (const [h, sel] of [['itinerario', '.tappa'], ['mappa', 'svg'], ['spese', '.saldo'], ['biglietti', '.riga']]) { await vai(A, h); ok(`offline: ${h}`, (await A.p.locator(`.pagina ${sel}`).count()) > 0); }
  await A.p.getByText('Biglietto mio').click(); await A.p.waitForTimeout(900); ok('offline: il biglietto si apre', await A.p.evaluate(() => [...document.querySelectorAll('.foglio img, .foglio canvas, .foglio-corpo img')].some((i) => i.naturalWidth > 0 || i.width > 0))); await A.p.screenshot({ path: `${dir}/offline-biglietto.png` }); await A.p.keyboard.press('Escape');
  for (const t of [A, B]) await t.c.setOffline(false); await A.p.waitForTimeout(5000 * LENTO);
  for (const t of [A, B]) { await vai(t, 'spese'); ok(`${t.nome}: ogni spesa una volta sola`, (await conta(t, 'Offline di A')) === 1 && (await conta(t, 'Offline di B')) === 1 && (await conta(t, 'Taralli')) === 1); }
  ok('totale uguale sui due telefoni', (await A.p.locator('.pagina').innerText()).includes('100,00') && (await B.p.locator('.pagina').innerText()).includes('100,00')); await B.p.screenshot({ path: `${dir}/fine-spese-B.png` });
  // Fabiana non cambia le spese già fatte
const saldi = async () => { await vai(A, 'spese'); return JSON.stringify((await A.p.locator('.saldo').allInnerTexts()).filter((x) => !/Fabiana/.test(x))); };
  const cambia = async () => { await vai(A, 'impostazioni'); await A.p.getByRole('switch').first().click(); await A.p.waitForTimeout(1500 * LENTO); };
  const quanti = async (n) => { await B.p.waitForTimeout(1500 * LENTO); await vai(B, 'prenotazioni'); return new RegExp(`${n} persone`).test(await B.p.locator('.pagina').innerText()); };
  const prima = await saldi(); ok('si parte in 6', await quanti(6)); await vai(B, 'auto'); const auto = await B.p.locator('.pagina').innerText(); ok('Skoda Yeti e Toyota Yaris, 3 per auto', /Skoda Yeti\s+Antonio, Valentina, Giulio/.test(auto) && /Toyota Yaris\s+Filippo, Raffaella, Fabiana|Toyota Yaris\s+Fabiana, Raffaella, Filippo/.test(auto)); await B.p.screenshot({ path: `${dir}/auto-B.png` });
  await cambia(); ok('B passa a 5 persone', await quanti(5)); ok('togliere Fabiana non cambia i saldi', (await saldi()) === prima); await cambia(); ok('B torna a 6 persone', await quanti(6)); ok('rimetterla non cambia i saldi', (await saldi()) === prima);
  // spostando un'attività cambia la prossima
  await vai(A, 'itinerario'); await A.p.getByRole('button', { name: 'Ritardo', exact: true }).click(); await A.p.locator('.foglio .btn-primario').click(); await A.p.waitForTimeout(2500); await vai(B, 'oggi'); await B.p.waitForTimeout(800); ok('il ritardo sposta la prossima tappa su B', /16:00/.test(await B.p.locator('.widget').innerText()));
} catch (e) { err.push('SCRIPT ' + e.message.slice(0, 500)); for (const [i, c] of b.contexts().entries()) await c.pages()[0]?.screenshot({ path: `${dir}/errore-${i}.png` }).catch(() => {}); }
if (process.env.ONLINE) { const p = b.contexts().at(0).pages()[0]; await p.keyboard.press('Escape'); await p.evaluate(() => { location.hash = '#/impostazioni'; }); await p.waitForTimeout(800); await p.getByRole('button', { name: /Elimina i dati/ }).click(); await p.locator('.foglio input').fill(CODICE); await p.locator('.foglio .foglio-azioni .btn').last().click(); await p.waitForTimeout(4000); ok('dati di prova eliminati e uscita', (await p.getByText('Chi sei?').count()) > 0); }
await b.close(); console.log(err.length ? [...new Set(err)].join('\n') : 'console pulita'); console.log(`${esiti.filter(Boolean).length} su ${esiti.length}`);
