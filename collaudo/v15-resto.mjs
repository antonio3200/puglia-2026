// Messaggio con codice sbagliato in "Elimina"; avviso sull'alternativa che chiude prima della fine della tappa
import { A1, LOC, SCATTI, lancia, telefono, entra, entraLocale, vai, ok, info, reset, chiudi } from './comune.mjs';
const b = await lancia(); await reset(A1);
const A = await telefono(b, 'A', { cfg: A1 }); await entra(A, 'Antonio'); const p = A.p;
try {
  await vai(A, 'impostazioni'); await p.getByRole('button', { name: 'Elimina i dati del viaggio' }).click(); await p.locator('.foglio').getByLabel('Scrivi il codice del gruppo per confermare').fill('SBAGLIATO-1'); await p.locator('.foglio').getByRole('button', { name: 'Elimina per tutti' }).click(); await p.waitForTimeout(1200);
  info('avvisi a schermo dopo codice sbagliato:', JSON.stringify(await p.locator('[role=status], [role=alert]').allInnerTexts())); await p.screenshot({ path: `${SCATTI}/v15-codice-sbagliato.png` });
} catch (e) { info('SCRIPT', e.message.slice(0, 300)); }
const L = await telefono(b, 'L', { cfg: LOC }); const q = L.p;
try {
  await entraLocale(L, 'Antonio'); await vai(L, 'itinerario');
  await q.locator('.tappa-corpo', { hasText: /luci/i }).first().evaluate((e) => e.click()); await q.waitForTimeout(400); await q.locator('.foglio').getByRole('button', { name: 'Alternative e voti' }).click(); await q.waitForTimeout(400);
  info('tappa serale del 29:', (await q.locator('.foglio').innerText()).replace(/\s+/g, ' ').slice(0, 700));
  await q.locator('.foglio').screenshot({ path: `${SCATTI}/v15-alternative-sera.png` });
} catch (e) { info('SCRIPT', e.message.slice(0, 300)); }
await reset(A1); await chiudi(b);
