// Impostazioni delle funzioni e chiamate al database con la chiave segreta.

export interface Ambiente {
  url: string;
  chiave: string;
  /** condiviso solo con il Vault del database: chi non lo ha non può far partire le funzioni di servizio */
  segreto?: string;
  vapidPubblica?: string;
  vapidPrivata?: string;
  /** "mailto:..." o "https://...": lo chiedono i servizi push per sapere chi contattare */
  vapidContatto?: string;
  /** indirizzo dell'app, l'unico che può leggere il widget da una pagina web */
  origine?: string;
  fetch: typeof fetch;
}

export function daDeno(): Ambiente {
  // deno-lint-ignore no-explicit-any
  const leggi = (k: string): string | undefined => (globalThis as any).Deno.env.get(k) || undefined;
  const nuove = leggi('SUPABASE_SECRET_KEYS');
  return {
    url: leggi('SUPABASE_URL') ?? '',
    chiave: (nuove && (JSON.parse(nuove) as Record<string, string>).default) || leggi('SUPABASE_SERVICE_ROLE_KEY') || '',
    segreto: leggi('PUGLIA_SEGRETO_FUNZIONI'),
    vapidPubblica: leggi('VAPID_PUBBLICA'),
    vapidPrivata: leggi('VAPID_PRIVATA'),
    vapidContatto: leggi('VAPID_CONTATTO'),
    origine: leggi('ORIGINE_APP'),
    fetch: globalThis.fetch,
  };
}

/** Le chiavi nuove (sb_secret_...) vanno solo in "apikey"; quelle vecchie sono JWT e servono anche in "Authorization". */
export const intestazioni = (a: Ambiente): Record<string, string> => ({
  apikey: a.chiave, 'Content-Type': 'application/json', ...(a.chiave.startsWith('sb_') ? {} : { Authorization: `Bearer ${a.chiave}` }),
});

export async function rpc<T>(a: Ambiente, nome: string, argomenti: Record<string, unknown> = {}): Promise<T> {
  const r = await a.fetch(`${a.url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: intestazioni(a), body: JSON.stringify(argomenti) });
  if (!r.ok) throw new Error(`${nome}: stato ${r.status}`);
  return (r.status === 204 ? null : await r.json()) as T;
}

export const json = (corpo: unknown, stato = 200, altre: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(corpo), { status: stato, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...altre } });

/** Confronto che dura sempre uguale: passa dagli hash, così non rivela nemmeno la lunghezza. */
export async function autorizzata(req: Request, a: Ambiente): Promise<boolean> {
  const dato = req.headers.get('x-segreto');
  if (!a.segreto || !dato) return false;
  const h = (t: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then((b) => new Uint8Array(b));
  const [x, y] = await Promise.all([h(dato), h(a.segreto)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]!), 0) === 0;
}
