// Supabase in miniatura per provare l'app senza rete, account o Docker. Tutto in memoria, solo dati finti.
//
//   node supabase/dev-server.mjs            http://127.0.0.1:54999, codice del gruppo PROVA-2026
//   PORTA=... CODICE=... node supabase/dev-server.mjs
//
// Applica le migrazioni vere in PGlite ed esegue ogni richiesta con il ruolo e i claims di chi la fa:
// le regole di accesso sono quelle che girerebbero su Supabase. Il canale in tempo reale non c'è:
// usare creaStore({ url, chiave: 'prova', tempoReale: false, intervallo: 1000 }).
//
// Utili nei test: POST /__reset svuota tutto, POST /__giro fa ciò che pg_cron fa ogni minuto, GET /__salute.

import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { gestisci as inviaNotifiche } from './functions/invia-notifiche/handler.ts';
import { gestisci as pulisciFile } from './functions/pulisci-file/handler.ts';
import { gestisci as widget } from './functions/widget/handler.ts';

const qui = (p) => fileURLToPath(new URL(p, import.meta.url));
const FUNZIONI = { widget, 'invia-notifiche': inviaNotifiche, 'pulisci-file': pulisciFile };
const MASSIMO_CORPO = 25 * 1024 * 1024;

/** Errore con stato HTTP e corpo nel formato del servizio imitato */
class Risposta extends Error {
  constructor(stato, corpo) { super(corpo.message ?? corpo.msg ?? ''); this.stato = stato; this.corpo = corpo; }
}

/**
 * @param {{ porta?: number, codice?: string, durataToken?: number, ambiente?: object, silenzioso?: boolean }} [opzioni]
 * "ambiente" sostituisce le impostazioni delle Edge Function (chiavi VAPID, fetch).
 */
export async function avviaServer({ porta = 54999, codice = 'PROVA-2026', durataToken = 3600, ambiente = {}, silenzioso = false } = {}) {
  const pg = await PGlite.create({ extensions: { pgcrypto } });
  await pg.exec(readFileSync(qui('sviluppo/finta-supabase.sql'), 'utf8'));
  for (const f of readdirSync(qui('migrations')).filter((x) => x.endsWith('.sql')).sort()) {
    await pg.exec(readFileSync(qui(`migrations/${f}`), 'utf8'));
  }
  // le parti vere stanno solo nel database: qui bastano testi finti
  await pg.exec(`insert into privato.missioni select s || n, s, 'Prova ' || n, 'Testo di prova per ' || s || '.', 'Un suono qualsiasi.' from unnest(array['grancassa', 'rullante', 'piatti', 'clarinetto', 'flicorno', 'bombardino']) s, generate_series(1, 2) n`);
  const firmaJwt = randomBytes(32);
  const chiaveSegreta = `sb_secret_${randomBytes(12).toString('hex')}`;
  const segreto = randomBytes(16).toString('hex');
  let rinnovi = new Map(); // refresh token -> utente
  let url = '';

  const prepara = async () => {
    await pg.query('select privato.imposta_codice($1, p_costo => 5)', [codice]);
    await pg.query("select vault.create_secret($1, 'puglia_url'), vault.create_secret($2, 'puglia_segreto_funzioni')", [url, segreto]);
  };
  const azzera = async () => {
    await pg.exec(`
      truncate public.record, public.operazioni, privato.membri, privato.tentativi, privato.file_da_cancellare, privato.iscrizioni_push,
        privato.notifiche, privato.notifiche_inviate, privato.codici_widget, privato.programma_widget, privato.banda, privato.concerti, storage.objects, net.richieste;
      delete from auth.users;
      update privato.persone set codice_hash = null;
      update privato.viaggi set epoca = epoca + 1;`);
    rinnovi = new Map();
    await prepara();
  };

  // ------------------------------------------------------------ identità

  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const firma = (t) => createHmac('sha256', firmaJwt).update(t).digest();
  const jwt = (claims) => { const t = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}`; return `${t}.${firma(t).toString('base64url')}`; };

  /** Ruolo e claims di chi chiama, come farebbe il gateway */
  function identita(req) {
    if (req.headers.apikey === chiaveSegreta) return { ruolo: 'service_role', claims: { role: 'service_role' } };
    const t = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (!t || t === req.headers.apikey) return { ruolo: 'anon', claims: { role: 'anon' } };
    const [testa, corpo, f] = t.split('.');
    const attesa = firma(`${testa}.${corpo}`), data = Buffer.from(f ?? '', 'base64url');
    if (attesa.length !== data.length || !timingSafeEqual(attesa, data)) throw new Risposta(401, { code: 'PGRST301', message: 'JWT non valido' });
    const claims = JSON.parse(Buffer.from(corpo, 'base64url').toString());
    if (claims.exp * 1000 < Date.now()) throw new Risposta(401, { code: 'PGRST303', message: 'JWT expired' });
    return { ruolo: 'authenticated', claims };
  }
  /** Esegue con il ruolo di chi chiama: è qui che le regole di accesso contano davvero */
  const come = (chi, fai) => pg.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(chi.claims)]);
    await tx.exec(`set local role ${chi.ruolo}`);
    return fai(tx);
  });

  function sessione(utente) {
    const adesso = Math.floor(Date.now() / 1000);
    const rinnovo = randomBytes(16).toString('hex');
    rinnovi.set(rinnovo, utente);
    return {
      access_token: jwt({ sub: utente, role: 'authenticated', aud: 'authenticated', is_anonymous: true, iat: adesso, exp: adesso + durataToken, session_id: randomUUID() }),
      token_type: 'bearer', expires_in: durataToken, expires_at: adesso + durataToken, refresh_token: rinnovo,
      user: { id: utente, aud: 'authenticated', role: 'authenticated', email: '', phone: '', is_anonymous: true, app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() },
    };
  }

  async function auth(req, percorso, params, corpo) {
    if (percorso === 'signup') {
      const dati = JSON.parse(corpo.toString() || '{}');
      if (dati.email || dati.phone) throw new Risposta(422, { code: 422, error_code: 'signup_disabled', msg: 'Solo accessi anonimi' });
      const { rows: [u] } = await pg.query('insert into auth.users (is_anonymous) values (true) returning id');
      return sessione(u.id);
    }
    if (percorso === 'token' && params.get('grant_type') === 'refresh_token') {
      const t = JSON.parse(corpo.toString() || '{}').refresh_token;
      const utente = rinnovi.get(t);
      if (!utente || !(await pg.query('select 1 from auth.users where id = $1', [utente])).rows.length) {
        throw new Risposta(400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' });
      }
      rinnovi.delete(t);
      return sessione(utente);
    }
    if (percorso === 'logout') return null;
    if (percorso === 'user') {
      const { claims } = identita(req);
      if (!claims.sub) throw new Risposta(401, { code: 401, error_code: 'no_authorization', msg: 'Serve un accesso' });
      return { id: claims.sub, aud: 'authenticated', role: 'authenticated', is_anonymous: true };
    }
    throw new Risposta(404, { code: 404, msg: `auth: ${percorso} non imitato` });
  }

  // ------------------------------------------------------------ database

  const nomeSicuro = (n) => {
    if (!/^[a-z_]+$/.test(n)) throw new Risposta(400, { code: 'PGRST100', message: `nome non valido: ${n}` });
    return n;
  };
  const firme = new Map();
  async function parametri(funzione) {
    if (!firme.has(funzione)) {
      const { rows } = await pg.query(`
        select format_type(p.prorettype, null) as torna,
               (select json_object_agg(p.proargnames[i], format_type(p.proargtypes[i - 1], null)) from generate_series(1, p.pronargs) i) as tipi
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`, [funzione]);
      if (rows[0]) firme.set(funzione, rows[0]);
    }
    return firme.get(funzione);
  }
  async function rpc(chi, funzione, corpo) {
    const f = await parametri(nomeSicuro(funzione));
    const dati = JSON.parse(corpo.toString() || '{}');
    if (!f || Object.keys(dati).some((k) => !(k in (f.tipi ?? {})))) {
      throw new Risposta(404, { code: 'PGRST202', message: `Could not find the function public.${funzione}(${Object.keys(dati).join(', ')}) in the schema cache` });
    }
    const valori = [];
    const argomenti = Object.entries(dati).map(([k, v]) => {
      const tipo = f.tipi[k];
      if (v === null) return `${k} => null::${tipo}`;
      valori.push(tipo === 'jsonb' || typeof v === 'object' ? JSON.stringify(v) : String(v));
      const p = `$${valori.length}::text`;
      return `${k} => ${tipo.endsWith('[]') ? `array(select jsonb_array_elements_text(${p}::jsonb))::${tipo}` : `${p}::${tipo}`}`;
    });
    const r = await come(chi, (tx) => tx.query(`select public.${funzione}(${argomenti.join(', ')}) as r`, valori));
    return f.torna === 'void' ? null : r.rows[0].r;
  }
  /** Il poco di PostgREST che serve a provare le letture dirette */
  async function leggi(chi, tabella, params) {
    const operatori = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };
    const colonne = (params.get('select') || '*').split(',').map((c) => (c === '*' ? '*' : nomeSicuro(c))).join(', ');
    const valori = [], dove = [];
    let ordine = '', limite = '';
    for (const [k, v] of params) {
      if (k === 'select') continue;
      if (k === 'limit') { limite = ` limit ${Number.parseInt(v, 10)}`; continue; }
      if (k === 'order') {
        ordine = ` order by ${v.split(',').map((o) => { const [c, verso] = o.split('.'); return `${nomeSicuro(c)} ${verso === 'desc' ? 'desc' : 'asc'}`; }).join(', ')}`;
        continue;
      }
      const [op, ...resto] = v.split('.');
      if (!operatori[op]) throw new Risposta(400, { code: 'PGRST100', message: `filtro non imitato: ${v}` });
      valori.push(resto.join('.'));
      dove.push(`${nomeSicuro(k)}::text ${operatori[op]} $${valori.length}`);
    }
    return (await come(chi, (tx) => tx.query(`select ${colonne} from public.${nomeSicuro(tabella)}${dove.length ? ` where ${dove.join(' and ')}` : ''}${ordine}${limite}`, valori))).rows;
  }
  /** Scritture dirette: devono essere respinte dai permessi del database, non da questo server */
  async function scriviDiretto(chi, metodo, tabella, corpo) {
    const t = nomeSicuro(tabella);
    const sql = metodo === 'DELETE' ? `delete from public.${t}` : metodo === 'PATCH' ? `update public.${t} set viaggio = viaggio`
      : `insert into public.${t} select * from jsonb_populate_record(null::public.${t}, $1::text::jsonb)`;
    await come(chi, (tx) => tx.query(sql, metodo === 'POST' ? [corpo.toString()] : []));
    return null;
  }

  // ------------------------------------------------------------ storage

  const erroreFile = (stato, nome, message) => new Risposta(400, { statusCode: String(stato), error: nome, message });
  async function storage(req, res, chi, percorso, corpo) {
    const m = /^object\/(?:authenticated\/)?([^/]+)\/?(.*)$/.exec(percorso);
    if (!m) throw erroreFile(404, 'not_found', 'percorso non imitato');
    const [, bucket, nome] = m;
    if (req.method === 'POST' || req.method === 'PUT') {
      const { rows: [b] } = await pg.query('select * from storage.buckets where id = $1', [bucket]);
      if (!b) throw erroreFile(404, 'Bucket not found', 'Bucket not found');
      let byte = corpo, mime = req.headers['content-type'];
      if (mime?.startsWith('multipart/form-data')) {
        const file = [...(await new Response(corpo, { headers: { 'Content-Type': mime } }).formData()).values()].find((v) => typeof v !== 'string');
        byte = Buffer.from(await file.arrayBuffer());
        mime = file.type;
      }
      if (byte.length > b.file_size_limit) throw erroreFile(413, 'Payload too large', 'The object exceeded the maximum allowed size');
      if (!b.allowed_mime_types.includes(mime)) throw erroreFile(415, 'invalid_mime_type', `mime type ${mime} is not supported`);
      await come(chi, (tx) => tx.query('insert into storage.objects (bucket_id, name, owner_id, metadata, contenuto) values ($1, $2, $3, $4, $5)',
        [bucket, nome, chi.claims.sub ?? null, { size: byte.length, mimetype: mime }, byte]));
      return { Id: randomUUID(), Key: `${bucket}/${nome}` };
    }
    if (req.method === 'GET') {
      const { rows: [o] } = await come(chi, (tx) => tx.query('select metadata, contenuto from storage.objects where bucket_id = $1 and name = $2', [bucket, nome]));
      if (!o) throw erroreFile(404, 'not_found', 'Object not found');
      res.writeHead(200, { 'Content-Type': o.metadata.mimetype, 'Content-Length': o.contenuto.length });
      res.end(Buffer.from(o.contenuto));
      return undefined;
    }
    if (req.method === 'DELETE') {
      const { prefixes } = JSON.parse(corpo.toString());
      return (await come(chi, (tx) => tx.query('delete from storage.objects where bucket_id = $1 and name = any ($2) returning name', [bucket, prefixes]))).rows;
    }
    throw erroreFile(404, 'not_found', 'metodo non imitato');
  }

  // ------------------------------------------------------------ Edge Function e pg_net

  const impostazioni = () => ({ url, chiave: chiaveSegreta, segreto, fetch: globalThis.fetch, ...ambiente });
  /** Le chiamate che il database ha chiesto a pg_net partono dopo la transazione, come quelle vere */
  let inUscita = Promise.resolve();
  const svuotaRete = () => {
    inUscita = inUscita.then(async () => {
      const { rows } = await pg.query('delete from net.richieste returning url, headers, body');
      for (const r of rows) {
        const u = new URL(r.url);
        const nome = u.pathname.split('/').at(-1);
        await FUNZIONI[nome](new Request(r.url, { method: 'POST', headers: r.headers, body: JSON.stringify(r.body) }), impostazioni());
      }
    }).catch((e) => console.error('dev-server, funzione:', e));
    return inUscita;
  };

  // ------------------------------------------------------------ http

  const STATI = { 42501: 403, 23503: 409, 23505: 409, '42P01': 404, 42883: 404 };
  function errorePostgres(e, ruolo) {
    const stato = /^PT\d{3}$/.test(e.code) ? Number(e.code.slice(2)) : e.code === '42501' && ruolo === 'anon' ? 401
      : STATI[e.code] ?? (/^(22|P0001)/.test(e.code) ? 400 : 500);
    return new Risposta(stato, { code: e.code, message: e.message, hint: e.hint ?? null, details: e.detail ?? null });
  }
  async function gestisci(req, res) {
    const u = new URL(req.url, 'http://x');
    const [, servizio, versione, ...resto] = u.pathname.split('/').map(decodeURIComponent);
    const percorso = resto.join('/');
    const pezzi = [];
    let lungo = 0;
    for await (const c of req) {
      lungo += c.length;
      if (lungo > MASSIMO_CORPO) throw new Risposta(413, { message: 'troppo grande' });
      pezzi.push(c);
    }
    const corpo = Buffer.concat(pezzi);

    if (servizio === '__salute') return { ok: true };
    if (servizio === '__reset') { await azzera(); return { ok: true }; }
    if (servizio === '__giro') { await pg.query('select privato.giro()'); await svuotaRete(); return { ok: true }; }
    if (servizio === 'functions' && FUNZIONI[percorso]) {
      const richiesta = new Request(url + req.url, {
        method: req.method, headers: Object.entries(req.headers).map(([k, v]) => [k, String(v)]), ...(corpo.length ? { body: corpo } : {}),
      });
      const r = await FUNZIONI[percorso](richiesta, impostazioni());
      // le funzioni decidono da sole chi può leggerle da una pagina web
      for (const h of ['Origin', 'Headers', 'Methods']) res.removeHeader(`Access-Control-Allow-${h}`);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return undefined;
    }
    if (versione !== 'v1') throw new Risposta(404, { message: 'non trovato' });
    if (servizio === 'auth') return auth(req, percorso, u.searchParams, corpo);
    const chi = identita(req);
    try {
      if (servizio === 'storage') return await storage(req, res, chi, percorso, corpo);
      if (servizio !== 'rest') throw new Risposta(404, { message: 'non trovato' });
      if (percorso.startsWith('rpc/')) return await rpc(chi, percorso.slice(4), corpo);
      return req.method === 'GET' ? await leggi(chi, percorso, u.searchParams) : await scriviDiretto(chi, req.method, percorso, corpo);
    } catch (e) {
      if (e instanceof Risposta || !e.code) throw e;
      if (servizio !== 'storage') throw errorePostgres(e, chi.ruolo);
      if (e.code === '23505') throw erroreFile(409, 'Duplicate', 'The resource already exists');
      if (e.code === '42501') throw erroreFile(403, 'Unauthorized', 'new row violates row-level security policy');
      throw erroreFile(500, 'Internal', e.message);
    } finally { void svuotaRete(); }
  }

  const server = createServer((req, res) => {
    // aperto a tutte le pagine: è un server di prova, in ascolto solo su questo computer
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] ?? '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS' && !req.url.startsWith('/functions/')) { res.writeHead(204).end(); return; }
    gestisci(req, res).then((r) => {
      if (r === undefined) return;
      if (r === null) { res.writeHead(204).end(); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(r));
    }).catch((e) => {
      if (!(e instanceof Risposta)) console.error('dev-server:', e);
      if (!res.headersSent) res.writeHead(e.stato ?? 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(e.corpo ?? { message: String(e.message ?? e) }));
    });
  });
  await new Promise((ok, no) => { server.once('error', no); server.listen(porta, '127.0.0.1', ok); });
  url = `http://127.0.0.1:${server.address().port}`;
  await prepara();
  if (!silenzioso) console.log(`Supabase di prova su ${url}  codice del gruppo: ${codice}`);

  return {
    url, chiave: 'prova', codice, chiaveSegreta, segreto, pg, azzera,
    /** aspetta che le funzioni chiamate dal database abbiano finito */
    quiete: svuotaRete,
    chiudi: async () => {
      server.closeAllConnections();
      await new Promise((ok) => { server.close(ok); });
      await inUscita;
      await pg.close();
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { PORTA, CODICE, VAPID_PUBBLICA, VAPID_PRIVATA, VAPID_CONTATTO } = process.env;
  const s = await avviaServer({
    ...(PORTA ? { porta: Number(PORTA) } : {}), ...(CODICE ? { codice: CODICE } : {}),
    ambiente: { vapidPubblica: VAPID_PUBBLICA, vapidPrivata: VAPID_PRIVATA, vapidContatto: VAPID_CONTATTO },
  });
  setInterval(() => { fetch(`${s.url}/__giro`, { method: 'POST' }).catch(() => {}); }, 30_000);
}
