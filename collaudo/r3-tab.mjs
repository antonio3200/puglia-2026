// Tab dentro "Nuova spesa" con importo vuoto: il fuoco non esce dal foglio. Titolo lungo in Prenotazioni a 360 px
import { A1, lancia, telefono, entra, vai, ok, reset, chiudi } from './comune.mjs';
await reset(A1); const b = await lancia(); const t = await telefono(b, 'T', { w: 360, h: 740 }); await t.p.goto(A1.app); await entra(t, 'Antonio'); const p = t.p;
try {
  await vai(t, 'spese'); await p.getByRole('button', { name: /spesa/i }).first().click(); await p.waitForTimeout(500);
  let fuori = 0; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); fuori += await p.evaluate(() => !document.querySelector('.foglio')?.contains(document.activeElement)); }
  for (let i = 0; i < 40; i++) { await p.keyboard.press('Shift+Tab'); fuori += await p.evaluate(() => !document.querySelector('.foglio')?.contains(document.activeElement)); }
  ok('Tab e Maiusc+Tab restano nel foglio (80 pressioni)', fuori === 0, `uscite ${fuori}`);
  await p.keyboard.press('Escape'); await vai(t, 'prenotazioni'); await p.waitForTimeout(500);
  const larga = await p.evaluate(() => { document.querySelectorAll('.prenotazioni h2,.prenotazioni h3,.prenotazioni strong').forEach((x) => { x.textContent = 'x'.repeat(80); }); return [document.querySelectorAll('.prenotazioni h2,.prenotazioni h3').length, document.documentElement.scrollWidth]; });
  ok('titolo di 80 lettere a 360 px', larga[0] > 0 && larga[1] <= 360, larga.join(' titoli, largo '));
} catch (e) { ok('SCRIPT ' + e.message.slice(0, 300), false); }
await chiudi(b);
