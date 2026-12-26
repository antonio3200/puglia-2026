// Scrive src/app/online.json con i soli valori pubblici: node strumenti/valori-pubblici.mjs <chiave sb_publishable_...>
import fs from 'node:fs';
const chiave = process.argv[2] ?? ''; if (!/^sb_publishable_[\w-]+$/.test(chiave)) throw new Error('Serve la chiave pubblica sb_publishable_...');
const v = Object.fromEntries(fs.readFileSync(new URL('../privato/online/pubblica.env', import.meta.url), 'utf8').trim().split('\n').map((r) => r.trim().split(/=(.*)/s).slice(0, 2)));
fs.writeFileSync(new URL('../src/app/online.json', import.meta.url), JSON.stringify({ url: v.VITE_SUPABASE_URL, chiave, vapid: v.VITE_VAPID_PUBBLICA }, null, 2) + '\n');
console.log('scritto src/app/online.json');
