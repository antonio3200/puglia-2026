// Carica il codice su GitHub e la cartella dist su Vercel: node strumenti/pubblica.mjs. Con "vecchio" aggiorna anche il rimando su GitHub Pages
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), in_ = (n) => path.join(radice, 'privato', n);
const copia = (da, a) => { fs.rmSync(a, { recursive: true, force: true }); fs.cpSync(da, a, { recursive: true }); return a; };
const fai = (dove, riga) => { const r = spawnSync(riga, { cwd: dove, stdio: ['ignore', 'inherit', 'inherit'], shell: true }); if (r.status) { console.log('\nFermato qui: ' + riga); process.exit(1); } };
fai(radice, 'git push origin main');
// il collegamento al progetto si fa in una cartella a parte: nel sito entra solo cio' che c'e' in dist
fs.mkdirSync(in_('collegamento'), { recursive: true }); fai(in_('collegamento'), 'npx --yes vercel@latest link --yes --project vacanza-bari-2026');
const sito = copia(path.join(radice, 'dist'), in_('vercel')); fs.cpSync(path.join(in_('collegamento'), '.vercel'), path.join(sito, '.vercel'), { recursive: true });
fai(sito, 'npx --yes vercel@latest deploy --prod --yes');
if (process.argv[2] === 'vecchio') {
  const v = copia(path.join(radice, 'vecchio-indirizzo'), in_('pagine'));
  for (const r of ['git init -q -b gh-pages', 'git config user.name antonio3200', 'git config user.email 80314268+antonio3200@users.noreply.github.com', 'git config core.autocrlf false', 'git config credential.https://github.com.username antonio3200', 'git add -A', 'git commit -qm "Rimando al nuovo indirizzo"', 'git push --force https://github.com/antonio3200/puglia-2026.git gh-pages']) fai(v, r);
}
console.log('\nPubblicato: https://vacanza-bari-2026.vercel.app');
