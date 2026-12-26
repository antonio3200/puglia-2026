// Verifica 5: chiusura completa della pagina e riapertura senza rete; biglietti immagine e PDF
import sharp from 'sharp';
import fs from 'node:fs';
import { A1, SCATTI, lancia, telefono, entra, spesa, vai, ok, info, reset, chiudi } from './comune.mjs';
await reset(A1);
const b = await lancia();
const A = await telefono(b, 'A'), B = await telefono(b, 'B');
// PDF finto di due pagine e immagine finta
const g = await (await b.newContext()).newPage();
await g.setContent('<h1 style="font-size:40px">BIGLIETTO FINTO pagina 1</h1><div style="page-break-before:always"><h1>pagina 2</h1></div>');
const pdf = await g.pdf({ format: 'A6' }); await g.context().close();
const png = await sharp({ create: { width: 600, height: 900, channels: 3, background: '#cc8844' } }).png().toBuffer();
fs.writeFileSync(`${SCATTI}/finto.pdf`, pdf); fs.writeFileSync(`${SCATTI}/finto.png`, png);
const carica = async (t, nome, file, chi) => { await vai(t, 'biglietti'); await t.p.getByRole('button', { name: 'Aggiungi' }).first().click(); await t.p.locator('.foglio input[type=file]').setInputFiles(file); await t.p.locator('.foglio').getByLabel('Nome', { exact: true }).fill(nome); await t.p.getByRole('tab', { name: chi }).click(); await t.p.locator('.foglio-azioni .btn-primario').click(); await t.p.waitForTimeout(1500); };
const apre = async (t, nome) => {
  await vai(t, 'biglietti'); await t.p.locator('.riga-tutta', { hasText: nome }).click(); await t.p.waitForTimeout(2500);
  const r = await t.p.evaluate(() => ({ n: [...document.querySelectorAll('.foglio .documento img, .foglio .documento canvas')].filter((i) => (i.naturalWidth ?? i.width) > 0).length, t: document.querySelector('.foglio-corpo')?.innerText.replace(/\s+/g, ' ').slice(0, 120) }));
  await t.p.screenshot({ path: `${SCATTI}/v05-${t.nome}-${nome.replace(/\W+/g, '-')}.png` });
  await t.p.keyboard.press('Escape'); await t.p.waitForTimeout(400); return r;
};
try {
  await entra(A, 'Antonio'); await entra(B, 'Giulio');
  await A.p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await B.p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
  await carica(A, 'Treno PDF', `${SCATTI}/finto.pdf`, 'Tutto il gruppo');
  await carica(A, 'Foto biglietto', `${SCATTI}/finto.png`, 'Solo io');
  await spesa(A, '12', 'Spesa prima di staccare');
  // B non apre mai i biglietti: deve averli lo stesso
  await B.p.waitForTimeout(6000);
  await vai(B, 'oggi', 500); info('B, preparazione:', (await B.p.locator('.pagina').innerText()).match(/(Pronta per l'uso offline|Scarico i documenti[^\n]*|Preparo[^\n]*)/)?.[0]);
  for (const t of [A, B]) {
    await t.p.close(); await t.c.setOffline(true);
    t.p = await t.c.newPage(); t.p.setDefaultTimeout(8000);
    await t.p.goto(`${t.cfg.app}?ora=2026-12-29T14:40`); await t.p.waitForSelector('.barra-nav');
  }
  ok('riapertura senza rete dopo chiusura', true);
  for (const [h, sel] of [['itinerario', '.tappa'], ['mappa', 'svg'], ['spese', '.saldo'], ['biglietti', '.riga'], ['casa', '.fatti, .aggiungi'], ['info', '.info'], ['prenotazioni', '.prenotazioni li']]) { await vai(A, h, 800); ok(`offline: ${h}`, (await A.p.locator(`.pagina ${sel}`).count()) > 0); if (h === 'mappa') await A.p.screenshot({ path: `${SCATTI}/v05-mappa-offline.png` }); }
  for (const n of ['Treno PDF', 'Foto biglietto']) { const r = await apre(A, n); ok(`A offline apre ${n}`, r.n >= 1, JSON.stringify(r)); }
  const r = await apre(B, 'Treno PDF'); ok('B (mai aperto prima) apre offline il PDF del gruppo', r.n >= 1, JSON.stringify(r));
  // font e illustrazioni senza rete
  info('font caricati offline:', String(await A.p.evaluate(() => document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'loaded').length))));
  // un indirizzo interno diverso dalla radice
  await A.p.goto(`${A.cfg.app}index.html#/spese`); await A.p.waitForTimeout(800); ok('offline: index.html#/spese si apre', (await A.p.locator('.barra-nav').count()) === 1);
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v05-errore.png` }); }
await chiudi(b);
