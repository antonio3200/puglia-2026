// Il PDF si apre online? E offline, con o senza averlo aperto prima?
import fs from 'node:fs';
import { A1, SCATTI, lancia, telefono, entra, vai, ok, info, reset, chiudi } from './comune.mjs';
await reset(A1);
const b = await lancia();
const A = await telefono(b, 'A');
const pdf = fs.readFileSync(`${SCATTI}/finto.pdf`);
const apre = async (tag) => {
  await vai(A, 'biglietti'); await A.p.locator('.riga-tutta', { hasText: 'Treno PDF' }).click(); await A.p.waitForTimeout(3000);
  const n = await A.p.locator('.foglio .documento canvas').count();
  const t = (await A.p.locator('.foglio-corpo').innerText()).replace(/\s+/g, ' ');
  await A.p.screenshot({ path: `${SCATTI}/v05-pdf-${tag}.png` }); await A.p.keyboard.press('Escape'); await A.p.waitForTimeout(400);
  return { n, t };
};
try {
  await entra(A, 'Antonio'); await A.p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await A.p.waitForTimeout(2000);
  await vai(A, 'biglietti'); await A.p.getByRole('button', { name: 'Aggiungi' }).first().click(); await A.p.locator('.foglio input[type=file]').setInputFiles({ name: 'finto.pdf', mimeType: 'application/pdf', buffer: pdf }); await A.p.locator('.foglio').getByLabel('Nome', { exact: true }).fill('Treno PDF'); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(2000);
  await A.c.setOffline(true); await A.p.reload(); await A.p.waitForSelector('.barra-nav');
  let r = await apre('offline-mai-aperto'); ok('offline, mai aperto in rete: il PDF si apre', r.n > 0, JSON.stringify(r));
  await A.c.setOffline(false); await A.p.reload(); await A.p.waitForSelector('.barra-nav');
  r = await apre('online'); ok('con rete il PDF si apre', r.n === 2, `pagine disegnate: ${r.n}`);
  await A.c.setOffline(true); await A.p.reload(); await A.p.waitForSelector('.barra-nav');
  r = await apre('offline-dopo'); info('offline dopo averlo aperto online: canvas =', r.n);
  const chiavi = await A.p.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((q) => q.url.split('/').pop())))).flat());
  info('nelle cache: worker .mjs presente?', String(chiavi.some((k) => k.endsWith('.mjs'))), '|', chiavi.filter((k) => /pdf/.test(k)).join(' '));
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); }
await chiudi(b);
