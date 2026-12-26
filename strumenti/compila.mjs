// Compila l'app per il sito: node strumenti/compila.mjs [cartella]. Usa i valori pubblici di src/app/online.json
import { spawnSync } from 'node:child_process'; import fs from 'node:fs';
const v = JSON.parse(fs.readFileSync(new URL('../src/app/online.json', import.meta.url), 'utf8')), out = process.argv[2] ?? 'dist';
const r = spawnSync(`npx vite build --outDir "${out}" --emptyOutDir`, { shell: true, stdio: 'inherit', env: { ...process.env, BASE_APP: process.env.BASE_APP ?? '/puglia-2026/', VITE_SUPABASE_URL: v.url, VITE_SUPABASE_CHIAVE: v.chiave, VITE_VAPID_PUBBLICA: v.vapid } });
if (r.status) process.exit(r.status); fs.writeFileSync(`${out}/.nojekyll`, '');
