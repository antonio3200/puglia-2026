// Web Push con le sole API standard (WebCrypto): cifratura del messaggio (RFC 8291, aes128gcm) e firma VAPID (RFC 8292).
// Nessuna dipendenza da scaricare: la stessa versione gira in Deno, in Node e nei test, dove è confrontata con l'esempio della RFC.

export interface Iscrizione { endpoint: string; p256dh: string; auth: string }
export interface Vapid { pubblica: string; privata: string; contatto: string }

type Byte = Uint8Array<ArrayBuffer>;
const testo = (t: string) => new TextEncoder().encode(t) as Byte;
export const daBase64url = (t: string): Byte => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const inBase64url = (b: ArrayBuffer | Uint8Array): string =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unisci = (...v: Uint8Array[]): Byte => {
  const r = new Uint8Array(v.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of v) { r.set(x, i); i += x.length; }
  return r;
};
async function hkdf(sale: Byte, materiale: Byte, info: Byte, byte: number): Promise<Byte> {
  const k = await crypto.subtle.importKey('raw', materiale, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sale, info }, k, byte * 8));
}

/** "fisse" serve solo ai test, per rifare l'esempio della RFC. */
export async function cifra(messaggio: string, i: Pick<Iscrizione, 'p256dh' | 'auth'>, fisse?: { chiavi: CryptoKeyPair; sale: Byte }): Promise<Byte> {
  const curva = { name: 'ECDH', namedCurve: 'P-256' };
  const telefono = daBase64url(i.p256dh), segreto = daBase64url(i.auth);
  const chiavi = fisse?.chiavi ?? (await crypto.subtle.generateKey(curva, true, ['deriveBits'])) as CryptoKeyPair;
  const sale = fisse?.sale ?? crypto.getRandomValues(new Uint8Array(16));
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', chiavi.publicKey));
  const comune = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'ECDH', public: await crypto.subtle.importKey('raw', telefono, curva, false, []) }, chiavi.privateKey, 256));
  const materiale = await hkdf(segreto, comune, unisci(testo('WebPush: info\0'), telefono, mia), 32);
  const chiave = await crypto.subtle.importKey('raw', await hkdf(sale, materiale, testo('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(sale, materiale, testo('Content-Encoding: nonce\0'), 12);
  const cifrato = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chiave, unisci(testo(messaggio), Uint8Array.of(2))));
  return unisci(sale, Uint8Array.of(0, 0, 16, 0), Uint8Array.of(mia.length), mia, cifrato);
}

export async function firma(endpoint: string, v: Vapid, adesso = Date.now()): Promise<string> {
  const pubblica = daBase64url(v.pubblica);
  const chiave = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d: v.privata, x: inBase64url(pubblica.slice(1, 33)), y: inBase64url(pubblica.slice(33, 65)),
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const parte = (o: object) => inBase64url(testo(JSON.stringify(o)));
  const corpo = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: new URL(endpoint).origin, exp: Math.floor(adesso / 1000) + 12 * 3600, sub: v.contatto })}`;
  const f = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chiave, testo(corpo));
  return `vapid t=${corpo}.${inBase64url(f)}, k=${v.pubblica}`;
}

/** morta: il telefono non è più iscritto. guasto: si può riprovare. */
export async function spedisci(i: Iscrizione, messaggio: string, v: Vapid, opz: { durata: number; argomento?: string }, manda: typeof fetch): Promise<'ok' | 'morta' | 'guasto'> {
  try {
    const r = await manda(i.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await firma(i.endpoint, v), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
        TTL: String(opz.durata), Urgency: 'high', ...(opz.argomento ? { Topic: opz.argomento } : {}),
      },
      body: await cifra(messaggio, i),
      signal: AbortSignal.timeout(10_000),
    });
    await r.body?.cancel();
    if (r.ok) return 'ok';
    if (r.status === 404 || r.status === 410) return 'morta';
    console.error(`push: stato ${r.status} da ${new URL(i.endpoint).host}`);
    return 'guasto';
  } catch (e) {
    console.error('push:', e instanceof Error ? e.message : e);
    return 'guasto';
  }
}
