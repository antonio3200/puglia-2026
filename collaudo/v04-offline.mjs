// Verifica 4: due telefoni senza rete, chiusura con coda, modifiche contemporanee, rete che cade a metà salvataggio
import { A1, SCATTI, lancia, telefono, entra, spesa, vai, saldiUI, pagina, ok, info, reset, chiudi } from './comune.mjs';
await reset(A1);
const b = await lancia();
const A = await telefono(b, 'A'), B = await telefono(b, 'B');
const conta = (t, x) => t.p.locator('.riga-tutta', { hasText: x }).count();
const stato = async (t) => (await t.p.locator('.stato-rete').first().innerText().catch(() => '?')).trim();
const pronto = (t) => t.p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
const offline = async (v) => { for (const t of [A, B]) await t.c.setOffline(v); };
const tappa = async (t, testo) => { await vai(t, 'itinerario'); await t.p.locator('.tappa-corpo', { hasText: testo }).first().evaluate((e) => e.click()); await t.p.waitForTimeout(400); };
const modificaTappa = async (t, testo, campi) => { await tappa(t, testo); await t.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); for (const [k, v] of Object.entries(campi)) await t.p.getByLabel(k, { exact: true }).fill(v); await t.p.locator('.foglio-azioni .btn-primario').click(); await t.p.waitForTimeout(500); await t.p.keyboard.press('Escape'); await t.p.waitForTimeout(300); };
const itin = async (t) => { await vai(t, 'itinerario', 600); return (await t.p.locator('.giornata').innerText()).replace(/\s+/g, ' '); };
try {
  await entra(A, 'Antonio'); await entra(B, 'Giulio');
  await pronto(A); await pronto(B); await A.p.waitForTimeout(2500);
  await offline(true);
  await spesa(A, '50', 'Offline di A'); await spesa(B, '20', 'Offline di B');
  info('stato A:', await stato(A), '| stato B:', await stato(B));
  // chiusura completa e riapertura senza rete con modifiche in coda
  await A.p.close(); A.p = await A.c.newPage(); A.p.setDefaultTimeout(8000);
  await A.p.goto(`${A.cfg.app}?ora=2026-12-29T14:40#/spese`); await A.p.waitForSelector('.barra-nav');
  ok('riaperto senza rete: la spesa in coda c\'è', (await conta(A, 'Offline di A')) === 1, await stato(A));
  await offline(false); await A.p.waitForTimeout(7000);
  await vai(A, 'spese', 2500); await vai(B, 'spese', 2500);
  for (const t of [A, B]) ok(`${t.nome}: entrambe una volta sola`, (await conta(t, 'Offline di A')) === 1 && (await conta(t, 'Offline di B')) === 1, await stato(t));
  // stessa attività: campi diversi
  await offline(true);
  await modificaTappa(A, 'Porto e centro', { Inizio: '14:30' });
  await modificaTappa(B, 'Porto e centro', { 'Cosa si fa': 'Porto col gelato' });
  await offline(false); await A.p.waitForTimeout(6000);
  let ia = await itin(A), ib = await itin(B);
  ok('campi diversi sulla stessa attività: restano entrambi', /14:30[^0-9]*[0-9h]*\s*Porto col gelato/.test(ia) && /14:30[^0-9]*[0-9h]*\s*Porto col gelato/.test(ib), ia.slice(ia.indexOf('13:00'), ia.indexOf('13:00') + 120));
  // stesso campo
  await offline(true);
  await modificaTappa(A, 'Porto col gelato', { 'Cosa si fa': 'Titolo di A' });
  await modificaTappa(B, 'Porto col gelato', { 'Cosa si fa': 'Titolo di B' });
  await A.c.setOffline(false); await A.p.waitForTimeout(3500); await B.c.setOffline(false); await B.p.waitForTimeout(5000); await A.p.waitForTimeout(2500);
  ia = await itin(A); ib = await itin(B);
  ok('stesso campo: i due telefoni convergono', ia.match(/Titolo di [AB]/)?.[0] === ib.match(/Titolo di [AB]/)?.[0], `${ia.match(/Titolo di [AB]/)?.[0]} / ${ib.match(/Titolo di [AB]/)?.[0]} (nessun avviso di conflitto atteso dal contratto)`);
  // rete che cade dopo che il server ha già salvato
  let tagli = 0;
  await A.p.route('**/rest/v1/rpc/applica', async (route) => { if (tagli < 1) { tagli++; await route.fetch(); return route.abort('connectionreset'); } return route.continue(); });
  await spesa(A, '7', 'Taglio dopo salvataggio'); await A.p.waitForTimeout(6000);
  await vai(B, 'spese', 2500);
  ok('risposta persa: nessun doppione', (await conta(A, 'Taglio dopo salvataggio')) === 1 && (await conta(B, 'Taglio dopo salvataggio')) === 1, `tagli=${tagli} A=${await stato(A)}`);
  await A.p.unroute('**/rest/v1/rpc/applica');
  // rete che cade prima che arrivi, per tutte le richieste, poi ricarica a metà
  await A.p.route('http://127.0.0.1:55001/**', (route) => route.abort('internetdisconnected'));
  await spesa(A, '8', 'Server irraggiungibile'); await A.p.waitForTimeout(2500);
  info('server irraggiungibile, stato A:', await stato(A), '| riga:', (await A.p.locator('.riga-tutta', { hasText: 'Server irraggiungibile' }).innerText()).replace(/\s+/g, ' '));
  await A.p.screenshot({ path: `${SCATTI}/v04-server-giu.png` });
  await A.p.reload(); await A.p.waitForSelector('.barra-nav'); await vai(A, 'spese', 800);
  ok('ricarica con server giù: la spesa resta', (await conta(A, 'Server irraggiungibile')) === 1);
  await A.p.unroute('http://127.0.0.1:55001/**'); await A.p.locator('.stato-rete').first().click(); await A.p.waitForTimeout(5000); await vai(B, 'spese', 2500);
  ok('server tornato: arriva una volta sola', (await conta(B, 'Server irraggiungibile')) === 1 && (await conta(A, 'Server irraggiungibile')) === 1, await stato(A));
  ok('saldi uguali sui due telefoni', JSON.stringify(await saldiUI(A)) === JSON.stringify(await saldiUI(B)));
  // uno elimina, l'altro modifica offline la stessa spesa
  await offline(true);
  await vai(A, 'spese'); await A.p.locator('.riga-tutta', { hasText: 'Offline di B' }).click(); await A.p.locator('.foglio').getByRole('button', { name: 'Elimina' }).click();
  await vai(B, 'spese'); await B.p.locator('.riga-tutta', { hasText: 'Offline di B' }).click(); await B.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); await B.p.getByLabel('Importo in euro').fill('25'); await B.p.locator('.foglio-azioni .btn-primario').click(); await B.p.waitForTimeout(500);
  await A.c.setOffline(false); await A.p.waitForTimeout(3500); await B.c.setOffline(false); await B.p.waitForTimeout(5000);
  await vai(B, 'spese', 2000);
  info('elimina contro modifica -> su B la spesa compare', String(await conta(B, 'Offline di B')), 'volte; avviso su B:', (await B.p.locator('[role=status]').allInnerTexts()).join(' / ') || 'nessuno', '| stato B:', await stato(B));
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v04-errore.png` }); }
await chiudi(b);
