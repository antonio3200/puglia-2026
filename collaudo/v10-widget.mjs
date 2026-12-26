// Verifica 10: widget nell'app e funzione /functions/v1/widget, quattro stati, revoca, script Scriptable
import { avviaServer } from '../supabase/dev-server.mjs';
import { gestisci } from '../supabase/functions/widget/handler.ts';
import { A2, SCATTI, lancia, telefono, spesa, vai, ok, info, cinque, chiudi } from './comune.mjs';
const s = await avviaServer({ porta: 55002, silenzioso: true });
A2.app = 'http://127.0.0.1:4183/';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: A2, ctx: { permissions: ['clipboard-read', 'clipboard-write'] } });
const G = await telefono(b, 'G', { cfg: A2, ctx: { permissions: ['clipboard-read', 'clipboard-write'] } });
const login = async (t, chi, ora) => { await t.p.goto(`${A2.app}${ora ? `?ora=${ora}` : ''}`); if (await t.p.getByLabel('Codice del gruppo').count()) { await t.p.getByLabel('Codice del gruppo').fill('PROVA-2026'); await t.p.locator('#app').getByRole('button', { name: 'Entra' }).click(); await t.p.getByRole('button', { name: new RegExp('^' + chi) }).click(); await t.p.waitForTimeout(1500); await t.p.keyboard.press('Escape'); } await t.p.waitForSelector('.barra-nav'); };
const riquadro = async (t) => { await vai(t, 'oggi', 700); return (await t.p.locator('.widget').innerText()).replace(/\s+/g, ' '); };
const crea = async (t) => { await vai(t, 'impostazioni'); await t.p.getByRole('button', { name: 'Crea il mio codice' }).click(); await t.p.getByRole('button', { name: 'Copia lo script' }).click(); const sc = await t.p.evaluate(() => navigator.clipboard.readText()); await t.p.getByRole('button', { name: 'Copia la formula' }).click(); const fo = await t.p.evaluate(() => navigator.clipboard.readText()); return { sc, fo, codice: sc.match(/[0-9a-f]{48}/)?.[0] }; };
const chiama = async (codice, adesso, testo) => { const r = await gestisci(new Request(`${s.url}/functions/v1/widget?c=${codice}${testo ? '&formato=testo' : ''}`), { url: s.url, chiave: s.chiaveSegreta, segreto: s.segreto, fetch }, adesso ? new Date(adesso) : new Date()); return { s: r.status, t: await r.text() }; };
const scriptable = async (sc) => {
  const testi = []; let fm = {};
  const g = { FileManager: { local: () => ({ joinPath: (a, b) => a + b, documentsDirectory: () => '/', fileExists: (f) => f in fm, remove: (f) => delete fm[f], writeString: (f, t) => { fm[f] = t; }, readString: (f) => fm[f] }) },
    Request: class { constructor(u) { this.u = u; } async loadJSON() { const r = await fetch(this.u, { headers: this.headers }); this.response = { statusCode: r.status }; return r.json(); } },
    ListWidget: class { setPadding() {} addSpacer() {} addText(t) { testi.push(t); return {}; } async presentSmall() {} }, Color: class {}, Font: { systemFont() {}, boldSystemFont() {}, semiboldSystemFont() {} },
    DateFormatter: class { string(d) { return new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }).format(d); } }, Script: { setWidget() {}, complete() {} }, config: { runsInWidget: true, widgetFamily: 'medium' } };
  await new (Object.getPrototypeOf(async () => {}).constructor)(...Object.keys(g), sc)(...Object.values(g));
  return testi;
};
try {
  await login(A, 'Antonio'); await cinque(A); await login(G, 'Giulio');
  info('nessuna spesa, prima del viaggio:', await riquadro(A));
  await A.p.screenshot({ path: `${SCATTI}/v10-oggi-vuoto.png` });
  const ca = await crea(A), cg = await crea(G);
  ok('script e formula contengono il codice', !!ca.codice && ca.fo.includes(ca.codice), ca.fo.replace(ca.codice, '<codice>'));
  await A.p.waitForTimeout(6000);
  let r = await chiama(ca.codice); info('funzione, nessuna spesa:', r.s, r.t.slice(0, 300));
  r = await chiama(ca.codice, null, true); info('testo:', JSON.stringify(r.t));
  await spesa(A, '50', 'Uno', { chi: 'Antonio' }); await spesa(A, '20', 'Due', { chi: 'Valentina' }); await spesa(A, '10', 'Tre', { chi: 'Filippo' });
  await A.p.waitForTimeout(4000); await G.p.reload(); await G.p.waitForTimeout(2500);
  const wa = await riquadro(A), wg = await riquadro(G);
  ok('app, Antonio: 50, 16, ricevere 34', /Hai pagato 50,00 € Media a testa 16,00 € Devi ricevere 34,00 €/.test(wa), wa);
  ok('app, Giulio: 0, 16, dare 16', /Hai pagato 0,00 € Media a testa 16,00 € Devi dare 16,00 €/.test(wg), wg);
  await A.p.screenshot({ path: `${SCATTI}/v10-oggi-antonio.png` });
  for (const [n, c, re] of [['Antonio', ca.codice, /Pagato 50,00 €, media 16,00 €\nDevi ricevere 34,00 €/], ['Giulio', cg.codice, /Pagato 0,00 €, media 16,00 €\nDevi dare 16,00 €/]]) { r = await chiama(c, null, true); ok(`funzione testo ${n}`, re.test(r.t), JSON.stringify(r.t)); r = await chiama(c); info(n, 'json:', r.t.slice(0, 400)); }
  // via HTTP vera (come il telefono)
  const h = await fetch(`${s.url}/functions/v1/widget`, { headers: { 'x-codice-widget': ca.codice } }); ok('HTTP con intestazione', h.status === 200, String(h.status));
  // spostando un'attività cambia la prossima
  await vai(A, 'itinerario'); await A.p.locator('.tappa-corpo', { hasText: 'Da Pescara a Barletta' }).evaluate((e) => e.click()); await A.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); await A.p.getByLabel('Inizio').fill('08:30'); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.keyboard.press('Escape'); await A.p.waitForTimeout(8000);
  r = await chiama(ca.codice, null, true); ok('spostata la prima tappa: la funzione dice 08:30', /08:30/.test(r.t), JSON.stringify(r.t));
  ok('app: prossima 08:30', /08:30/.test(await riquadro(A)));
  // stati
  for (const [n, ora] of [['in corso', '2026-12-29T14:40'], ['finito', '2027-01-02T10:00']]) {
    r = await chiama(ca.codice, `${ora}:00+01:00`, true); info(`funzione ${n}:`, JSON.stringify(r.t));
    await A.p.goto(`${A2.app}?ora=${ora}#/oggi`); await A.p.waitForTimeout(1500); info(`app ${n}:`, await riquadro(A)); await A.p.screenshot({ path: `${SCATTI}/v10-oggi-${n.replace(' ', '-')}.png` });
  }
  // Scriptable
  info('script Scriptable eseguito con oggetti finti:', (await scriptable(ca.sc)).join(' / '));
  // revoca
  await A.p.goto(`${A2.app}#/impostazioni`); await A.p.waitForTimeout(1200); await A.p.getByRole('button', { name: 'Revoca' }).click(); await A.p.waitForTimeout(1200);
  r = await chiama(ca.codice); ok('revocato: 401 e nessun dato', r.s === 401 && !/pagato|prossima|50/.test(r.t), `${r.s} ${r.t}`);
  r = await chiama(ca.codice, null, true); ok('revocato, testo', r.s === 401 && r.t === 'Codice non valido', r.t);
  info('Scriptable dopo revoca:', (await scriptable(ca.sc)).join(' / '));
  r = await chiama(cg.codice); ok('il codice di Giulio continua a funzionare', r.s === 200);
  r = await chiama('0'.repeat(48)); ok('codice inventato: 401', r.s === 401);
  const st = []; for (let i = 0; i < 25; i++) st.push((await chiama(cg.codice)).s); info('25 richieste in un minuto:', [...new Set(st)].join(','));
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v10-errore.png` }).catch(() => {}); }
await chiudi(b); await s.chiudi(); process.exit(0);
