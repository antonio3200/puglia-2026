// Passata a 360 px dopo i nuovi stili: parole spezzate con dati normali, testate dei fogli, screenshot
import fs from 'node:fs';
import { LOC, SCATTI, lancia, telefono, entraLocale, spesa, vai, ok, info, chiudi } from './comune.mjs';
const dir = `${SCATTI}/r2-360`; fs.mkdirSync(dir, { recursive: true });
const b = await lancia(); const A = await telefono(b, 'A', { cfg: LOC, w: 360, h: 740 }); const p = A.p;
const t = (ms = 500) => p.waitForTimeout(ms);
const spezzate = new Set(), sbordi = [];
const esamina = async (dove, sel) => {
  const r = await p.evaluate((sel) => {
    const out = [], root = document.querySelector(sel); if (!root) return { out, doc: 0 };
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = tw.nextNode())) {
      const e = n.parentElement; if (!e || e.closest('svg,[aria-hidden=true],details:not([open]) > :not(summary),option,select') || !e.getBoundingClientRect().width) continue;
      for (const m of n.textContent.matchAll(/[^\s\-/\u00ad]+/g)) {
        const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length);
        const righe = new Set([...g.getClientRects()].filter((q) => q.width > 0.5).map((q) => Math.round(q.top / 6)));
        if (righe.size > 1) out.push(`${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${m[0]}"`);
      }
    }
    return { out, doc: document.documentElement.scrollWidth - 360 };
  }, sel);
  r.out.forEach((x) => spezzate.add(`${dove}: ${x}`)); if (r.doc > 0) sbordi.push(`${dove} +${r.doc}`);
};
try {
  await entraLocale(A, 'Antonio');
  await spesa(A, '50', 'Pranzo a Trani alla Caccianferno', { chi: 'Antonio' }); await spesa(A, '1234,50', 'Carburante andata e ritorno', { chi: 'Valentina' });
  await vai(A, 'casa'); await p.getByLabel('Aggiungi alla spesa').fill('Focaccia barese'); await p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await t(300);
  await t(7000);
  for (const h of ['oggi', 'itinerario', 'spese', 'mappa', 'altro', 'biglietti', 'prenotazioni', 'auto', 'casa', 'info', 'storico', 'impostazioni', 'giochi']) {
    await vai(A, h, 800); await p.evaluate(() => scrollTo(0, 0)); await t(200); await esamina(h, '.pagina'); await p.screenshot({ path: `${dir}/${h}.png` }); await p.screenshot({ path: `${dir}/${h}-intera.png`, fullPage: true });
  }
  for (const g of [1, 2]) { await vai(A, 'itinerario'); await p.getByRole('tab').nth(g).click(); await t(500); await esamina(`itinerario ${29 + g}`, '.pagina'); }
  const foglio = async (nome, apri) => { try { await apri(); await t(700); await esamina(`foglio ${nome}`, '.foglio'); await p.screenshot({ path: `${dir}/f-${nome}.png` }); } catch (e) { info('foglio non aperto', nome, e.message.split('\n')[0]); } await p.keyboard.press('Escape'); await t(350); await p.keyboard.press('Escape'); await t(250); };
  const tappa = async (g, re) => { await vai(A, 'itinerario'); await p.getByRole('tab').nth(g).click(); await t(400); await p.locator('.tappa-corpo', { hasText: re }).first().evaluate((e) => e.click()); await t(300); };
  await foglio('nuova-spesa', async () => { await vai(A, 'spese'); await p.locator('.btn-pollice').click(); });
  await foglio('attivita', async () => tappa(0, /Pranzo a Trani/));
  await foglio('alternative', async () => { await tappa(0, /Pranzo a Trani/); await p.locator('.foglio').getByRole('button', { name: 'Alternative e voti' }).click(); });
  await foglio('modifica', async () => { await tappa(0, /Pranzo a Trani/); await p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); });
  await foglio('ritardo', async () => { await vai(A, 'itinerario'); await p.getByRole('button', { name: 'Ritardo' }).click(); });
  await foglio('casa', async () => { await vai(A, 'casa'); await p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); });
  await foglio('installa', async () => { await vai(A, 'impostazioni'); await p.getByRole('button', { name: 'Come si installa' }).click(); });
  ok('nessuna parola spezzata con i dati normali', !spezzate.size, [...spezzate].slice(0, 20).join(' ; '));
  ok('nessuno scorrimento orizzontale', !sbordi.length, sbordi.join(' ; '));
  // ipotesi sullo sbordo residuo in Prenotazioni con una parola di 80 lettere (CSS iniettato solo in questa prova)
  await vai(A, 'prenotazioni'); await p.locator('.pagina .btn-largo', { hasText: 'Aggiungi' }).click(); await t(300); await p.locator('.foglio').getByLabel('Cosa prenotare').fill('Supercalifragilistichespiralidosoorecchietteallecimedirapaconlacciughina2026xyz'); await p.locator('.foglio-azioni .btn-primario, .foglio button[type=submit]').first().click(); await t(800);
  const larg = () => p.evaluate(() => document.documentElement.scrollWidth);
  info('prenotazione con parola di 80 lettere, larghezza pagina:', await larg());
  await p.addStyleTag({ content: '.prenotazioni h2{overflow-wrap:anywhere !important}' }); await t(300); info('stessa pagina con overflow-wrap:anywhere sul titolo della prenotazione:', await larg());
} catch (e) { info('SCRIPT', e.message.slice(0, 400)); }
await chiudi(b);
