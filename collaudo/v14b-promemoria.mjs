// Uscita con modifiche in coda, codice personale sul secondo telefono, biglietto tornato privato, "Elimina i dati del viaggio" e promemoria dopo
import { avviaServer } from '../supabase/dev-server.mjs';
import { A2, SCATTI, lancia, telefono, spesa, vai, ok, info, chiudi } from './comune.mjs';
const s = await avviaServer({ porta: 55002, silenzioso: true }); A2.app = 'http://127.0.0.1:4183/';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: A2 }), G = await telefono(b, 'G', { cfg: A2 });
const t = (x, ms = 800) => x.p.waitForTimeout(ms);
const login = async (x, chi) => { const p = x.p; await p.goto(A2.app); await p.getByLabel('Codice del gruppo').fill('PROVA-2026'); await p.locator('#app').getByRole('button', { name: 'Entra' }).click(); await p.getByRole('button', { name: new RegExp('^' + chi) }).click(); await t(x, 1500); if (await p.locator('.foglio').count()) { await p.keyboard.press('Escape'); await t(x, 400); } };
const q = async (sql) => (await s.pg.query(sql)).rows;
const conta = async () => JSON.stringify((await q("select (select count(*) from public.record)::int rec, (select count(*) from privato.notifiche where genere='programma')::int promemoria, (select count(*) from privato.programma_widget)::int widget, (select count(*) from privato.membri)::int membri"))[0]);
const F = (x) => x.p.locator('.foglio');
const prova = async (n, fn) => { try { await fn(); } catch (e) { info(`SCRIPT ${n}:`, e.message.split('\n')[0].slice(0, 200)); await A.p.screenshot({ path: `${SCATTI}/v14-${n}-A.png` }); await G.p.screenshot({ path: `${SCATTI}/v14-${n}-G.png` }); } };
await login(A, 'Antonio'); await login(G, 'Giulio');
await prova('privato35', async () => {
  await vai(A, 'biglietti'); await A.p.getByRole('button', { name: 'Aggiungi' }).first().click(); await F(A).locator('input[type=file]').setInputFiles(`${SCATTI}/finto.png`); await F(A).getByLabel('Nome', { exact: true }).fill('Biglietto finto'); await F(A).getByRole('tab', { name: 'Tutto il gruppo' }).click(); await F(A).locator('.foglio-azioni .btn-primario').click(); await t(A, 2000);
  await vai(G, 'altro'); await G.p.reload(); await t(G, 2500); await vai(G, 'biglietti'); ok('G lo vede', /Biglietto finto/.test(await G.p.locator('.pagina').innerText()));
  await A.p.locator('.riga-tutta', { hasText: 'Biglietto finto' }).click(); await F(A).getByRole('button', { name: 'Rendi privato' }).click(); await t(A, 2000); await A.p.keyboard.press('Escape');
  await t(G, 35000); ok('tornato privato: sparisce da G entro 35 s senza ricaricare', !/Biglietto finto/.test(await G.p.locator('.pagina').innerText()));
});
await prova('promemoria', async () => {
  info('prima:', await conta());
  await vai(A, 'impostazioni'); await A.p.getByRole('button', { name: 'Elimina i dati del viaggio' }).click(); await F(A).getByLabel('Scrivi il codice del gruppo per confermare').fill('SBAGLIATO-1'); await F(A).getByRole('button', { name: 'Elimina per tutti' }).click(); await t(A, 1500);
  info('foglio dopo codice sbagliato:', (await F(A).innerText()).replace(/\s+/g, ' '));
  await F(A).getByLabel('Scrivi il codice del gruppo per confermare').fill('PROVA-2026'); await F(A).getByRole('button', { name: 'Elimina per tutti' }).click(); await t(A, 3000);
  await login(A, 'Antonio'); await t(A, 15000); info('rientrato, dopo 15 s:', await conta());
  await A.p.evaluate(() => localStorage.removeItem('puglia-pianificato')); await A.p.reload(); await t(A, 10000); info('controprova, tolta la chiave puglia-pianificato e ricaricato:', await conta());
});
await chiudi(b); await s.chiudi(); process.exit(0);
