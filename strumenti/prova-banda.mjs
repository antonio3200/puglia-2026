// Quattro telefoni finti, più uno da casa: tagliando, suono, consegna, concerto. Solo contro il server di prova.
// Uso: SRV=http://127.0.0.1:55001 URL_APP=http://127.0.0.1:4193/ node strumenti/prova-banda.mjs <cartella>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const D = process.argv[2], SRV = process.env.SRV, URL_APP = process.env.URL_APP;
if (!/127\.0\.0\.1|localhost/.test(SRV ?? '') || !/127\.0\.0\.1|localhost/.test(URL_APP ?? '')) throw new Error('solo in locale');
fs.mkdirSync(D, { recursive: true });
await fetch(`${SRV}/__reset`, { method: 'POST' });
const R = `${process.env.LOCALAPPDATA}/ms-playwright`, exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
const b = await chromium.launch({ executablePath: exe, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const errori = [], ok = (n, v) => console.log(v ? 'ok  ' : 'NO  ', n);
const apri = async (nome, i) => {
  const c = await b.newContext({ viewport: { width: i % 2 ? 390 : 360, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome', permissions: ['microphone'], colorScheme: i % 2 ? 'dark' : 'light', serviceWorkers: 'block', acceptDownloads: true });
  await c.addInitScript(() => localStorage.setItem('puglia-apertura', '1'));
  const p = await c.newPage();
  p.on('pageerror', (e) => errori.push(`${nome}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && errori.push(`${nome}: ${m.text()}`));
  await p.goto(`${URL_APP}?ora=2026-12-31T14:40`); await p.getByRole('button', { name: nome }).click(); await p.waitForTimeout(2600);
  await p.evaluate(() => { location.hash = '#/banda'; }); await p.waitForSelector('.tagliando');
  return { nome, p };
};
const nomi = ['Filippo', 'Giulio', 'Raffaella', 'Fabiana'];
const tel = await Promise.all(nomi.map(apri));
const suona = async ({ p }, strappo) => {
  if (strappo) { const r = await p.locator('.tagliando-figlia').boundingBox(); await p.mouse.move(r.x + 20, r.y + 40); await p.mouse.down(); await p.mouse.move(r.x + 60, r.y + 44, { steps: 4 }); await p.mouse.move(r.x + 120, r.y + 50, { steps: 4 }); await p.mouse.up(); }
  else await p.locator('.tagliando-figlia button').click();
  await p.waitForSelector('.spartito'); await p.locator('.tasto-rec').click(); await p.waitForTimeout(1500);
  if (await p.locator('.tasto-rec[data-attivo="true"]').count()) await p.locator('.tasto-rec').click();
  await p.getByRole('button', { name: 'Consegna', exact: true }).click(); await p.waitForSelector('.spartito-fatta');
};
{ const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, serviceWorkers: 'block' }); await c.addInitScript(() => localStorage.setItem('puglia-apertura', '1'));
  const p = await c.newPage(); await p.goto(`${URL_APP}?ora=2026-12-29T09:00`); await p.waitForSelector('.chi-sei'); ok('scelgono in quattro', await p.locator('.chi-sei li').count() === 4); await p.waitForTimeout(500); await p.screenshot({ path: `${D}/0-chi-sei.png` });
  await p.locator('.da-casa').getByRole('button', { name: 'Antonio' }).click(); await p.waitForTimeout(2600); await p.screenshot({ path: `${D}/0-oggi-casa.png` }); await p.evaluate(() => { location.hash = '#/banda'; }); await p.getByRole('heading', { name: 'Da casa' }).waitFor(); await p.waitForTimeout(1500);
  ok('da casa niente tagliando', await p.locator('.tagliando').count() === 0); await p.screenshot({ path: `${D}/0-banda-casa.png` }); await c.close(); }
await suona(tel[0], true); ok('strappo trascinando, registro, consegno', true);
await tel[0].p.locator('.spartito').scrollIntoViewIfNeeded(); await tel[0].p.screenshot({ path: `${D}/1-parte.png` });
await Promise.all(tel.slice(1, 3).map((t) => suona(t))); 
await tel[1].p.evaluate(() => scrollTo(0, 0)); await tel[1].p.reload(); await tel[1].p.waitForSelector('.palco .mus'); await tel[1].p.waitForTimeout(900);
ok('tre musicisti sul palco', await tel[1].p.locator('.palco .mus').count() === 3); await tel[1].p.screenshot({ path: `${D}/2-tre.png` });
await Promise.all(tel.slice(3).map((t) => suona(t)));
await Promise.all(tel.map(async ({ p }) => { await p.reload(); await p.waitForSelector('.concerto'); }));
await Promise.all(tel.slice(0, 3).map(({ p }) => p.getByRole('button', { name: 'Il mio telefono è sul tavolo' }).click()));
await tel[0].p.waitForTimeout(1800); await tel[0].p.locator('.concerto').scrollIntoViewIfNeeded(); await tel[0].p.screenshot({ path: `${D}/3-pronti.png` });
await tel[3].p.getByRole('button', { name: 'Il mio telefono è sul tavolo' }).click();
const inizi = await Promise.all(tel.map(async ({ p }) => { await p.waitForSelector('.palco-conto', { timeout: 12000 }); await p.waitForFunction(() => !document.querySelector('.palco-conto'), null, { timeout: 15000, polling: 20 }); return Date.now(); }));
ok(`attacco comune, scarto ${Math.max(...inizi) - Math.min(...inizi)} ms`, Math.max(...inizi) - Math.min(...inizi) < 300);
await tel[1].p.evaluate(() => scrollTo(0, 0)); await tel[1].p.waitForTimeout(1500); await tel[1].p.screenshot({ path: `${D}/4-concerto.png` });
ok('durante la marcia chi era chi resta nascosto', await tel[1].p.getByText('Chi era chi').count() === 0);
await tel[1].p.getByText('Chi era chi').waitFor({ timeout: 40000 }); ok('finito il concerto si scopre chi era chi', true);
await tel[1].p.getByText('Chi era chi').evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 20)); await tel[1].p.waitForTimeout(300); await tel[1].p.screenshot({ path: `${D}/5-ricordo.png` });
for (const [n, f] of [[/stemma/i, 'stemma.png'], [/marcia/i, 'marcia.wav']]) {
  const bt = tel[1].p.locator('.sezione, section').getByRole('button', { name: n }).last();
  const [dl] = await Promise.all([tel[1].p.waitForEvent('download', { timeout: 20000 }), bt.click()]); await dl.saveAs(`${D}/${f}`);
  ok(`${f}, ${Math.round(fs.statSync(`${D}/${f}`).size / 1024)} KB`, fs.statSync(`${D}/${f}`).size > 20000);
}
ok(`nessun errore ${errori.slice(0, 3).join(' | ')}`, !errori.length);
await b.close();
