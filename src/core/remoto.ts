// L'unico file che parla con Supabase. Traduce ogni risposta in tre casi:
// - ErroreRete: non è arrivato niente o il server è in affanno, si riprova più tardi
// - ErroreStore: il server ha capito e ha detto di no, riprovare non serve
// - il risultato

import type { SupabaseClient } from '@supabase/supabase-js';
import { ErroreStore, codiceNoto } from './errori';

export class ErroreRete extends Error {
  /** il server ha risposto, ma con un errore che non dipende (o non si sa) dall'operazione */
  readonly raggiunto: boolean;
  /** l'errore viene da Postgres e non è di quelli passeggeri */
  readonly dalDatabase: boolean;
  constructor(messaggio: string, raggiunto: boolean, dalDatabase = false) {
    super(messaggio);
    this.name = 'ErroreRete';
    this.raggiunto = raggiunto;
    this.dalDatabase = dalDatabase;
  }
}

/** Dove supabase-js tiene la sessione anonima: nello stesso IndexedDB dei dati, così vivono e spariscono insieme. */
export interface Cassetto { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void>; removeItem(k: string): Promise<void> }

const BUCKET = 'documenti';
const ATTESA = 20_000;
const ATTESA_FILE = 300_000;
/** Errori passeggeri di Postgres: conflitti, risorse esaurite, connessioni, riavvii. */
const PASSEGGERI = /^(40|53|57|08|55P03)/;

export class Remoto {
  private readonly sb: SupabaseClient;
  private constructor(sb: SupabaseClient) { this.sb = sb; }

  static async crea(url: string, chiave: string, cassetto: Cassetto, fetch?: typeof globalThis.fetch): Promise<Remoto> {
    const { createClient } = await import('@supabase/supabase-js');
    return new Remoto(createClient(url, chiave, {
      auth: { storage: cassetto, storageKey: 'auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      global: fetch ? { fetch } : {},
    }));
  }

  /** false: questo telefono non ha mai avuto accesso (o lo ha perso) */
  async haSessione(): Promise<boolean> {
    const { data, error } = await this.sb.auth.getSession();
    if (data.session) return true;
    if (error && passeggero(error)) throw new ErroreRete(error.message, false);
    return false;
  }
  async accedi(): Promise<void> {
    if (await this.haSessione()) return;
    const { error } = await this.sb.auth.signInAnonymously();
    if (!error) return;
    if (error.status === 429) throw new ErroreStore('troppi_tentativi');
    if (passeggero(error)) throw new ErroreRete(error.message, false);
    throw new ErroreStore('server', 'Gli accessi non sono attivi sul server');
  }
  async lascia(): Promise<void> { await this.sb.auth.signOut({ scope: 'local' }); }

  async rpc<T>(nome: string, argomenti: Record<string, unknown> = {}): Promise<T> {
    const { data, error, status } = await this.sb.rpc(nome, argomenti).abortSignal(AbortSignal.timeout(ATTESA));
    if (!error) return data as T;
    const { code = '', hint, message } = error;
    // la risposta esplicita delle nostre funzioni: stato PT4xx e codice dell'errore nel suggerimento
    if (code.startsWith('PT4') && codiceNoto(hint)) throw new ErroreStore(hint, message === hint ? undefined : message);
    // dati che Postgres stesso rifiuta (formato, vincoli): lo farà sempre
    if (/^2[23]/.test(code)) throw new ErroreStore('non_valido');
    throw new ErroreRete(message, status > 0, status > 0 && /^[0-9A-Z]{5}$/.test(code) && !PASSEGGERI.test(code));
  }

  /** Il percorso contiene un identificativo irripetibile: "esiste già" vuol dire che un invio precedente era arrivato. */
  async carica(percorso: string, byte: ArrayBuffer, mime: string): Promise<void> {
    const { error } = await conScadenza(this.sb.storage.from(BUCKET).upload(percorso, byte, { contentType: mime, upsert: false, cacheControl: '0' }));
    if (!error) return;
    const stato = statoDi(error);
    if (stato === 409) return;
    if (stato === 413) throw new ErroreStore('file_troppo_grande');
    if (stato === 415) throw new ErroreStore('file_non_ammesso');
    if (stato === 400 || stato === 403) throw new ErroreStore('non_permesso', 'Il server non ha accettato il file');
    throw new ErroreRete(error.message, stato > 0);
  }
  /** null: il file non c'è o non si può leggere */
  async scarica(percorso: string): Promise<ArrayBuffer | null> {
    const { data, error } = await conScadenza(this.sb.storage.from(BUCKET).download(percorso));
    if (data) return data.arrayBuffer();
    const stato = statoDi(error);
    if (stato >= 400 && stato < 500 && stato !== 401 && stato !== 408 && stato !== 429) return null;
    throw new ErroreRete(error?.message ?? 'scaricamento interrotto', stato > 0);
  }

  /** Il canale in tempo reale fa solo da campanello: i dati arrivano sempre dallo scaricamento, da una strada sola. */
  ascolta(viaggio: string, suona: () => void): void {
    const filtro = { schema: 'public', table: 'record', filter: `viaggio=eq.${viaggio}` } as const;
    this.sb.channel('record')
      .on('postgres_changes', { event: 'INSERT', ...filtro }, suona)
      .on('postgres_changes', { event: 'UPDATE', ...filtro }, suona)
      .subscribe((stato) => { if (stato === 'SUBSCRIBED') suona(); });
  }
  async zittisci(): Promise<void> { await this.sb.removeAllChannels(); }
  async chiudi(): Promise<void> { await this.sb.auth.stopAutoRefresh(); await this.zittisci(); }
}

const passeggero = (e: { name: string; status?: number }) => e.name === 'AuthRetryableFetchError' || !e.status || e.status >= 500 || e.status === 429;

const statoDi = (e: unknown): number => {
  const { status, statusCode } = (e ?? {}) as { status?: number; statusCode?: string };
  // lo storage risponde spesso 400 e scrive il vero stato nel corpo
  return Number(statusCode) || status || 0;
};

/** storage-js non accetta un segnale di annullamento per il caricamento: almeno non si aspetta per sempre. */
function conScadenza<T>(p: Promise<T>): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new ErroreRete('tempo scaduto', false)), ATTESA_FILE); })])
    .finally(() => clearTimeout(t));
}
