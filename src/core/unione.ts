// Come un'operazione cambia un record. Le stesse regole sono scritte in SQL nella funzione "applica":
// qui servono a mostrare subito il risultato e a far funzionare la modalità locale.

import type { PersonaId, TipoRecord, VoceStorico } from '../tipi';

export type Campi = Record<string, unknown>;

export interface Grezzo {
  tipo: TipoRecord; id: string; dati: Campi; eliminato: boolean;
  /** chi ha creato la voce; chi l'ha cambiata dopo è nello storico */
  autore: PersonaId;
  aggiornatoIl: string; versione: number;
}
export type Azione = 'crea' | 'modifica' | 'elimina' | 'ripristina';
export interface Cambio { azione: Azione; campi: Campi }
export interface Effetto { azione: VoceStorico['azione']; campi: string[]; prima: Campi; dopo: Campi }

export const chiave = (tipo: string, id: string) => `${tipo}\u0000${id}`;

/** Uguaglianza tra valori JSON, senza badare all'ordine delle chiavi (il database le riordina). */
export function uguali(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && uguali((a as Campi)[k], (b as Campi)[k]));
}

/** Toglie gli undefined e tutto ciò che non è JSON; i null di primo livello restano: vogliono dire "rimuovi". */
export const soloJson = (campi: object): Campi => JSON.parse(JSON.stringify(campi)) as Campi;

/** Unione per campo, solo al primo livello. Campo null: rimosso. */
export function unisci(dati: Campi, campi: Campi): Campi {
  const r = { ...dati };
  for (const [k, v] of Object.entries(campi)) if (v === null) delete r[k]; else r[k] = v;
  return r;
}

/** Solo i campi che cambiano davvero: chi salva un modulo intero non sovrascrive ciò che non ha toccato. */
export function differenze(dati: Campi, campi: Campi): Campi {
  return Object.fromEntries(Object.entries(campi).filter(([k, v]) => (v === null ? Object.hasOwn(dati, k) : !uguali(dati[k], v))));
}

/**
 * Applica un cambio. Restituisce il record nuovo e, se qualcosa è cambiato, l'effetto da scrivere nello storico.
 * null: il record non esiste e l'azione non può crearlo.
 *
 * - crea su voce eliminata: riparte da zero con i soli campi dati (rivotare, rimettere una modifica tolta)
 * - crea su voce viva: vale come modifica (due telefoni l'hanno creata insieme)
 * - modifica su voce eliminata da altri: i campi si aggiornano ma la voce resta eliminata, vince chi elimina
 */
export function applica(rec: Grezzo | undefined, cambio: Cambio, dove: { tipo: TipoRecord; id: string }, autore: PersonaId, quando: string): { rec: Grezzo; effetto: Effetto | null } | null {
  const { azione, campi } = cambio;
  if (azione === 'elimina' || azione === 'ripristina') {
    if (!rec) return null;
    const eliminato = azione === 'elimina';
    if (rec.eliminato === eliminato) return { rec, effetto: null };
    return {
      rec: { ...rec, eliminato, aggiornatoIl: quando },
      effetto: { azione: eliminato ? 'eliminato' : 'ripristinato', campi: [], prima: {}, dopo: {} },
    };
  }
  if (!rec || (azione === 'crea' && rec.eliminato)) {
    const dati = unisci({}, campi);
    return {
      rec: { tipo: dove.tipo, id: dove.id, dati, eliminato: false, autore, aggiornatoIl: quando, versione: rec?.versione ?? 0 },
      effetto: { azione: 'creato', campi: Object.keys(dati), prima: {}, dopo: dati },
    };
  }
  const diversi = differenze(rec.dati, campi);
  const nomi = Object.keys(diversi);
  if (nomi.length === 0) return { rec, effetto: null };
  const prendi = (d: Campi) => Object.fromEntries(nomi.filter((k) => Object.hasOwn(d, k)).map((k) => [k, d[k]]));
  const dati = unisci(rec.dati, diversi);
  return { rec: { ...rec, dati, aggiornatoIl: quando }, effetto: { azione: 'modificato', campi: nomi, prima: prendi(rec.dati), dopo: prendi(dati) } };
}

/** Il cambio che riporta indietro un effetto, oppure 'modificata_dopo' se quei campi sono cambiati ancora. */
export function inverso(rec: Grezzo | undefined, e: Effetto): Cambio | 'modificata_dopo' {
  if (e.azione === 'creato' || e.azione === 'ripristinato') return rec && !rec.eliminato ? { azione: 'elimina', campi: {} } : 'modificata_dopo';
  if (e.azione === 'eliminato') return rec?.eliminato ? { azione: 'ripristina', campi: {} } : 'modificata_dopo';
  if (!rec || rec.eliminato || !e.campi.every((k) => uguali(rec.dati[k], e.dopo[k]))) return 'modificata_dopo';
  return { azione: 'modifica', campi: Object.fromEntries(e.campi.map((k) => [k, e.prima[k] ?? null])) };
}
