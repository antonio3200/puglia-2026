// Carica il codice su main e la cartella dist su gh-pages: node strumenti/pubblica.mjs
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), sito = path.join(radice, 'privato', 'pagine');
const git = (dove, ...a) => { const r = spawnSync('git', a, { cwd: dove, stdio: 'inherit' }); if (r.status) { console.log('\nFermato qui: git ' + a[0] + '. Torna nella chat e scrivi "fermo".'); process.exit(1); } };
const indirizzo = 'https://github.com/antonio3200/puglia-2026.git';
console.log('\n== Codice'); git(radice, 'push', '-u', 'origin', 'main');
console.log('\n== Sito'); fs.rmSync(sito, { recursive: true, force: true }); fs.cpSync(path.join(radice, 'dist'), sito, { recursive: true });
git(sito, 'init', '-q', '-b', 'gh-pages');
for (const [k, v] of [['user.name', 'antonio3200'], ['user.email', '80314268+antonio3200@users.noreply.github.com'], ['core.autocrlf', 'false'], ['credential.https://github.com.username', 'antonio3200']]) git(sito, 'config', k, v);
git(sito, 'add', '-A'); git(sito, 'commit', '-qm', 'Sito'); git(sito, 'push', '--force', indirizzo, 'gh-pages');
console.log('\nCaricato. Torna nella chat e scrivi "caricato".');
