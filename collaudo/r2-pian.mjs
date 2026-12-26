// Secondo giro: I2 (promemoria dopo "Elimina i dati"), m6 (app chiusa 1,5 s dopo il cambio), e telefono rimasto indietro che ripubblica
import { avviaServer } from '../supabase/dev-server.mjs';
import { A2, SCATTI, lancia, telefono, vai, ok, info, chiudi } from './comune.mjs';
const s = await avviaServer({ porta: 55002, silenzioso: true }); A2.app = 'http://127.0.0.1:4183/';
const b = await lancia();
const t = (x, ms = 800) => x.p.waitForTimeout(ms);
const login = async (x, chi) => { const p = x.p; await p.goto(A2.app); await p.getByLabel('Codice del gruppo').fill('PROVA-2026'); await p.locator('#app').getByRole('button', { name: 'Entra' }).click(); await p.getByRole('button', { name: new RegExp('^' + chi) }).click(); await t(x, 1500); if (await p.locator('.foglio').count()) { await p.keyboard.press('Escape'); await t(x, 400); } };
const q = async (sql) => (await s.pg.query(sql)).rows;
const conta = async () => JSON.stringify((await q("select (select count(*) from privato.notifiche where genere='programma')::int promemoria, (select count(*) from privato.programma_widget)::int widget, (select count(*) from privato.membri)::int membri"))[0]);
const cattedrale = async () => { const r = await q("select to_char(quando at time zone 'Europe/Rome','HH24:MI') o from privato.notifiche where genere='programma' and titolo like '%Cattedrale sul mare%'"); return r.map((x) => x.o).join(',') || 'nessuno'; };
const F = (x) => x.p.locator('.foglio');
const cambia = async (x, ora) => { await vai(x, 'itinerario'); await x.p.locator('.tappa-corpo', { hasText: 'Cattedrale sul mare' }).evaluate((e) => e.click()); await F(x).getByRole('button', { name: 'Modifica' }).click(); await x.p.getByLabel('Inizio').fill(ora); await x.p.locator('.foglio-azioni .btn-primario').click(); };
const elimina = async (x) => { await vai(x, 'impostazioni'); await x.p.getByRole('button', { name: 'Elimina i dati del viaggio' }).click(); await F(x).getByLabel('Scrivi il codice del gruppo per confermare').fill('PROVA-2026'); await F(x).getByRole('button', { name: 'Elimina per tutti' }).click(); await t(x, 3000); };
try {
  const A = await telefono(b, 'A', { cfg: A2 }), G = await telefono(b, 'G', { cfg: A2 });
  await login(A, 'Antonio'); await login(G, 'Giulio'); await t(A, 4000);
  info('prima di eliminare:', await conta());
  await elimina(A); info('subito dopo:', await conta());
  await login(A, 'Antonio'); await t(A, 5000); const d = await conta(); ok('I2: chi ha eliminato rientra, promemoria e widget tornano', /"promemoria":29,"widget":1/.test(d), d);
  await elimina(A); await G.p.reload(); await t(G, 2000); await login(G, 'Giulio'); await t(G, 5000); const e = await conta(); ok('I2: rientra solo un altro telefono, tornano', /"promemoria":29,"widget":1/.test(e), e);
  // telefono rimasto indietro
  await login(A, 'Antonio'); await t(A, 3000); await G.p.reload(); await t(G, 4000);
  info('promemoria cattedrale in partenza:', await cattedrale());
  await G.p.goto('about:blank'); await cambia(A, '16:00'); await t(A, 4000); const base = await cattedrale(); info('dopo il cambio di A (16:00):', base);
  await G.c.route('**/rest/v1/rpc/cambiamenti**', async (r) => { await new Promise((k) => setTimeout(k, 8000)); await r.continue().catch(() => {}); });
  const chiamate = []; G.p.on('request', (r) => { const m = r.url().match(/rpc\/([a-z_]+)/); if (m) chiamate.push(m[1]); });
  await G.p.goto(A2.app); await t(G, 4000); const durante = await cattedrale(); ok('telefono rimasto indietro con rete lenta: non rimette i promemoria vecchi', durante === base, `durante lo scaricamento: ${durante} (atteso ${base}); chiamate: ${chiamate.join(',')}`);
  await t(G, 9000); info('dopo lo scaricamento:', await cattedrale()); await G.c.unroute('**/rest/v1/rpc/cambiamenti**');
  // m6
  await G.p.goto('about:blank'); await cambia(A, '17:00'); await t(A, 1500); await A.c.close(); await new Promise((k) => setTimeout(k, 2000));
  const m = await cattedrale(); ok('m6: app chiusa 1,5 s dopo il cambio, promemoria aggiornato (16:30)', m === '16:30', m);
} catch (e) { info('SCRIPT', e.message.slice(0, 400)); }
await chiudi(b); await s.chiudi(); process.exit(0);
