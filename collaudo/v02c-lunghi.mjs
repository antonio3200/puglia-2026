// Testi lunghi e importi enormi: titoli, casa, lista spesa, bagagli, itinerario, prenotazioni
import { LOC, SCATTI, lancia, telefono, entraLocale, spesa, vai, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC, w: 360, h: 740 });
const lungo = 'Supercalifragilistichespiralidosoorecchietteallecimedirapaconlacciughina2026xyz'; // una sola parola
const sborda = async (nome) => {
  const r = await A.p.evaluate(() => {
    const doc = document.documentElement.scrollWidth - 360;
    const fuori = [...document.querySelectorAll('.pagina *, .foglio *, .brindisi *')].filter((e) => { const x = e.getBoundingClientRect(); return x.width && (x.right > 361 || x.left < -1) && !e.closest('.fila-scorre, .meteo, [style*="overflow"]'); }).slice(0, 4).map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`);
    const tagliati = [...document.querySelectorAll('.pagina *, .foglio *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden' && e.textContent.trim() && e.clientWidth > 0).slice(0, 4).map((e) => `${e.tagName}.${e.className}: ${e.textContent.trim().slice(0, 30)}`);
    return { doc, fuori, tagliati };
  });
  ok(`${nome}: niente sbordi`, r.doc <= 0 && !r.fuori.length && !r.tagliati.length, JSON.stringify(r));
  await A.p.screenshot({ path: `${SCATTI}/v02-lungo-${nome}.png`, fullPage: true });
};
try {
  await entraLocale(A);
  await spesa(A, '1000000', lungo);
  await sborda('spese');
  await vai(A, 'casa'); await A.p.getByLabel('Aggiungi alla spesa').fill(lungo); await A.p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await A.p.waitForTimeout(400);
  await A.p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); await A.p.waitForTimeout(400);
  await A.p.getByLabel('Nome', { exact: true }).fill(lungo); await A.p.getByLabel('Regole').fill(lungo); await A.p.getByLabel('Nome Wi-Fi').fill(lungo);
  await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(700); await sborda('casa');
  await vai(A, 'auto'); await A.p.getByLabel('Aggiungi alla lista').fill(lungo); await A.p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await A.p.waitForTimeout(400); await sborda('auto');
  await vai(A, 'prenotazioni'); await A.p.getByRole('button', { name: 'Aggiungi' }).click(); await A.p.getByLabel('Cosa prenotare').fill(lungo); await A.p.getByLabel('Nota', { exact: true }).fill(lungo); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(600); await sborda('prenotazioni');
  await vai(A, 'itinerario'); await A.p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await A.p.getByLabel('Cosa si fa').fill(lungo); await A.p.getByLabel('Inizio').fill('14:45'); await A.p.getByLabel('Nota', { exact: true }).fill(lungo); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(700); await sborda('itinerario');
  await A.p.locator('.tappa-corpo', { hasText: lungo.slice(0, 20) }).click({ position: { x: 20, y: 10 } }); await A.p.waitForTimeout(600); await sborda('foglio-attivita');
  await A.p.keyboard.press('Escape'); await vai(A, 'oggi', 900); await sborda('oggi');
  await vai(A, 'storico', 900); await sborda('storico');
  // titolo solo spazi
  await vai(A, 'prenotazioni'); await A.p.getByRole('button', { name: 'Aggiungi' }).click(); await A.p.getByLabel('Cosa prenotare').fill('    '); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(600);
  info('prenotazione con titolo di soli spazi: h2 vuoti =', String(await A.p.locator('.prenotazioni h2').evaluateAll((x) => x.filter((e) => !e.textContent.trim()).length)));
  await vai(A, 'itinerario'); await A.p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await A.p.getByLabel('Cosa si fa').fill('    '); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(700);
  info('attivita con titolo di soli spazi: tappe senza titolo =', String(await A.p.locator('.tappa-titolo').evaluateAll((x) => x.filter((e) => !e.textContent.trim()).length)));
  await A.p.screenshot({ path: `${SCATTI}/v02-titolo-vuoto.png`, fullPage: true });
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v02-errore.png` }); }
await chiudi(b);
