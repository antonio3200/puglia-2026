// Porta i conti dell'app dentro le Edge Function: il widget deve mostrare gli stessi numeri, con lo stesso codice.
//   node supabase/copia-condivisi.mjs            aggiorna le copie
//   node supabase/copia-condivisi.mjs --verifica fallisce se sono rimaste indietro
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const qui = (p) => fileURLToPath(new URL(p, import.meta.url));
const COPIE = [['../src/core/conti.ts', 'functions/_shared/conti.ts'], ['../src/tipi.ts', 'functions/_shared/tipi.ts']];

/** Coppie [percorso della copia, contenuto atteso] */
export const attese = () => COPIE.map(([da, a]) => [qui(a),
  `// COPIA di ${da.replace('../', '')}: non modificare qui, eseguire "node supabase/copia-condivisi.mjs"\n`
  + readFileSync(qui(da), 'utf8').replaceAll('\r\n', '\n').replace(/from '\.\.\/tipi'/g, "from './tipi.ts'")]);
export const indietro = () => attese().filter(([p, t]) => { try { return readFileSync(p, 'utf8').replaceAll('\r\n', '\n') !== t; } catch { return true; } }).map(([p]) => p);

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--verifica')) {
    const v = indietro();
    if (v.length) { console.error(`Da aggiornare con "node supabase/copia-condivisi.mjs":\n${v.join('\n')}`); process.exit(1); }
  } else for (const [p, t] of attese()) writeFileSync(p, t);
}
