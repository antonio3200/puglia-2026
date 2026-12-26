// Testi realistici senza spazi: un link incollato e una password Wi-Fi lunga
import { LOC, SCATTI, lancia, telefono, entraLocale, vai, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC, w: 360, h: 740 });
const link = 'https://www.example.com/prenotazioni/conferma?codice=ABCDEF1234567890&persone=5&data=2026-12-30';
const pw = 'Fjk93-QpLm20xZ_88aaBBccDDeeFFgg1234567890';
const guarda = async (nome) => {
  const w = await A.p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  ok(`${nome}: larghezza pagina 360`, w[0] <= 360, `scrollWidth ${w[0]}`);
  await A.p.screenshot({ path: `${SCATTI}/v02-link-${nome}.png` });
};
try {
  await entraLocale(A);
  await vai(A, 'prenotazioni'); await A.p.getByRole('button', { name: 'Aggiungi' }).click(); await A.p.getByLabel('Cosa prenotare').fill('Cena finta'); await A.p.getByLabel('Nota', { exact: true }).fill(link); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(700);
  await A.p.locator('.prenotazioni li', { hasText: 'Cena finta' }).scrollIntoViewIfNeeded(); await guarda('prenotazione-con-link');
  await vai(A, 'casa'); await A.p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); await A.p.getByLabel('Password Wi-Fi').fill(pw); await A.p.getByLabel('Regole').fill(link); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(700);
  await guarda('casa-password-e-link');
  await A.p.getByLabel('Aggiungi alla spesa').fill(link.slice(0, 80)); await A.p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await A.p.waitForTimeout(400); await guarda('lista-spesa-link');
  await vai(A, 'itinerario'); await A.p.locator('.tappa-corpo', { hasText: 'Pranzo a Trani' }).evaluate((e) => e.click()); await A.p.waitForTimeout(500);
  await A.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); await A.p.getByLabel('Nota', { exact: true }).fill(link); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(700);
  const f = await A.p.locator('.foglio-corpo').evaluate((e) => [e.scrollWidth, e.clientWidth]);
  ok('foglio attività con link nella nota: niente scorrimento laterale', f[0] <= f[1] + 1, JSON.stringify(f));
  await A.p.locator('.foglio .nota').scrollIntoViewIfNeeded(); await guarda('foglio-con-link');
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v02-errore.png` }); }
await chiudi(b);
