// Genera le chiavi VAPID e il segreto delle funzioni in un file FUORI dal repository (o nella cartella privato/, ignorata da git).
//   node supabase/genera-chiavi.mjs [percorso]     predefinito: ../puglia-2026-segreti.env accanto al progetto
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const progetto = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(process.argv[2] ?? resolve(progetto, '../puglia-2026-segreti.env'));
const dentro = relative(progetto, file).replaceAll('\\', '/');
if (!dentro.startsWith('..') && !/^[A-Za-z]:/.test(dentro) && !dentro.startsWith('privato/')) {
  console.error('Scegli un percorso fuori dal repository: qui dentro finirebbe online.');
  process.exit(1);
}
if (existsSync(file)) {
  console.error(`${file} esiste già. Con chiavi nuove tutte le iscrizioni attuali smettono di funzionare: se è voluto, spostalo e rilancia.`);
  process.exit(1);
}
const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pubblica = Buffer.from(await crypto.subtle.exportKey('raw', publicKey)).toString('base64url');
const { d } = await crypto.subtle.exportKey('jwk', privateKey);
writeFileSync(file, `VAPID_PUBBLICA=${pubblica}\nVAPID_PRIVATA=${d}\n# mailto:... oppure https://... (lo vedono solo i servizi push)\nVAPID_CONTATTO=\nPUGLIA_SEGRETO_FUNZIONI=${randomBytes(32).toString('hex')}\n# indirizzo dell'app, senza barra finale\nORIGINE_APP=\n`, { mode: 0o600 });
console.log(`Chiavi scritte in ${file}\nChiave pubblica (questa può stare nell'app): ${pubblica}`);
