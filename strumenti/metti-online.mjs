// Mette online il database e le funzioni su Supabase. Lo lancia chi possiede l'account:
//   node strumenti/metti-online.mjs <ref-del-progetto> <indirizzo-app>
// Chiavi e codice del gruppo nascono qui e restano in privato/online/, che git ignora. Si può rilanciare senza danni.
import { spawnSync } from 'node:child_process'; import { randomInt } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [ref, indirizzo] = process.argv.slice(2);
if (!/^[a-z]{20}$/.test(ref ?? '') || !/^https:\/\/[\w.-]+\/[\w-]+$/.test(indirizzo ?? '')) { console.error('Uso: node strumenti/metti-online.mjs <ref> <https://utente.github.io/progetto>'); process.exit(1); }
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(radice, 'privato/online'); fs.mkdirSync(dir, { recursive: true });
const esegui = (titolo, comando, args, muto) => { console.log(`\n== ${titolo}`); const r = spawnSync([comando, ...args].join(' '), { cwd: radice, shell: true, stdio: muto ? ['inherit', 'pipe', 'inherit'] : 'inherit' }); if (r.status !== 0) { if (muto) console.error(String(r.stdout ?? '').slice(0, 800)); console.error(`\nFermato qui: ${titolo}. Copia il messaggio qui sopra nella chat.`); process.exit(1); } };
const supa = (titolo, ...a) => esegui(titolo, 'npx', ['--yes', 'supabase@3.8.0', ...a]);
const segreti = path.join(dir, 'segreti.env'), codice = path.join(dir, 'codice-gruppo.txt'), sql = path.join(dir, 'configura.sql');
if (!fs.existsSync(segreti)) {
  esegui('Creo le chiavi', 'node', ['supabase/genera-chiavi.mjs', 'privato/online/segreti.env'], true);
  fs.writeFileSync(segreti, fs.readFileSync(segreti, 'utf8').replace('VAPID_CONTATTO=', `VAPID_CONTATTO=${indirizzo}`).replace('ORIGINE_APP=', `ORIGINE_APP=${new URL(indirizzo).origin}`));
}
if (!fs.existsSync(codice)) { const L = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; fs.writeFileSync(codice, `LUCI-${Array.from({ length: 8 }, (_, i) => (i === 4 ? '-' : '') + L[randomInt(L.length)]).join('')}`); }
const env = Object.fromEntries(fs.readFileSync(segreti, 'utf8').split('\n').filter((r) => /^[A-Z_]+=/.test(r)).map((r) => [r.slice(0, r.indexOf('=')), r.slice(r.indexOf('=') + 1).trim()]));
const voce = (nome, valore) => `do $q$ declare i uuid; begin select id into i from vault.secrets where name = '${nome}'; if i is null then perform vault.create_secret('${valore}', '${nome}'); else perform vault.update_secret(i, '${valore}'); end if; end $q$;\n`;
supa('Accesso a Supabase: si apre il browser', 'login');
supa('Collego il progetto', 'link', '--project-ref', ref);
supa('Creo le tabelle e le regole di accesso', 'db', 'push', '--remote');
supa('Carico i segreti delle funzioni', 'secrets', 'set', '--env-file', 'privato/online/segreti.env');
supa('Pubblico le funzioni', 'functions', 'deploy', 'widget', 'invia-notifiche', 'pulisci-file', '--use-api', '--no-verify-jwt');
fs.writeFileSync(sql, `select privato.imposta_codice('${fs.readFileSync(codice, 'utf8').trim()}');\n${voce('puglia_url', `https://${ref}.supabase.co`)}${voce('puglia_segreto_funzioni', env.PUGLIA_SEGRETO_FUNZIONI)}`);
try { supa('Imposto il codice del gruppo', 'db', 'query', '--remote', '--file', 'privato/online/configura.sql'); } finally { fs.rmSync(sql, { force: true }); }
fs.writeFileSync(path.join(dir, 'pubblica.env'), `VITE_SUPABASE_URL=https://${ref}.supabase.co\nVITE_VAPID_PUBBLICA=${env.VAPID_PUBBLICA}\n`);
console.log('\nFatto. Torna nella chat e scrivi "fatto".');
