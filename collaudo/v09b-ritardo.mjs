// Verifica 9 nell'app: giorni, "Siamo in ritardo", avvisi di chiusura, etichette "da confermare"
import { LOC, SCATTI, lancia, telefono, entraLocale, vai, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC });
const chiudiF = async () => { await A.p.keyboard.press('Escape'); await A.p.waitForTimeout(300); };
try {
  await entraLocale(A, 'Antonio', { ora: '2026-12-27T10:00' });
  await vai(A, 'itinerario');
  info('linguette:', (await A.p.getByRole('tab').allInnerTexts()).map((x) => x.replace('\n', ' ')).join(' , '));
  for (const [i, d] of ['29', '30', '31'].entries()) {
    await A.p.getByRole('tab').nth(i).click(); await A.p.waitForTimeout(700);
    info(d, 'avvisi sulla giornata base:', (await A.p.locator('.tappa-avviso').allInnerTexts()).join(' ; ') || 'nessuno');
    for (const min of ['30 min', '1 h', '1 h 30 min']) {
      await A.p.getByRole('button', { name: 'Ritardo' }).click(); await A.p.waitForTimeout(300);
      await A.p.locator('.foglio').getByRole('button', { name: min, exact: true }).click(); await A.p.waitForTimeout(200);
      info(d, `ritardo ${min}:`, (await A.p.locator('.foglio .problemi li, .foglio .ok').allInnerTexts()).join(' ; '));
      if (d === '31' && min === '1 h 30 min') await A.p.screenshot({ path: `${SCATTI}/v09-ritardo-31.png` });
      await chiudiF();
    }
  }
  // 30 dicembre: applico 90 minuti e guardo cosa si sposta, comprese le tappe fisse
  await A.p.getByRole('tab').nth(1).click(); await A.p.waitForTimeout(600);
  const ore = async () => (await A.p.locator('.giornata li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').slice(0, 46));
  const prima = await ore();
  await A.p.getByRole('button', { name: 'Ritardo' }).click(); await A.p.locator('.foglio').getByRole('button', { name: '1 h 30 min', exact: true }).click(); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(800);
  const dopo = await ore(); info('prima:', prima.join(' / ')); info('dopo :', dopo.join(' / '));
  info('avvisi sulle tappe dopo il ritardo:', (await A.p.locator('.tappa-avviso').allInnerTexts()).join(' ; ') || 'nessuno');
  await A.p.screenshot({ path: `${SCATTI}/v09-dopo-ritardo.png`, fullPage: true });
  await A.p.getByRole('button', { name: 'Annulla' }).click(); await A.p.waitForTimeout(800);
  ok('annulla il ritardo: orari di prima', JSON.stringify(await ore()) === JSON.stringify(prima));
  // alternative chiuse e da confermare
  await A.p.locator('.tappa-corpo', { hasText: /tra trulli/ }).first().evaluate((e) => e.click()); await A.p.waitForTimeout(400);
  await A.p.locator('.foglio').getByRole('button', { name: 'Alternative e voti' }).click(); await A.p.waitForTimeout(400);
  const op = await A.p.locator('.opzione').evaluateAll((l) => l.map((e) => ({ t: e.querySelector('summary, strong')?.innerText.replace(/\s+/g, ' '), avv: e.querySelector('.tappa-avviso')?.innerText ?? '', sceglibile: [...e.querySelectorAll('button')].some((x) => x.textContent.includes('Scegli') && !x.disabled) })));
  info('alternative Alberobello:', JSON.stringify(op));
  await A.p.screenshot({ path: `${SCATTI}/v09-alternative.png` }); await chiudiF();
  // orario scelto a mano dopo la chiusura
  await A.p.locator('.tappa-corpo', { hasText: /Pranzo a Polignano/ }).first().evaluate((e) => e.click()); await A.p.waitForTimeout(400);
  await A.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); await A.p.getByLabel('Inizio').fill('17:00'); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(600);
  info('pranzo alle 17:00, avviso nel foglio:', (await A.p.locator('.foglio [data-tono]').allInnerTexts()).join(' ; '));
  await chiudiF();
  // foglio di una tappa con luogo non verificato
  await A.p.getByRole('tab').nth(2).click(); await A.p.waitForTimeout(600);
  await A.p.locator('.tappa-corpo', { hasText: /Nicola/ }).first().evaluate((e) => e.click()); await A.p.waitForTimeout(400);
  const tx = (await A.p.locator('.foglio').innerText()).replace(/\s+/g, ' ');
  ok('San Nicola: indicato come da confermare', /da confermare/i.test(tx), tx.match(/.{0,60}onfermare.{0,30}/)?.[0] ?? '');
  await chiudiF();
  await A.p.locator('.tappa-corpo', { hasText: /Nicola/ }).first().evaluate((e) => e.click()); await A.p.locator('.foglio').getByRole('button', { name: 'Alternative e voti' }).click(); await A.p.waitForTimeout(400);
  info('riassunti delle alternative (senza aprirle):', (await A.p.locator('.opzione summary').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '));
  await A.p.screenshot({ path: `${SCATTI}/v09-alternative-31.png` });
  await chiudiF();
  await vai(A, 'mappa', 800); await A.p.screenshot({ path: `${SCATTI}/v09-mappa.png`, fullPage: true });
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v09-errore.png` }); }
await chiudi(b);
