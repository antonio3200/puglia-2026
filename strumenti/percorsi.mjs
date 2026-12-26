// Tracciati stradali veri (OSRM/OpenStreetMap) tra le tappe, semplificati per la mappa offline.
import fs from 'fs';
const v = JSON.parse(fs.readFileSync('src/dati/viaggio.json', 'utf8')), L = new Map(v.luoghi.map((l) => [l.id, l]));
const casa = v.luoghi.find((l) => l.tipo === 'casa'), PE = { lat: 42.4617, lon: 14.2161, id: 'pescara' };
const semplifica = (p, e) => { if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)]; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1e-9, d = Math.abs(dy * p[i][0] - dx * p[i][1] + b[0] * a[1] - b[1] * a[0]) / n; if (d > m) { m = d; k = i; } } return m > e ? [...semplifica(p.slice(0, k + 1), e).slice(0, -1), ...semplifica(p.slice(k), e)] : [a, b]; };
const out = [];
for (const g of v.giorni) {
  let t = v.attivita.filter((a) => a.giorno === g.data && a.luogo).map((a) => L.get(a.luogo));
  if (g.data === v.giorni[0].data) t = [PE, ...t]; else t = [casa, ...t];
  t.push(g.data === v.giorni.at(-1).data ? PE : casa);
  const gambe = t.slice(1).map((b, i) => [t[i], b]).filter(([a, b]) => Math.hypot(a.lat - b.lat, a.lon - b.lon) > 0.03);
  const r = await Promise.all(gambe.map(async ([a, b]) => { const j = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon.toFixed(2)},${a.lat.toFixed(2)};${b.lon.toFixed(2)},${b.lat.toFixed(2)}?overview=full&geometries=geojson`)).json(); console.log(g.data, a.id, b.id, Math.round(j.routes[0].distance / 1000) + ' km', Math.round(j.routes[0].duration / 60) + ' min'); return semplifica(j.routes[0].geometry.coordinates, 0.002).map((c) => c.map((x) => +x.toFixed(3))); }));
  r.forEach((punti) => out.push({ giorno: g.data, punti }));
}
fs.writeFileSync('src/app/percorsi.ts', `// Generato da strumenti/percorsi.mjs. Dati (c) OpenStreetMap contributors. [lon, lat]\nexport const PERCORSI: { giorno: string; punti: [number, number][] }[] = ${JSON.stringify(out)};\n`);
