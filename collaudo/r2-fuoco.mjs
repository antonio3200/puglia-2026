// m9: dove finisce il Tab nel foglio "Nuova spesa", con importo vuoto e con importo scritto
import { LOC, lancia, telefono, entraLocale, vai, info, chiudi } from './comune.mjs';
const b = await lancia(); const A = await telefono(b, 'A', { cfg: LOC, w: 360, h: 740 }); const p = A.p;
await entraLocale(A, 'Antonio');
for (const importo of ['', '12']) {
  await vai(A, 'spese'); await p.locator('.btn-pollice').click(); await p.waitForTimeout(500);
  if (importo) await p.getByLabel('Importo in euro').fill(importo);
  const passi = [];
  for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); passi.push(await p.evaluate(() => { const e = document.activeElement; return `${e.closest('.foglio') ? '' : 'FUORI '}${(e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 18) || e.tagName}`; })); }
  const k = passi.findIndex((x) => x.startsWith('FUORI'));
  info(`importo "${importo}":`, k < 0 ? 'sempre dentro' : `esce dopo: ${passi.slice(Math.max(0, k - 3), k + 3).join(' > ')}`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
}
await chiudi(b);
