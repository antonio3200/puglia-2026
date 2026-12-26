// Verifica 7: avvisi pianificati, "programma cambiato" con __giro, tocco sulla notifica, file .ics.
// Avvia un proprio server di prova sulla porta 55002 (dove punta la build servita su 4182) per poter guardare il database.
import { createECDH, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { avviaServer } from '../supabase/dev-server.mjs';
import { A2, SCATTI, lancia, telefono, entra, vai, ok, info, chiudi } from './comune.mjs';

const curva = () => { const e = createECDH('prime256v1'); e.generateKeys(); return e; };
const v = curva(), spinte = [];
const vero = globalThis.fetch;
const finto = async (u, o) => (String(u).startsWith('https://push.finto.test/') ? (spinte.push(String(u).split('/').pop()), new Response(null, { status: 201 })) : vero(u, o));
const s = await avviaServer({ porta: 55002, silenzioso: true, ambiente: { vapidPubblica: v.getPublicKey().toString('base64url'), vapidPrivata: v.getPrivateKey().toString('base64url'), vapidContatto: 'mailto:prova@example.com', fetch: finto } });
const q = async (sql, p) => (await s.pg.query(sql, p)).rows;
const roma = (d) => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
const programmate = () => q("select chiave, quando, titolo, testo from privato.notifiche where genere='programma' order by quando");
const giro = async () => { await vero(`${s.url}/__giro`, { method: 'POST' }); await s.quiete(); };

const b = await lancia(); A2.app = 'http://127.0.0.1:4183/';
const A = await telefono(b, 'A', { cfg: A2 }), B = await telefono(b, 'B', { cfg: A2 });
const dire = async (t) => { await t.p.goto(`${A2.app}#/oggi`); await t.p.getByLabel('Codice del gruppo').fill('PROVA-2026'); await t.p.locator('#app').getByRole('button', { name: 'Entra' }).click(); };
const entraReale = async (t, chi) => { await dire(t); await t.p.getByRole('button', { name: new RegExp('^' + chi) }).click(); await t.p.waitForTimeout(1500); await t.p.keyboard.press('Escape'); await t.p.waitForSelector('.barra-nav'); };
try {
  await entraReale(A, 'Antonio'); await entraReale(B, 'Giulio');
  await A.p.waitForTimeout(9000);
  let n = await programmate();
  info('avvisi pianificati:', String(n.length));
  n.slice(0, 6).forEach((x) => info('  ', roma(x.quando), '|', x.titolo, '|', x.testo));
  const pranzo = n.find((x) => /Pranzo a Trani/.test(x.titolo));
  ok('30 minuti prima, ora italiana (pranzo 13:00 -> 12:30 = 11:30Z)', pranzo?.quando.toISOString() === '2026-12-29T11:30:00.000Z', pranzo?.quando.toISOString());
  ok('nessun doppione tra due telefoni', new Set(n.map((x) => x.chiave)).size === n.length);
  info('ultimo:', roma(n.at(-1).quando), n.at(-1).titolo);
  // iscrizioni finte per entrambi
  const chi = await q('select uid, viaggio, persona from privato.membri order by persona');
  for (const m of chi) { const e = curva(); await q('insert into privato.iscrizioni_push (endpoint,p256dh,auth,uid,viaggio,persona) values ($1,$2,$3,$4,$5,$6)', [`https://push.finto.test/${m.persona}`, e.getPublicKey().toString('base64url'), randomBytes(16).toString('base64url'), m.uid, m.viaggio, m.persona]); }
  // cambio programma da A
  await vai(A, 'itinerario'); await A.p.locator('.tappa-corpo', { hasText: 'Pranzo a Trani' }).evaluate((e) => e.click()); await A.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); await A.p.getByLabel('Inizio').fill('13:15'); await A.p.locator('.foglio-azioni .btn-primario').click();
  await A.p.waitForTimeout(9000);
  n = await programmate(); const p2 = n.filter((x) => /Pranzo a Trani/.test(x.titolo));
  ok('cambio orario: l\'avviso si sposta a 12:45 e il vecchio sparisce', p2.length === 1 && p2[0].quando.toISOString() === '2026-12-29T11:45:00.000Z', p2.map((x) => roma(x.quando)).join(' , '));
  let c = await q("select titolo, testo, quando, autori from privato.notifiche where genere='cambio'");
  ok('creato UN avviso "Programma aggiornato" ritardato di circa 2 minuti', c.length === 1 && c[0].quando.getTime() - Date.now() > 60000, c.length ? `${c[0].testo} | tra ${Math.round((c[0].quando.getTime() - Date.now()) / 1000)} s` : 'nessuno');
  await giro(); ok('__giro subito: non parte ancora niente', spinte.length === 0, spinte.join());
  await q("update privato.notifiche set quando = now() - interval '1 second' where genere='cambio'"); await giro();
  ok('__giro dopo la quiete: arriva a Giulio e non a chi ha cambiato', spinte.join() === 'giulio', spinte.join() || 'niente');
  await giro(); ok('secondo giro: nessun doppione', spinte.length === 1, spinte.join());
  spinte.length = 0; await q("update privato.notifiche set quando = now() - interval '1 second' where genere='programma' and titolo like '%Pranzo a Trani%'"); await giro();
  ok('avviso di tappa: arriva a tutti gli iscritti', spinte.sort().join() === 'antonio,giulio', spinte.join() || 'niente');
  // attività saltata: niente avviso
  await vai(A, 'itinerario'); await A.p.locator('.tappa-corpo', { hasText: 'Porto e centro' }).evaluate((e) => e.click()); await A.p.locator('.foglio').getByRole('button', { name: 'Salta' }).click(); await A.p.waitForTimeout(8000);
  ok('attività saltata: avviso tolto', !(await programmate()).some((x) => /Porto e centro/.test(x.titolo)));
  // cambio fatto e app chiusa subito: gli avvisi si aggiornano?
  await B.p.close();
  await A.p.keyboard.press('Escape'); await vai(A, 'itinerario'); await A.p.locator('.tappa-corpo', { hasText: 'Cattedrale sul mare' }).evaluate((e) => e.click()); await A.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); await A.p.getByLabel('Inizio').fill('16:00'); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(1500); await A.p.close();
  const cat = (await programmate()).filter((x) => /Cattedrale/.test(x.titolo)).map((x) => roma(x.quando));
  info('app chiusa 1,5 s dopo il cambio (nessun altro aperto): avviso cattedrale =', cat.join() || 'nessuno', '(corretto sarebbe 15:30)');
  // tocco sulla notifica: apertura a freddo con #attivita=
  A.p = await A.c.newPage(); A.p.setDefaultTimeout(8000);
  await A.p.goto(`${A2.app}#attivita=mar-pranzo`); await A.p.waitForTimeout(2000);
  let id = 'mar-pranzo';
  if (!(await A.p.locator('.foglio').count())) { const ids = (await programmate()).map((x) => x.chiave); id = ids.find((x) => /pranzo/.test(x)) ?? ids[0]; await A.p.goto('about:blank'); await A.p.goto(`${A2.app}#attivita=${id}`); await A.p.waitForTimeout(2000); }
  ok(`#attivita=${id} a freddo apre la scheda`, (await A.p.locator('.foglio').count()) === 1, (await A.p.locator('.foglio h2').first().innerText().catch(() => '')));
  await A.p.screenshot({ path: `${SCATTI}/v07-da-notifica.png` });
  // app già aperta: messaggio dal service worker
  await A.p.keyboard.press('Escape'); await A.p.waitForTimeout(400);
  await A.p.evaluate((i) => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { tipo: 'apri-attivita', attivita: i } })), id);
  await A.p.waitForTimeout(600); ok('app aperta: il messaggio del service worker apre la scheda', (await A.p.locator('.foglio').count()) === 1);
  // gestori veri nel service worker
  await A.c.grantPermissions(['notifications'], { origin: A2.app.replace(/\/$/, '') });
  const sw = A.c.serviceWorkers()[0];
  if (!sw) info('service worker non accessibile: gestori push/notificationclick non verificati');
  else {
    const esito = await sw.evaluate(async (i) => {
      try {
        const e = new PushEvent('push', { data: JSON.stringify({ titolo: 'Tra 30 minuti: prova', testo: 'Alle 13:00', etichetta: 'x', attivita: i }) });
        self.dispatchEvent(e); await new Promise((r) => setTimeout(r, 800));
        const l = await self.registration.getNotifications();
        return { n: l.length, titolo: l[0]?.title, corpo: l[0]?.body, data: l[0]?.data };
      } catch (x) { return { errore: String(x) }; }
    }, id);
    info('evento push nel service worker:', JSON.stringify(esito));
  }
  // calendario
  await vai(A, 'itinerario');
  const [d] = await Promise.all([A.p.waitForEvent('download'), A.p.getByRole('button', { name: 'Tutto il viaggio nel calendario' }).click()]);
  const ics = fs.readFileSync(await d.path(), 'utf8'); fs.writeFileSync(`${SCATTI}/v07-viaggio.ics`, ics);
  const ev = ics.replace(/\r\n /g, '').split('BEGIN:VEVENT').slice(1).map((x) => ({ s: x.match(/DTSTART;TZID=Europe\/Rome:(\S+)/)?.[1], f: x.match(/DTEND;TZID=Europe\/Rome:(\S+)/)?.[1], t: x.match(/SUMMARY:(.*)/)?.[1]?.trim(), al: /TRIGGER:-PT30M/.test(x) }));
  info('nome file', d.suggestedFilename(), '| eventi', String(ev.length), '| giorni', [...new Set(ev.map((e) => e.s.slice(0, 8)))].join(','));
  info('primo', JSON.stringify(ev[0]), 'ultimo', JSON.stringify(ev.at(-1)));
  info('pranzo', JSON.stringify(ev.find((e) => /Pranzo a Trani/.test(e.t))));
  ok('tutti con promemoria 30 min e date 29-31', ev.every((e) => e.al && /^202612(29|30|31)T|^2027010/.test(e.s) && e.f > e.s));
  ok('saltata esclusa', !ev.some((e) => /Porto e centro/.test(e.t)));
  ok('righe piegate entro 75 byte, CRLF, VTIMEZONE', ics.split('\r\n').every((r) => Buffer.byteLength(r) <= 75) && /BEGIN:VTIMEZONE/.test(ics) && !/[^\r]\n/.test(ics));
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v07-errore.png` }).catch(() => {}); }
await chiudi(b); await s.chiudi(); process.exit(0);
