// Verifica 11: ricerca di dati personali e segreti in sorgenti, build e copia d'emergenza. Stampa solo il tipo e il file, con il valore mascherato.
import fs from 'node:fs';
import path from 'node:path';
const R = 'C:/Users/anton/Progetti/puglia-2026';
const extra = process.argv.slice(2);
const radici = ['src', 'supabase', 'public', 'strumenti', 'dist', 'dist-emergenza', 'index.html', 'emergenza.html', 'CONTRATTO.md', 'package.json', 'vite.config.ts', ...extra];
const file = [];
const gira = (p) => { if (!fs.existsSync(p)) return; const s = fs.statSync(p); if (s.isDirectory()) { if (/node_modules|\.temp|[\\/]font$/.test(p)) return; for (const f of fs.readdirSync(p)) gira(path.join(p, f)); } else if (!/\.(png|woff2|jpg)$/.test(p)) file.push(p); };
for (const r of radici) gira(path.isAbsolute(r) ? r : path.join(R, r));
const REGOLE = {
  'cellulare italiano': /(?<![\d.\w-])(?:\+39[\s.]?)?3[1-9]\d[\s.]?\d{3}[\s.]?\d{3,4}(?![\d.\w])/g,
  email: /[a-z0-9._%+-]+@[a-z0-9.-]+\.(?:it|com|net|org|eu|io)\b/gi,
  IBAN: /\bIT\d{2}\s?[A-Z]\s?\d{10}\s?[A-Z0-9]{12}\b/g,
  'chiave privata': /BEGIN (?:EC |RSA )?PRIVATE KEY|sb_secret_[A-Za-z0-9_-]{8,}|VAPID_PRIVATA\s*[=:]\s*['"]?[A-Za-z0-9_-]{30,}/g,
  'JWT': /eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/g,
  'codice di prova': /PROVA-?2026/g,
  'indirizzo Supabase reale': /https:\/\/[a-z0-9]{20}\.supabase\.co/g,
  'chiave pubblicabile': /sb_publishable_[A-Za-z0-9_-]{8,}/g,
  'password o codice in chiaro': /(?:wifiPassword|accesso|codiceGruppo|CODICE_GRUPPO)\s*[:=]\s*['"][^'"{}$]{4,}['"]/g,
};
const maschera = (s) => (s.length > 12 ? s.slice(0, 6) + '...' + s.slice(-3) : s.slice(0, 4) + '...');
console.log('file esaminati', file.length);
const tot = {};
for (const f of file) {
  const t = fs.readFileSync(f, 'utf8'), nome = f.replace(/\\/g, '/').replace(R + '/', '');
  for (const [k, re] of Object.entries(REGOLE)) {
    const m = [...new Set(t.match(re) ?? [])];
    if (m.length) (tot[k] ??= []).push(`${nome}: ${m.slice(0, 4).map(maschera).join(' , ')}${m.length > 4 ? ` (+${m.length - 4})` : ''}`);
  }
}
for (const k of Object.keys(REGOLE)) console.log(`${k}: ${tot[k] ? tot[k].length + ' file' : 'niente'}`), tot[k]?.slice(0, 12).forEach((x) => console.log('     ' + x));
// telefoni nei contenuti: devono essere di attività, e nessuno di una persona
const v = JSON.parse(fs.readFileSync(path.join(R, 'src/dati/viaggio.json'), 'utf8'));
const tel = [...v.luoghi, ...v.info].filter((x) => x.telefono).map((x) => `${x.tipo ?? x.categoria}:${x.nome ?? x.titolo}:${x.telefono}`);
console.log('telefoni nei contenuti', tel.length); tel.filter((x) => /:\s*(\+39\s?)?3/.test(x)).forEach((x) => console.log('     CELLULARE ' + x));
const casa = v.luoghi.find((l) => l.tipo === 'casa'); console.log('casa: indirizzo=', casa.indirizzo ?? '(assente)', 'telefono=', casa.telefono ?? '(assente)', 'coordinate=', casa.lat, casa.lon);
