// Cosa vede chi ha solo la chiave pubblica, che sta nell'app: nulla. node strumenti/prova-estraneo.mjs
import fs from 'node:fs';
const { url: U, chiave: K } = JSON.parse(fs.readFileSync(new URL('../src/app/online.json', import.meta.url), 'utf8'));
const chiama = async (p, o = {}) => { const r = await fetch(U + p, { signal: AbortSignal.timeout(15000), ...o, headers: { apikey: K, 'Content-Type': 'application/json', ...o.headers } }); return [r.status, await r.text()]; };
const mostra = async (nome, atteso, p, o) => { const [s, t] = await chiama(p, o).catch((e) => [0, e.message]); console.log(`${atteso(s, t) ? 'OK ' : 'NO '} ${nome} [${s}] ${t.slice(0, 130)}`); };
const chiuso = (s, t) => (s >= 400 && s < 500) || (s === 200 && t.trim() === '[]');
await mostra('record senza ingresso', chiuso, '/rest/v1/record?select=*');
await mostra('schema privato', chiuso, '/rest/v1/viaggi?select=*', { headers: { 'Accept-Profile': 'privato' } });
await mostra('widget senza codice', chiuso, '/functions/v1/widget');
await mostra('widget con codice inventato', (s) => s === 401, '/functions/v1/widget?c=ABCDEFGH12345678');
await mostra('notifiche senza segreto', chiuso, '/functions/v1/invia-notifiche', { method: 'POST' });
await mostra('pulizia senza segreto', chiuso, '/functions/v1/pulisci-file', { method: 'POST' });
const [s, t] = await chiama('/auth/v1/signup', { method: 'POST', body: '{}' }); let a; try { a = JSON.parse(t).access_token; } catch { /* sotto */ }
console.log(`${a ? 'OK ' : 'NO '} ingresso senza email [${s}]`);
if (a) { const h = { headers: { Authorization: `Bearer ${a}` } };
  await mostra('estraneo: record', chiuso, '/rest/v1/record?select=*', h); await mostra('estraneo: storico', chiuso, '/rest/v1/operazioni?select=*', h);
  await mostra('estraneo: codice sbagliato', (x, y) => /codice_errato|troppi/.test(y), '/rest/v1/rpc/entra', { ...h, method: 'POST', body: JSON.stringify({ p_codice: 'SBAGLIATO99', p_persona: 'giulio', p_codice_personale: null }) });
  await mostra('estraneo: file', chiuso, '/storage/v1/object/list/documenti', { ...h, method: 'POST', body: '{"prefix":""}' }); }
