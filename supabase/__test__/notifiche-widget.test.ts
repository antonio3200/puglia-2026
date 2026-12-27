import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { riepilogo } from '../../src/core/conti';
import type { Rec } from '../../src/tipi';
import { cifra, daBase64url, firma, inBase64url } from '../functions/_shared/webpush';
import { gestisci as widget } from '../functions/widget/handler';
import { avviaServer, chiamate, randomUUID, spesa, type Server } from './aiuti';

let s: Server;
let c: ReturnType<typeof chiamate>;
const ORIGINE = 'https://app.esempio.test';
/** I servizi push finti: ricevono, e rispondono con lo stato scelto dal test */
const ricevute: { endpoint: string; corpo: Uint8Array; testate: Headers }[] = [];
let statoPush: Record<string, number> = {};
const fetchFinto = (async (u: RequestInfo | URL, i?: RequestInit) => {
  const url = String(u);
  if (!url.startsWith('https://push.finto.test/')) return fetch(u, i);
  ricevute.push({ endpoint: url, corpo: new Uint8Array(await new Response(i!.body).arrayBuffer()), testate: new Headers(i!.headers) });
  return new Response(null, { status: statoPush[url] ?? 201 });
}) as typeof fetch;

const EC = { name: 'ECDH', namedCurve: 'P-256' };
async function vapid() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  return { chiavi: k, pubblica: inBase64url(await crypto.subtle.exportKey('raw', k.publicKey)), privata: (await crypto.subtle.exportKey('jwk', k.privateKey)).d!, contatto: 'https://app.esempio.test' };
}
let v: Awaited<ReturnType<typeof vapid>>;
beforeAll(async () => {
  v = await vapid();
  s = await avviaServer({ porta: 0, silenzioso: true, ambiente: { vapidPubblica: v.pubblica, vapidPrivata: v.privata, vapidContatto: v.contatto, fetch: fetchFinto, origine: ORIGINE } });
  c = chiamate(s);
}, 60_000);
afterAll(() => s.chiudi());
beforeEach(async () => { await s.azzera(); ricevute.length = 0; statoPush = {}; });

/** Il telefono: le sue chiavi, e come decifra ciò che gli arriva */
async function telefono(token: string, nome: string) {
  const k = await crypto.subtle.generateKey(EC, true, ['deriveBits']) as CryptoKeyPair;
  const pubblica = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const endpoint = `https://push.finto.test/${nome}`;
  expect((await c.rpc(token, 'iscrivi_push', { p_endpoint: endpoint, p_p256dh: inBase64url(pubblica), p_auth: inBase64url(auth) })).stato).toBe(204);
  const hkdf = async (sale: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) => new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: sale as BufferSource, info: info as BufferSource }, await crypto.subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, ['deriveBits']), n * 8));
  const te = (t: string) => new TextEncoder().encode(t);
  const leggi = async (b: Uint8Array) => {
    const sale = b.slice(0, 16), sua = b.slice(21, 86), cifrato = b.slice(86);
    const comune = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', sua, EC, false, []) }, k.privateKey, 256));
    const ikm = await hkdf(auth, comune, Buffer.concat([te('WebPush: info\0'), pubblica, sua]), 32);
    const aes = await crypto.subtle.importKey('raw', await hkdf(sale, ikm, te('Content-Encoding: aes128gcm\0'), 16) as BufferSource, 'AES-GCM', false, ['decrypt']);
    const chiaro = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: await hkdf(sale, ikm, te('Content-Encoding: nonce\0'), 12) as BufferSource }, aes, cifrato));
    return JSON.parse(new TextDecoder().decode(chiaro.slice(0, -1)));
  };
  return { endpoint, arrivate: () => Promise.all(ricevute.filter((r) => r.endpoint === endpoint).map((r) => leggi(r.corpo))) };
}
const giro = () => c.manda('/__giro');
const scadono = (genere: string) => s.pg.query("update privato.notifiche set quando = now() - interval '1 second' where genere = $1", [genere]);
const FRA_POCO = (min: number) => new Date(Date.now() + min * 60_000).toISOString();

describe('web push', () => {
  it("rifà l'esempio della RFC 8291", async () => {
    const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', b = daBase64url(pub);
    const jwk = { kty: 'EC', crv: 'P-256', x: inBase64url(b.slice(1, 33)), y: inBase64url(b.slice(33)) };
    const chiavi = {
      publicKey: await crypto.subtle.importKey('jwk', jwk, EC, true, []),
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, EC, false, ['deriveBits']),
    };
    const r = await cifra('When I grow up, I want to be a watermelon', {
      p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    }, { chiavi, sale: daBase64url('DGv6ra1nlYgDCS1FRnbzlw') });
    expect(inBase64url(r)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  });
  it('la firma VAPID si verifica con la chiave pubblica', async () => {
    const t = /^vapid t=(.+)\.(.+), k=(.+)$/.exec(await firma('https://push.finto.test/abc', v))!;
    expect(t[3]).toBe(v.pubblica);
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, v.chiavi.publicKey, daBase64url(t[2]!), new TextEncoder().encode(t[1]!))).toBe(true);
    expect(JSON.parse(Buffer.from(t[1]!.split('.')[1]!, 'base64url').toString())).toMatchObject({ aud: 'https://push.finto.test', sub: v.contatto });
  });
});

describe('notifiche', () => {
  it('mezz’ora prima: a ogni persona una volta sola, su tutti i suoi dispositivi, e mai due volte', async () => {
    const a = await c.membro('antonio'), pc = await c.membro('antonio'), g = await c.membro('giulio');
    const [t1, t2, t3] = [await telefono(a.token, 'a-tel'), await telefono(pc.token, 'a-pc'), await telefono(g.token, 'g')];
    const lista = [{ attivita: 'trani', quando: FRA_POCO(5), titolo: 'Tra 30 minuti: Trani', testo: 'Ore 15:30' }, { attivita: 'bari', quando: FRA_POCO(90), titolo: 'Bari', testo: '' }];
    await c.rpc(a.token, 'pianifica_notifiche', { p_lista: lista, p_versione: 0 });
    await giro();
    expect(ricevute).toEqual([]);
    await s.pg.exec("update privato.notifiche set quando = now() - interval '1 second' where chiave = 'trani'");
    await Promise.all([giro(), giro(), giro()]);
    for (const t of [t1, t2, t3]) expect(await t.arrivate()).toEqual([{ titolo: 'Tra 30 minuti: Trani', testo: 'Ore 15:30', etichetta: 'attivita-trani', attivita: 'trani' }]);
    expect(ricevute[0]!.testate.get('content-encoding')).toBe('aes128gcm');
    // ripianificare non fa ripartire ciò che è già arrivato
    await c.rpc(g.token, 'pianifica_notifiche', { p_lista: lista, p_versione: 0 });
    await giro();
    expect(ricevute).toHaveLength(3);
  });

  it('la nuova pianificazione sostituisce la vecchia; le ore senza fuso sono italiane', async () => {
    const { token } = await c.membro('antonio');
    const p = (l: object[]) => c.rpc(token, 'pianifica_notifiche', { p_lista: l, p_versione: 0 });
    await p([{ attivita: 'a', quando: '2099-12-29T10:00', titolo: 'A', testo: '' }, { attivita: 'b', quando: '2099-12-29T11:00:00Z', titolo: 'B', testo: '' }, { attivita: 'passata', quando: '2020-01-01T10:00', titolo: 'no', testo: '' }]);
    await p([{ attivita: 'a', quando: '2099-12-29T09:00:00Z', titolo: 'A2', testo: '' }]);
    const { rows } = await s.pg.query<{ chiave: string; titolo: string; quando: Date }>('select chiave, titolo, quando from privato.notifiche');
    expect(rows).toEqual([{ chiave: 'a', titolo: 'A2', quando: new Date('2099-12-29T09:00:00Z') }]);
  });

  it('programma cambiato: una sola notifica per serie, non a chi ha cambiato, dopo un po’ di quiete', async () => {
    const a = await c.membro('antonio'), g = await c.membro('giulio'), r = await c.membro('raffaella');
    const [ta, tg, tr] = [await telefono(a.token, 'a'), await telefono(g.token, 'g'), await telefono(r.token, 'r')];
    for (let i = 0; i < 6; i++) await c.applica(a.token, 'attivita', `x${i}`, { inizio: '10:00' });
    await c.applica(a.token, 'spesa', 's', spesa());
    await giro();
    expect(ricevute).toEqual([]);
    const { rows } = await s.pg.query<{ fra: number }>("select extract(epoch from quando - now())::int as fra from privato.notifiche where genere = 'cambio'");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.fra).toBeGreaterThan(100);
    await scadono('cambio');
    await giro();
    expect(await ta.arrivate()).toEqual([]);
    expect((await tg.arrivate()).map((m) => m.testo)).toEqual(['Antonio ha cambiato il programma. Apri per vedere le novità.']);
    // la serie dopo, in due: arriva a tutti
    await c.applica(a.token, 'attivita', 'y', { inizio: '10:00' });
    await c.applica(g.token, 'attivita', 'y', { inizio: '11:00' });
    await scadono('cambio');
    await giro();
    expect((await ta.arrivate()).map((m) => m.testo)).toEqual(['Antonio e Giulio hanno cambiato il programma. Apri per vedere le novità.']);
    expect(await tr.arrivate()).toHaveLength(2);
  });

  it('iscrizioni scadute tolte; guasti passeggeri ritentati, al massimo tre volte', async () => {
    const a = await c.membro('antonio'), g = await c.membro('giulio');
    const ta = await telefono(a.token, 'a'), tg = await telefono(g.token, 'g');
    statoPush = { [ta.endpoint]: 410, [tg.endpoint]: 503 };
    await c.rpc(a.token, 'pianifica_notifiche', { p_lista: [{ attivita: 't', quando: FRA_POCO(5), titolo: 'T', testo: '' }], p_versione: 0 });
    await scadono('programma');
    for (let i = 0; i < 5; i++) await giro();
    expect(ricevute.filter((r) => r.endpoint === ta.endpoint)).toHaveLength(1);
    expect(ricevute.filter((r) => r.endpoint === tg.endpoint)).toHaveLength(3);
    expect((await s.pg.query<{ endpoint: string }>('select endpoint from privato.iscrizioni_push')).rows).toEqual([{ endpoint: tg.endpoint }]);
  });

  it('di prova: arriva subito, solo a chi la chiede, e solo se ha attivato le notifiche', async () => {
    const a = await c.membro('antonio'), g = await c.membro('giulio');
    expect((await c.rpc(a.token, 'notifica_di_prova')).corpo).toMatchObject({ hint: 'non_trovato', message: 'Prima attiva le notifiche su questo dispositivo' });
    const ta = await telefono(a.token, 'a'), tg = await telefono(g.token, 'g');
    await c.rpc(a.token, 'notifica_di_prova');
    await c.rpc(a.token, 'notifica_di_prova');
    await s.quiete();
    expect((await ta.arrivate()).map((m) => m.titolo)).toEqual(['Le notifiche funzionano']);
    expect(await tg.arrivate()).toEqual([]);
  });

  it('uscendo o disattivando non arriva più niente', async () => {
    const a = await c.membro('antonio'), g = await c.membro('giulio');
    const ta = await telefono(a.token, 'a');
    await telefono(g.token, 'g');
    await c.rpc(g.token, 'cancella_push', { p_endpoint: ta.endpoint }); // quella di un altro: non si tocca
    expect((await s.pg.query('select 1 from privato.iscrizioni_push')).rows).toHaveLength(2);
    await c.rpc(g.token, 'esci');
    await c.rpc(a.token, 'cancella_push', { p_endpoint: ta.endpoint });
    expect((await s.pg.query('select 1 from privato.iscrizioni_push')).rows).toHaveLength(0);
  });

  it('le funzioni di servizio rifiutano chi non ha il segreto', async () => {
    for (const f of ['invia-notifiche', 'pulisci-file']) {
      for (const x of [undefined, '', 'sbagliato', `${s.segreto}x`]) expect((await fetch(`${s.url}/functions/v1/${f}`, { method: 'POST', headers: x === undefined ? {} : { 'x-segreto': x } })).status).toBe(401);
      expect((await fetch(`${s.url}/functions/v1/${f}`, { method: 'POST', headers: { 'x-segreto': s.segreto } })).status).toBe(200);
    }
  });
});

describe('widget', () => {
  const chiedi = (codice: string, opz: { formato?: string; intestazione?: boolean; origine?: string } = {}) => fetch(
    `${s.url}/functions/v1/widget?${new URLSearchParams({ ...(opz.intestazione ? {} : { c: codice }), ...(opz.formato ? { formato: opz.formato } : {}) })}`,
    { headers: { ...(opz.intestazione ? { 'x-codice-widget': codice } : {}), ...(opz.origine ? { Origin: opz.origine } : {}) } });
  async function prepara(scenario: 'cinque' | null = 'cinque') {
    const { token } = await c.membro('antonio');
    if (scenario) await c.applica(token, 'impostazioni', 'impostazioni', { scenario });
    await c.applica(token, 'spesa', 'a', spesa({ titolo: 'TITOLO-SPESA' }));
    await c.applica(token, 'spesa', 'b', spesa({ centesimi: 2000, pagatoDa: 'valentina' }));
    await c.applica(token, 'spesa', 'c', spesa({ centesimi: 1000, pagatoDa: 'filippo' }));
    await c.applica(token, 'spesa', 'via', spesa({ centesimi: 77777 }));
    await c.applica(token, 'spesa', 'via', {}, 'elimina');
    await c.applica(token, 'casa', 'casa', { indirizzo: 'INDIRIZZO-SEGRETO' });
    await c.rpc(token, 'pubblica_widget', { p_versione: 99, p_lista: [
      { titolo: 'Panzerotto da Cosimo', inizio: '2026-12-29T19:45', fine: '2026-12-29T21:00', luogo: 'Pizzeria di Cosimo' },
      { titolo: 'Trani', inizio: '2026-12-29T15:00', fine: '2026-12-29T18:00', luogo: 'Porto' },
      { titolo: 'Polignano', inizio: '2026-12-30T09:00', fine: '2026-12-30T12:00', luogo: 'Lama Monachile' }] });
    return { token, codice: (await c.rpc(token, 'crea_codice_widget')).corpo as string };
  }
  const alle = (codice: string, quando: string, formato = '') => widget(new Request(`https://x.test/widget?c=${codice}${formato}`), { url: s.url, chiave: s.chiaveSegreta, fetch }, new Date(quando));

  it('prossima tappa, tappa in corso e conti uguali a quelli dell’app; nient’altro', async () => {
    const { token, codice } = await prepara();
    const r = await (await alle(codice, '2026-12-29T16:00:00Z')).json();
    expect(r).toEqual({
      prossima: { titolo: 'Panzerotto da Cosimo', inizio: expect.any(String), fine: expect.any(String), luogo: 'Pizzeria di Cosimo' },
      inCorso: { titolo: 'Trani', inizio: expect.any(String), fine: expect.any(String), luogo: 'Porto' },
      tappe: expect.any(Array), mossa: expect.stringMatching(/ ti deve [\d,]+ €$/), banda: { consegnate: 0, mia: null },
      pagato: 5000, media: 1600, saldo: 3400, testoSaldo: 'Devi ricevere 34,00 €', aggiornato: '2026-12-29T16:00:00.000Z',
    });
    expect(new Date(r.prossima.inizio).toISOString()).toBe('2026-12-29T18:45:00.000Z');
    const righe = (await c.leggi(token, 'record?tipo=eq.spesa&eliminato=eq.false')).corpo as Rec<'spesa'>[];
    expect(r).toMatchObject((({ pagato, media, saldo }) => ({ pagato, media, saldo }))(riepilogo('antonio', righe, [], ['antonio', 'valentina', 'filippo', 'giulio', 'raffaella'])));
    expect(JSON.stringify(r)).not.toMatch(/SEGRETO|TITOLO-SPESA/);
    // scenario da sei: cambia solo la media
    await c.applica(token, 'impostazioni', 'impostazioni', { scenario: 'sei' });
    expect(await (await alle(codice, '2026-12-29T16:00:00Z')).json()).toMatchObject({ media: 1333, saldo: 3400 });
  });

  it('senza scelte si parte in 6', async () => {
    const { codice } = await prepara(null);
    expect(await (await alle(codice, '2026-12-29T16:00:00Z')).json()).toMatchObject({ media: 1333, saldo: 3400 });
  });

  it('a righe per KWGT, in ora italiana', async () => {
    const { codice } = await prepara();
    const r = await alle(codice, '2026-12-29T16:05:00Z', '&formato=testo');
    expect(r.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect((await r.text()).split('\n')).toEqual(['19:45 Panzerotto da Cosimo', 'Pizzeria di Cosimo', 'Pagato 50,00 €, media 16,00 €', 'Devi ricevere 34,00 €', 'Aggiornato alle 17:05']);
    expect((await (await alle(codice, '2026-12-29T22:00:00Z', '&formato=testo')).text()).split('\n')[0]).toBe('mer 09:00 Polignano');
    expect((await (await alle(codice, '2027-01-02T10:00:00Z', '&formato=testo')).text()).split('\n').slice(0, 2)).toEqual(['Nessuna tappa in programma', '']);
  });

  it('revocato, sostituito o inventato: 401 e nessun dato', async () => {
    const { token, codice } = await prepara();
    expect((await chiedi(codice)).status).toBe(200);
    expect((await chiedi(codice, { intestazione: true })).status).toBe(200);
    const nuovo = (await c.rpc(token, 'crea_codice_widget')).corpo as string;
    const negato = async (x: string) => {
      const r = await chiedi(x), t = await chiedi(x, { formato: 'testo' });
      expect([r.status, await r.json()]).toEqual([401, { errore: 'codice non valido' }]);
      expect([t.status, await t.text()]).toEqual([401, 'Codice non valido']);
    };
    await negato(codice);
    expect((await chiedi(nuovo)).status).toBe(200);
    await c.rpc(token, 'revoca_codice_widget');
    await negato(nuovo);
    await negato('');
    await negato('0'.repeat(48));
    await negato("' or 1=1 --");
    // nel database c'è solo l'impronta
    expect(JSON.stringify((await s.pg.query('select * from privato.codici_widget')).rows)).not.toContain(nuovo);
  });

  it('niente cache, niente altri siti, non troppe richieste', async () => {
    const { codice } = await prepara();
    const r = await chiedi(codice, { origine: 'https://altro.test' });
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
    expect((await chiedi(codice, { origine: ORIGINE })).headers.get('access-control-allow-origin')).toBe(ORIGINE);
    expect((await fetch(`${s.url}/functions/v1/widget?c=${codice}`, { method: 'POST' })).status).toBe(405);
    await s.pg.exec("update privato.codici_widget set richieste = 20, minuto = date_trunc('minute', now())");
    expect((await chiedi(codice)).status).toBe(429);
  });
});

it('ogni minuto chiama le funzioni solo se c’è qualcosa da fare', async () => {
  const { rows } = await s.pg.query<{ jobname: string }>('select jobname from cron.job order by 1');
  expect(rows.map((r) => r.jobname)).toEqual(['puglia-ogni-minuto', 'puglia-pulizia']);
  await s.pg.exec('select privato.giro()');
  expect((await s.pg.query('select 1 from net.richieste')).rows).toEqual([]);
  await s.pg.query('insert into privato.file_da_cancellare values ($1)', [`puglia-2026/antonio/${randomUUID()}`]);
  await giro();
  expect((await s.pg.query('select 1 from privato.file_da_cancellare')).rows).toEqual([]);
});
