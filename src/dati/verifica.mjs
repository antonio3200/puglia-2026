// Controlla viaggio.json: riferimenti, sovrapposizioni, aperture. Uso: node src/dati/verifica.mjs
import { readFileSync } from 'node:fs';
const v = JSON.parse(readFileSync(new URL('./viaggio.json', import.meta.url), 'utf8'));
const min = (o) => { const [h, m] = o.split(':').map(Number); return h * 60 + m; };
const errori = [], avvisi = [];
const luoghi = new Map(v.luoghi.map((l) => [l.id, l]));
const att = new Map(v.attivita.map((a) => [a.id, a]));
for (const lista of [v.luoghi, v.attivita, v.pianiB, v.info, v.budget]) {
  const visti = new Set();
  for (const x of lista) { if (visti.has(x.id)) errori.push(`id doppio: ${x.id}`); visti.add(x.id); }
}
for (const a of v.attivita) {
  const ids = [a.luogo, ...a.alternative].filter(Boolean);
  if (a.tipo === 'pasto' && !a.fissa && ids.length < 3) errori.push(`${a.id}: meno di 2 alternative`);
  if (a.tipo === 'spostamento' && !a.spostamento) errori.push(`${a.id}: manca spostamento`);
  for (const id of ids) {
    const l = luoghi.get(id);
    if (!l) { errori.push(`${a.id}: luogo inesistente ${id}`); continue; }
    const o = l.orari[a.giorno];
    if (!o || o.stato !== 'verificato') { avvisi.push(`${a.id}: ${id} orario da confermare`); continue; }
    const ini = min(a.inizio), fine = ini + a.durata;
    const aperto = o.fasce.some(([x, y]) => a.tipo === 'pasto' ? ini >= min(x) && ini < min(y) : ini < min(y) && fine > min(x));
    if (!aperto) errori.push(`${a.id}: ${id} chiuso il ${a.giorno} alle ${a.inizio}`);
  }
}
for (const g of v.giorni) {
  const l = v.attivita.filter((a) => a.giorno === g.data).sort((x, y) => min(x.inizio) - min(y.inizio));
  for (let i = 1; i < l.length; i++)
    if (min(l[i - 1].inizio) + l[i - 1].durata > min(l[i].inizio)) errori.push(`sovrapposizione: ${l[i - 1].id} / ${l[i].id}`);
}
for (const p of v.pianiB) {
  if (!att.has(p.sostituisce)) errori.push(`${p.id}: attività inesistente ${p.sostituisce}`);
  if (p.luogo && !luoghi.has(p.luogo)) errori.push(`${p.id}: luogo inesistente ${p.luogo}`);
}
console.log(`${v.luoghi.length} luoghi, ${v.attivita.length} attività`);
console.log(`Da confermare (${avvisi.length}):\n  ` + avvisi.join('\n  '));
if (errori.length) { console.error('ERRORI:\n  ' + errori.join('\n  ')); process.exit(1); }
console.log('OK');
