// Verifica 8: node collaudo/v08-schermi.mjs <larghezza> <altezza> <tema> [movimento-ridotto]
// Modalità locale con dati finti. Misura sbordi, bersagli, testo piccolo, coperture; salva gli screenshot.
import fs from 'node:fs';
import { LOC, SCATTI, lancia, telefono, entraLocale, spesa, vai, info, err } from './comune.mjs';
const W = +process.argv[2], H = +process.argv[3], tema = process.argv[4], rid = process.argv[5] === 'ridotto';
const dir = `${SCATTI}/v08/${W}-${tema}`; fs.mkdirSync(dir, { recursive: true });
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC, w: W, h: H, tema, mobile: W < 800, ctx: rid ? { reducedMotion: 'reduce' } : {} });
const p = A.p, problemi = {};
const nota = (k, v) => { (problemi[k] ??= new Set()).add(v); };
const misura = async (dove, radice) => {
  const r = await p.evaluate(([sel, W]) => {
    const root = document.querySelector(sel) ?? document.body, out = { sbordo: document.documentElement.scrollWidth - W, piccoli: [], testo: [], tagli: [], fuori: [] };
    const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && !e.closest('[aria-hidden=true]'); };
    const nome = (e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.split(' ').join('.') : ''}`;
    for (const e of [...root.querySelectorAll('button, a[href], input, select, textarea, summary'), ...(sel === '.pagina' ? document.querySelectorAll('.barra-nav a, .rete-angolo button') : [])]) {
      if (!vis(e) || e.disabled) continue;
      const q = e.getBoundingClientRect();
      if (e.tagName === 'A' && getComputedStyle(e).display === 'inline') continue; // collegamenti dentro il testo
      if (q.width < 43.5 || q.height < 43.5) out.piccoli.push(`${nome(e)} "${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 24)}" ${Math.round(q.width)}x${Math.round(q.height)}`);
    }
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = tw.nextNode())) {
      const e = n.parentElement, t = n.textContent.trim(); if (!t || !e || !vis(e) || e.closest('svg')) continue;
      const px = parseFloat(getComputedStyle(e).fontSize);
      if (px < 15.9) out.testo.push(`${px.toFixed(1)}px ${nome(e)}${['p', 'li', 'dd'].includes(e.tagName.toLowerCase()) ? ' (testo corrente)' : ''} "${t.slice(0, 30)}"`);
      if (e.scrollWidth > e.clientWidth + 1 && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX) && e.clientWidth > 4) out.tagli.push(`${nome(e)} "${t.slice(0, 30)}"`);
      const q = e.getBoundingClientRect(); if ((q.right > W + 1 || q.left < -1) && !e.closest('.fila-scorre')) out.fuori.push(`${nome(e)} "${t.slice(0, 30)}" x=${Math.round(q.left)}..${Math.round(q.right)}`);
    }
    return out;
  }, [radice, W]);
  if (r.sbordo > 0) nota('scorrimento orizzontale', `${dove}: ${r.sbordo}px`);
  r.piccoli.forEach((x) => nota('bersagli < 44', `${x} [${dove}]`)); r.tagli.forEach((x) => nota('testo tagliato', `${x} [${dove}]`)); r.fuori.forEach((x) => nota('testo fuori schermo', `${x} [${dove}]`));
  r.testo.forEach((x) => nota('testo < 16', x));
};
// Ogni comando, portato in vista, è davvero toccabile (non coperto da barra, pulsante fluttuante, ecc.)?
const coperti = async (dove, radice) => {
  const r = await p.evaluate(async (sel) => {
    const out = [];
    for (const e of document.querySelectorAll(`${sel} button, ${sel} a[href], ${sel} input, ${sel} select, ${sel} summary`)) {
      const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.disabled || e.closest('[aria-hidden=true]') || !e.getBoundingClientRect().width) continue;
      e.scrollIntoView({ block: 'end', behavior: 'instant' });
      const q = e.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, top = document.elementFromPoint(x, y);
      if (top && top !== e && !e.contains(top) && !top.contains(e)) {
        // riprovo al centro: coperto solo in fondo alla pagina conta lo stesso se non si può scorrere oltre
        out.push({ e: (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 24), da: (top.closest('nav,.btn-pollice,.brindisi,.foglio-azioni,.rete-angolo') ?? top).className.toString().slice(0, 30), fine: scrollY + innerHeight >= document.documentElement.scrollHeight - 2 });
      }
    }
    scrollTo(0, 0); return out;
  }, radice);
  r.filter((x) => x.fine && radice === '.pagina').forEach((x) => nota('coperto anche scorrendo in fondo', `"${x.e}" da ${x.da} [${dove}]`));
};
const scatto = async (n, intera = true) => { await p.screenshot({ path: `${dir}/${n}.png` }); if (intera) await p.screenshot({ path: `${dir}/${n}-intera.png`, fullPage: true }); };
const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(350); };
try {
  await p.goto(`${LOC.app}?ora=2026-12-29T14:40`); await p.waitForTimeout(900); await scatto('00-accesso', false); await misura('accesso', '#app');
  await entraLocale(A);
  await scatto('01-oggi-vuoto');
  await spesa(A, '50', 'Pranzo a Trani alla Caccianferno', { chi: 'Antonio' }); await spesa(A, '20', 'Caffè e taralli', { chi: 'Valentina' }); await spesa(A, '10', 'Parcheggio', { chi: 'Filippo' });
  await vai(A, 'casa'); for (const x of ['Burrata', 'Focaccia barese']) { await p.getByLabel('Aggiungi alla spesa').fill(x); await p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await p.waitForTimeout(200); }
  await vai(A, 'auto'); await p.getByLabel('Aggiungi alla lista').fill('Cassa bluetooth'); await p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await p.waitForTimeout(200);
  await vai(A, 'biglietti'); await p.getByRole('button', { name: 'Aggiungi' }).first().click(); await p.locator('.foglio input[type=file]').setInputFiles(`${SCATTI}/finto.png`); await p.locator('.foglio').getByLabel('Nome', { exact: true }).fill('Biglietto del castello'); await p.locator('.foglio-azioni .btn-primario').click(); await p.waitForTimeout(900);
  await p.waitForTimeout(7200);
  for (const [i, h] of ['oggi', 'itinerario', 'spese', 'mappa', 'altro', 'biglietti', 'prenotazioni', 'auto', 'casa', 'info', 'storico', 'impostazioni', 'giochi'].entries()) {
    await vai(A, h, 900); await p.evaluate(() => scrollTo(0, 0));
    await misura(h, '.pagina'); await scatto(`${String(i + 2).padStart(2, '0')}-${h}`); await coperti(h, '.pagina');
  }
  const foglio = async (n, apri) => { try { await apri(); await p.waitForTimeout(700); await misura(`foglio ${n}`, '.foglio'); await scatto(`f-${n}`, false); await p.locator('.foglio-corpo').evaluate((e) => { let s = e; while (s && s.scrollHeight <= s.clientHeight) s = s.parentElement; s?.scrollTo(0, s.scrollHeight); e.scrollTo(0, e.scrollHeight); }); await p.waitForTimeout(250); await scatto(`f-${n}-fondo`, false); await esc(); } catch (e) { nota('foglio non aperto', `${n}: ${e.message.slice(0, 100)}`); await esc(); } };
  await foglio('nuova-spesa', async () => { await vai(A, 'spese'); await p.locator('.btn-pollice').click(); await p.getByLabel('Importo in euro').fill('12,50'); });
  await foglio('spesa', async () => { await vai(A, 'spese'); await p.locator('.riga-tutta').first().click(); });
  await foglio('attivita', async () => { await vai(A, 'itinerario'); await p.locator('.tappa-corpo', { hasText: 'Pranzo a Trani' }).evaluate((e) => e.click()); });
  await foglio('alternative', async () => { await vai(A, 'itinerario'); await p.locator('.tappa-corpo', { hasText: 'Pranzo a Trani' }).evaluate((e) => e.click()); await p.locator('.foglio').getByRole('button', { name: 'Alternative e voti' }).click(); });
  await foglio('modifica', async () => { await vai(A, 'itinerario'); await p.locator('.tappa-corpo', { hasText: 'Pranzo a Trani' }).evaluate((e) => e.click()); await p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); });
  await foglio('ritardo', async () => { await vai(A, 'itinerario'); await p.getByRole('button', { name: 'Ritardo' }).click(); });
  await foglio('aggiungi', async () => { await vai(A, 'itinerario'); await p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); });
  await foglio('documento', async () => { await vai(A, 'biglietti'); await p.locator('.riga-tutta').first().click(); });
  await foglio('casa', async () => { await vai(A, 'casa'); await p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); });
  await foglio('elimina-dati', async () => { await vai(A, 'impostazioni'); await p.getByRole('button', { name: 'Elimina i dati del viaggio' }).click(); });
  await foglio('installa', async () => { await vai(A, 'impostazioni'); await p.getByRole('button', { name: 'Come si installa' }).click(); });
  // itinerario in modalità riordino
  await vai(A, 'itinerario'); await p.getByRole('button', { name: 'Riordina' }).click(); await p.waitForTimeout(500); await misura('riordina', '.pagina'); await scatto('15-riordina'); await p.getByRole('button', { name: 'Fatto' }).click();
  if (rid) {
    await vai(A, 'oggi', 100);
    const anim = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => `${a.animationName ?? a.constructor.name} ${a.effect?.getTiming().duration}ms x${a.effect?.getTiming().iterations} su ${a.effect?.target?.className?.baseVal ?? a.effect?.target?.className}`));
    info('movimento ridotto, animazioni attive su Oggi:', String(anim.length), [...new Set(anim)].slice(0, 8).join(' ; '));
  }
} catch (e) { info('SCRIPT', e.message.slice(0, 500)); await p.screenshot({ path: `${dir}/errore.png` }); }
await b.close();
fs.writeFileSync(`${dir}/misure.json`, JSON.stringify(Object.fromEntries(Object.entries(problemi).map(([k, v]) => [k, [...v]])), null, 1));
console.log(`== ${W}x${H} ${tema}`, Object.entries(problemi).map(([k, v]) => `${k}: ${v.size}`).join(' | ') || 'nessun problema misurato', '| console:', err.length ? [...new Set(err)].slice(0, 4).join(' / ') : 'pulita');
