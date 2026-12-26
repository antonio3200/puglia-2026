// Tutto ciò che resta sul telefono, in IndexedDB. Ogni metodo è una sola transazione:
// se l'app si chiude a metà, o è scritto tutto o non è scritto niente.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { PersonaId, TipoRecord } from '../tipi';
import type { Azione, Cambio, Campi, Effetto, Grezzo } from './unione';

/** Un'operazione in coda. "op" è l'identificativo unico che rende innocuo un secondo invio. */
export interface Op {
  n?: number;
  op: string;
  tipo: TipoRecord; id: string;
  azione: Azione | 'annulla';
  campi: Campi;
  /** solo per "annulla": il cambio da mostrare subito, calcolato sul telefono */
  mostra?: Cambio;
  /** cosa ha cambiato, per lo storico e per poterla annullare anche prima dell'invio */
  effetto: Effetto;
  persona: PersonaId;
  quando: string;
}
export interface OpRifiutata { op: Op; messaggio: string; quando: string }
export interface VoceLocale extends Effetto { op: string; tipo: TipoRecord; id: string; autore: PersonaId; quando: string; annullata: boolean; ordine: number; /** operazione che questa voce ha annullato */ annulla?: string }
/** I byte stanno in un ArrayBuffer e non in un Blob: su alcuni iPhone i Blob in IndexedDB si perdono. */
export interface FileLocale { id: string; byte: ArrayBuffer; mime: string }

interface Schema extends DBSchema {
  record: { key: [string, string]; value: Grezzo };
  coda: { key: number; value: Op };
  rifiutate: { key: string; value: OpRifiutata & { id: string } };
  storico: { key: string; value: VoceLocale };
  file: { key: string; value: FileLocale };
  /** identificativi dei file ancora da mandare al server: a parte, per non leggere i byte a ogni avvio */
  caricamenti: { key: string; value: true };
  meta: { key: string; value: unknown };
}
const TUTTI = ['record', 'coda', 'rifiutate', 'storico', 'file', 'caricamenti', 'meta'] as const;

export class Deposito {
  private constructor(private readonly db: IDBPDatabase<Schema>) {}

  static async apri(nome: string): Promise<Deposito> {
    const db = await openDB<Schema>(nome, 1, {
      upgrade(db) {
        db.createObjectStore('record', { keyPath: ['tipo', 'id'] });
        db.createObjectStore('coda', { keyPath: 'n', autoIncrement: true });
        db.createObjectStore('rifiutate', { keyPath: 'id' });
        db.createObjectStore('storico', { keyPath: 'op' });
        db.createObjectStore('file', { keyPath: 'id' });
        db.createObjectStore('caricamenti');
        db.createObjectStore('meta');
      },
      blocking: () => db.close(),
    });
    return new Deposito(db);
  }
  chiudi() { this.db.close(); }

  async leggi() {
    const tx = this.db.transaction(['record', 'coda', 'rifiutate', 'file', 'caricamenti', 'meta']);
    const [record, coda, rifiutate, meta, chiaviMeta, file, caricamenti] = await Promise.all([
      tx.objectStore('record').getAll(), tx.objectStore('coda').getAll(), tx.objectStore('rifiutate').getAll(),
      tx.objectStore('meta').getAll(), tx.objectStore('meta').getAllKeys(),
      tx.objectStore('file').getAllKeys(), tx.objectStore('caricamenti').getAllKeys(),
    ]);
    return { record, coda, rifiutate, file: new Set(file), caricamenti: new Set(caricamenti), meta: new Map(chiaviMeta.map((k, i) => [k, meta[i]])) };
  }

  // ---------- valori singoli ----------
  meta = async <T>(k: string) => (await this.db.get('meta', k)) as T | undefined;
  async scriviMeta(valori: Record<string, unknown>) {
    const tx = this.db.transaction('meta', 'readwrite');
    for (const [k, v] of Object.entries(valori)) await (v === undefined ? tx.store.delete(k) : tx.store.put(v, k));
    await tx.done;
  }

  // ---------- coda ----------
  coda = () => this.db.getAll('coda');
  async accoda(op: Op, file?: FileLocale): Promise<number> {
    const tx = this.db.transaction(['coda', 'file', 'caricamenti'], 'readwrite');
    if (file) { await tx.objectStore('file').put(file); await tx.objectStore('caricamenti').put(true, file.id); }
    const n = await tx.objectStore('coda').add(op);
    await tx.done;
    return n;
  }
  /** Il server ha accettato: via dalla coda e dentro il record come lo ha scritto lui. */
  async conferma(n: number, rec: Grezzo | null) {
    const tx = this.db.transaction(['coda', 'record'], 'readwrite');
    await tx.objectStore('coda').delete(n);
    if (rec) await seNuovo(tx.objectStore('record'), rec);
    await tx.done;
  }
  /** Il server ha rifiutato per sempre: tra le rifiutate, così la coda va avanti e la modifica non si perde. */
  async rifiuta(op: Op, messaggio: string, quando: string) {
    const tx = this.db.transaction(['coda', 'rifiutate'], 'readwrite');
    await tx.objectStore('coda').delete(op.n!);
    await tx.objectStore('rifiutate').put({ id: op.op, op, messaggio, quando });
    await tx.done;
  }
  async riaccoda() {
    const tx = this.db.transaction(['coda', 'rifiutate'], 'readwrite');
    const v = (await tx.objectStore('rifiutate').getAll()).sort((a, b) => (a.op.n ?? 0) - (b.op.n ?? 0));
    for (const { op: { n: _n, ...op } } of v) await tx.objectStore('coda').add(op);
    await tx.objectStore('rifiutate').clear();
    await tx.done;
  }
  scartaRifiutate = () => this.db.clear('rifiutate');

  // ---------- record dal server ----------
  async ricevi(righe: Grezzo[], rimossi: { tipo: TipoRecord; id: string }[], meta: Record<string, unknown>, azzera: boolean) {
    const tx = this.db.transaction(['record', 'file', 'caricamenti', 'coda', 'storico', 'meta'], 'readwrite');
    const record = tx.objectStore('record');
    if (azzera) for (const s of ['record', 'file', 'caricamenti', 'coda', 'storico'] as const) await tx.objectStore(s).clear();
    for (const r of righe) await seNuovo(record, r);
    for (const r of rimossi) await record.delete([r.tipo, r.id]);
    for (const r of [...rimossi, ...righe.filter((x) => x.eliminato)]) {
      if (r.tipo === 'documento' && !(await tx.objectStore('caricamenti').getKey(r.id))) await tx.objectStore('file').delete(r.id);
    }
    for (const [k, v] of Object.entries(meta)) await tx.objectStore('meta').put(v, k);
    await tx.done;
  }

  // ---------- modalità locale ----------
  /** Legge, calcola e scrive nella stessa transazione, così due schede non si pestano i piedi. */
  async cambia(tipo: TipoRecord, id: string, calcola: (rec: Grezzo | undefined) => { rec: Grezzo; voce: VoceLocale } | null, extra?: { file?: FileLocale; annullata?: { op: string; valore: boolean }[] }): Promise<Grezzo | null> {
    const tx = this.db.transaction(['record', 'storico', 'file'], 'readwrite');
    try {
      const r = calcola(await tx.objectStore('record').get([tipo, id]));
      if (r) {
        await tx.objectStore('record').put(r.rec);
        await tx.objectStore('storico').put(r.voce);
        if (extra?.file) await tx.objectStore('file').put(extra.file);
        for (const a of extra?.annullata ?? []) {
          const v = await tx.objectStore('storico').get(a.op);
          if (v) await tx.objectStore('storico').put({ ...v, annullata: a.valore });
        }
      }
      await tx.done;
      return r?.rec ?? null;
    } catch (e) {
      try { tx.abort(); } catch { /* già chiusa */ }
      await tx.done.catch(() => {});
      throw e;
    }
  }

  // ---------- storico ----------
  storico = () => this.db.getAll('storico');
  voce = (op: string) => this.db.get('storico', op);
  async sostituisciStorico(voci: VoceLocale[]) {
    const tx = this.db.transaction('storico', 'readwrite');
    await tx.store.clear();
    for (const v of voci) await tx.store.put(v);
    await tx.done;
  }

  // ---------- file ----------
  file = (id: string) => this.db.get('file', id);
  scriviFile = (f: FileLocale) => this.db.put('file', f);
  daCaricare = async () => new Set(await this.db.getAllKeys('caricamenti'));
  caricato = (id: string) => this.db.delete('caricamenti', id);

  /** Cancella i record indicati con i loro file (documenti privati all'uscita, in modalità locale). */
  async dimentica(voci: { tipo: TipoRecord; id: string }[]) {
    const tx = this.db.transaction(['record', 'file', 'storico'], 'readwrite');
    const via = new Set(voci.map((v) => `${v.tipo}/${v.id}`));
    for (const v of voci) { await tx.objectStore('record').delete([v.tipo, v.id]); await tx.objectStore('file').delete(v.id); }
    for (const s of await tx.objectStore('storico').getAll()) if (via.has(`${s.tipo}/${s.id}`)) await tx.objectStore('storico').delete(s.op);
    await tx.done;
  }
  async svuota() {
    const tx = this.db.transaction(TUTTI, 'readwrite');
    await Promise.all(TUTTI.map((s) => tx.objectStore(s).clear()));
    await tx.done;
  }
}

/** Una risposta arrivata in ritardo non deve sostituire un record più recente. */
async function seNuovo(s: { get(k: [string, string]): Promise<Grezzo | undefined>; put(v: Grezzo): Promise<unknown> }, r: Grezzo) {
  const vecchio = await s.get([r.tipo, r.id]);
  if (!vecchio || vecchio.versione <= r.versione) await s.put(r);
}
