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
await prova('privato', async () => {
  await vai(A, 'biglietti'); await A.p.getByRole('button', { name: 'Aggiungi' }).first().click(); await F(A).locator('input[type=file]').setInputFiles(`${SCATTI}/finto.png`); await F(A).getByLabel('Nome', { exact: true }).fill('Biglietto finto'); await F(A).getByRole('tab', { name: 'Tutto il gruppo' }).click(); await F(A).locator('.foglio-azioni .btn-primario').click(); await t(A, 2500);
  await vai(G, 'biglietti'); await t(G, 2500); ok('condiviso: G lo vede', /Biglietto finto/.test(await G.p.locator('.pagina').innerText()));
  await G.p.locator('.riga-tutta', { hasText: 'Biglietto finto' }).click(); await t(G, 1500); info('G apre il condiviso, immagini:', await F(G).locator('img, canvas').count()); await G.p.keyboard.press('Escape'); await t(G, 400);
  await A.p.locator('.riga-tutta', { hasText: 'Biglietto finto' }).click(); await F(A).getByRole('button', { name: 'Rendi privato' }).click(); await t(A, 2000); await A.p.keyboard.press('Escape');
  await t(G, 9000); ok('tornato privato: sparisce da G (9 s)', !/Biglietto finto/.test(await G.p.locator('.pagina').innerText()));
  const resta = await G.p.evaluate(async () => { let n = 0; for (const { name } of await indexedDB.databases()) { const db = await new Promise((r) => { const o = indexedDB.open(name); o.onsuccess = () => r(o.result); }); for (const st of db.objectStoreNames) { const v = await new Promise((r) => { const o = db.transaction(st).objectStore(st).getAll(); o.onsuccess = () => r(o.result); }); n += v.filter((x) => x instanceof Blob || x?.blob instanceof Blob || x?.file instanceof Blob).length; } db.close(); } return n; });
  info('file rimasti nella memoria del telefono di G:', resta); await G.p.reload(); await t(G, 4000); info('G dopo ricarica, pagina:', (await G.p.locator('.pagina').innerText()).replace(/\s+/g, ' ')); info('record sul server:', JSON.stringify(await q("select tipo, id is not null ha_id, dati->>'visibile' visibile, dati->>'privato' privato, to_jsonb(r) - 'dati' meta from public.record r")).slice(0, 400)); if (await G.p.locator('.riga-tutta', { hasText: 'Biglietto finto' }).count()) { await G.p.locator('.riga-tutta', { hasText: 'Biglietto finto' }).click(); await t(G, 2500); info('G apre il biglietto tornato privato:', (await F(G).innerText()).replace(/\s+/g, ' ').slice(0, 160), 'immagini', await F(G).locator('img, canvas').count()); await G.p.screenshot({ path: `${SCATTI}/v14-privato-G.png` }); await G.p.keyboard.press('Escape'); }
});
await prova('uscita', async () => {
  await G.p.context().setOffline(true); await spesa(G, '7', 'In coda di G', { chi: 'Giulio' }); await vai(G, 'impostazioni'); await G.p.getByRole('button', { name: 'Esci', exact: true }).click(); await t(G, 500);
  const tx = (await F(G).innerText()).replace(/\s+/g, ' '); ok('uscita con modifiche in coda: avvisa', /non ancora inviat/.test(tx), tx.slice(0, 260)); await F(G).getByRole('button', { name: 'Resto' }).click(); await t(G, 500);
});
await prova('codice-personale', async () => {
  await vai(A, 'impostazioni'); await A.p.getByRole('button', { name: 'Mostra il codice' }).click(); await t(A, 600);
  const cod = ((await A.p.locator('.pagina, .foglio').allInnerTexts()).join(' ').match(/\b[A-Z0-9]{6}\b|\b\d{4,8}\b|[A-Z0-9]{4}-[A-Z0-9]{4}/g) ?? []).pop();
  const C = await telefono(b, 'C', { cfg: A2 }); await C.p.goto(A2.app); await C.p.getByLabel('Codice del gruppo').fill('PROVA-2026'); await C.p.locator('#app').getByRole('button', { name: 'Entra' }).click(); await C.p.getByRole('button', { name: /^Antonio/ }).click(); await t(C, 1200);
  ok('nome occupato: chiede il codice personale', /codice personale/i.test(await C.p.locator('#app').innerText()) && !(await C.p.locator('.barra-nav').count()));
  const campo = C.p.locator('#app input').last(), invia = C.p.locator('#app button[type=submit], #app .btn-primario').last();
  await campo.fill('000000'); await invia.click(); await t(C, 1200); ok('codice sbagliato: resta fuori', !(await C.p.locator('.barra-nav').count()), (await C.p.locator('#app [role=alert], #app [data-tono]').allInnerTexts()).join(' '));
  await campo.fill(cod); await invia.click(); await t(C, 2500); if (await C.p.locator('.foglio').count()) await C.p.keyboard.press('Escape'); ok('codice giusto: entra', (await C.p.locator('.barra-nav').count()) === 1, cod ? 'codice letto da Impostazioni' : 'codice non trovato'); await C.p.context().close();
});
await prova('elimina', async () => {
  await t(A, 7000); info('prima di eliminare:', await conta());
  await A.p.keyboard.press('Escape'); await t(A, 400); await vai(A, 'impostazioni'); await A.p.getByRole('button', { name: 'Elimina i dati del viaggio' }).click(); await F(A).getByLabel('Scrivi il codice del gruppo per confermare').fill('SBAGLIATO-1'); await F(A).getByRole('button', { name: 'Elimina per tutti' }).click(); await t(A, 1500);
  info('codice sbagliato, messaggio:', (await F(A).locator('[role=alert], [data-tono]').allInnerTexts()).join(' '), await conta());
  await F(A).getByLabel('Scrivi il codice del gruppo per confermare').fill('PROVA-2026'); await F(A).getByRole('button', { name: 'Elimina per tutti' }).click(); await t(A, 3000);
  info('dopo eliminazione:', await conta()); info('schermata di A:', (await A.p.locator('#app').innerText()).replace(/\s+/g, ' ').slice(0, 120));
  await G.p.context().setOffline(false); await t(G, 5000); info('schermata di G tornato in rete:', (await G.p.locator('#app').innerText()).replace(/\s+/g, ' ').slice(0, 200)); info('server dopo il ritorno di G:', await conta());
  await A.p.screenshot({ path: `${SCATTI}/v14-dopo-A.png` }); await G.p.screenshot({ path: `${SCATTI}/v14-dopo-G.png` });
  info('memoria di A dopo eliminazione, chiavi:', (await A.p.evaluate(() => Object.keys(localStorage))).join(', '));
  await login(A, 'Antonio'); await t(A, 10000); info('A rientrato dopo 10 s:', await conta());
});
await chiudi(b); await s.chiudi(); process.exit(0);
