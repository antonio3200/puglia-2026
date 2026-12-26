// Verifica 9: ogni locale proposto (principale, alternative, piani B) contro giorno e orario della tappa
import fs from 'node:fs';
const v = JSON.parse(fs.readFileSync(new URL('../src/dati/viaggio.json', import.meta.url), 'utf8'));
const L = new Map(v.luoghi.map((l) => [l.id, l]));
const m = (o) => +o.slice(0, 2) * 60 + +o.slice(3);
const giorni = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
console.log(v.giorni.map((g) => `${g.data}=${giorni[new Date(g.data + 'T12:00:00Z').getUTCDay()]} alba ${g.alba} tramonto ${g.tramonto}`).join(' ; '));
const problemi = [], conferme = [];
let coppie = 0;
const controlla = (a, id, ruolo, durata = a.durata) => {
  const l = L.get(id); if (!l) return problemi.push(`${a.id}: luogo inesistente ${id}`);
  coppie++;
  const o = l.orari[a.giorno], i = m(a.inizio), f = i + durata, dove = `${a.giorno.slice(8)} ${a.inizio}-${String(Math.floor(f / 60)).padStart(2, '0')}:${String(f % 60).padStart(2, '0')} [${a.id}] ${ruolo} ${l.nome}`;
  if (!o) return conferme.push(`${dove}: nessun orario in archivio (stato luogo ${l.stato})`);
  if (!o.fasce.length) return problemi.push(`${dove}: CHIUSO quel giorno`);
  const fascia = o.fasce.find(([x, y]) => i >= m(x) && i < m(y));
  if (!fascia) problemi.push(`${dove}: non aperto all'inizio (fasce ${o.fasce.map((x) => x.join('-')).join(' e ')})`);
  else if (f > m(fascia[1])) problemi.push(`${dove}: chiude alle ${fascia[1]} prima della fine della tappa (${o.stato})`);
  if (o.stato === 'da confermare' || l.stato === 'da confermare') conferme.push(`${dove}: orario ${o.stato}, luogo ${l.stato}`);
};
for (const a of v.attivita) { if (a.luogo) controlla(a, a.luogo, 'principale'); for (const x of a.alternative) controlla(a, x, 'alternativa'); }
for (const p of v.pianiB) { const a = v.attivita.find((x) => x.id === p.sostituisce); if (p.luogo) controlla({ ...a, giorno: p.giorno }, p.luogo, 'piano B', p.durata); }
console.log('coppie tappa-locale controllate:', coppie);
console.log('PROBLEMI', problemi.length); problemi.forEach((x) => console.log('  ' + x));
console.log('DA CONFERMARE', conferme.length); conferme.forEach((x) => console.log('  ' + x));
// sovrapposizioni e buchi negativi nel programma base
for (const g of v.giorni) { const l = v.attivita.filter((a) => a.giorno === g.data).sort((a, b) => m(a.inizio) - m(b.inizio)); l.forEach((a, i) => { if (i && m(l[i - 1].inizio) + l[i - 1].durata > m(a.inizio)) console.log('SOVRAPPOSTE', g.data, l[i - 1].id, a.id); if (a.spostamento && a.durata < a.spostamento.minuti) console.log('TRATTA PIU CORTA DEL VIAGGIO', a.id, a.durata, a.spostamento.minuti); }); }
// prenotazioni
for (const a of v.attivita) if (a.luogo && L.get(a.luogo)?.prenotazione === 'obbligatoria' && !a.prenotare) console.log('prenotazione obbligatoria senza promemoria', a.id);
