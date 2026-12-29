// I dati del viaggio: memoria sincrona per lo schermo, IndexedDB per non perdere niente, Supabase per condividere.
//
// Ogni modifica segue la stessa strada: subito in memoria (lo schermo cambia), poi nella coda su disco,
// poi al server appena c'è rete. Ciò che si vede è sempre "ultima versione del server + coda non inviata".
// Se manca l'url la coda non esiste e le stesse regole si applicano direttamente ai record locali.

import type { Documento, MappaTipi, PersonaId, Rec, TipoRecord, VoceStorico } from '../tipi';
import { PERSONE } from './conti';
import { Deposito, type FileLocale, type Op, type OpRifiutata, type VoceLocale } from './deposito';
import { ErroreStore, codiceNoto } from './errori';
import { ErroreRete, Remoto } from './remoto';
import { applica, chiave, inverso, soloJson, uguali, type Cambio, type Campi, type Effetto, type Grezzo } from './unione';
import { MASSIMO_BYTE, MIME_AMMESSI, VIAGGIO, controllaDati, controllaPermesso, percorsoDocumento, riconosciMime } from './valida';

export interface Configurazione {
  /** senza url: modalità locale, tutto resta sul telefono */
  url?: string;
  /** chiave pubblica di Supabase */
  chiave?: string;
  /** chiave pubblica VAPID per le notifiche */
  vapid?: string;
  /** ogni quanti ms scaricare le novità quando l'app è visibile (predefinito 30000) */
  intervallo?: number;
  /** false: niente canale in tempo reale, bastano gli scaricamenti (server di sviluppo) */
  tempoReale?: boolean;
  /** per le prove: più telefoni nello stesso processo, rete che cade */
  nomeDb?: string;
  fetch?: typeof globalThis.fetch;
}
export interface NotificaPianificata { attivita: string; quando: string; titolo: string; testo: string }
export interface ProssimaWidget { titolo: string; inizio: string; fine: string; luogo: string }
export interface ModificaRifiutata { op: string; tipo: TipoRecord; id: string; campi: string[]; messaggio: string; quando: string }

export interface Store {
  pronto: Promise<void>;
  modalita: 'locale' | 'condivisa';
  sessione(): { persona: PersonaId } | null;
  /** quello da usare per entrare con lo stesso nome da un altro dispositivo; null in modalità locale */
  entra(p: { persona: PersonaId }): Promise<void>;
  /** Con modifiche non ancora inviate si ferma con l'errore "modifiche_in_attesa", a meno di perdiModifiche. */
  esci(opzioni?: { perdiModifiche?: boolean }): Promise<void>;
  /** Ordine non garantito. Lo stesso array finché quel tipo non cambia. */
  tutti<T extends TipoRecord>(tipo: T): Rec<T>[];
  /** undefined anche se la voce è stata eliminata */
  uno<T extends TipoRecord>(tipo: T, id: string): Rec<T> | undefined;
  scrivi<T extends TipoRecord>(tipo: T, id: string, campi: { [K in keyof MappaTipi[T]]?: MappaTipi[T][K] | null }): Promise<void>;
  elimina(tipo: TipoRecord, id: string): Promise<void>;
  ripristina(tipo: TipoRecord, id: string): Promise<void>;
  storico(): Promise<VoceStorico[]>;
  annulla(op: string): Promise<void>;
  stato(): { rete: boolean; inCoda: number; ultimoAggiornamento: string | null; errore?: string };
  sincronizza(): Promise<void>;
  ascolta(cb: () => void): () => void;
  /** modifiche che il server ha rifiutato: restano qui finché non si riprova o si scartano */
  rifiutate(): ModificaRifiutata[];
  riprovaRifiutate(): Promise<void>;
  scartaRifiutate(): Promise<void>;
  caricaDocumento(file: File | Blob, meta: Omit<Documento, 'percorso' | 'mime' | 'byte'>): Promise<string>;
  apriDocumento(id: string): Promise<Blob | null>;
  scaricaDocumentiOffline(): Promise<void>;
  documentiOffline(): { salvati: number; totale: number };
  attivaPush(reg: ServiceWorkerRegistration): Promise<'attive' | 'negate' | 'non supportate'>;
  disattivaPush(): Promise<void>;
  pushAttive(): boolean;
  notificaDiProva(): Promise<void>;
  pianificaNotifiche(lista: NotificaPianificata[]): Promise<void>;
  creaCodiceWidget(): Promise<string>;
  revocaCodiceWidget(): Promise<void>;
  banda(): Promise<StatoBanda>;
  riscattaParte(): Promise<StatoBanda>;
  consegnaParte(suono: string): Promise<StatoBanda>;
  suonoBanda(strumento: string): Promise<string | null>;
  telefonoPronto(via?: boolean): Promise<StatoBanda>;
  pubblicaWidget(prossime: ProssimaWidget[]): Promise<void>;
  eliminaTutto(codice: string): Promise<void>;
  /** ferma timer e connessioni (prove e ricarica a caldo) */
  chiudi(): Promise<void>;
}

/** Riga come la manda il database. */
export interface StatoBanda {
  adesso: string;
  /** quanti suonano: chi e' in viaggio */
  posti?: number;
  mia: { strumento: string; titolo: string; testo: string; registra: string; consegnata: boolean } | null;
  prese: number;
  /** strumento: quando è stato consegnato. Mai da chi, prima del concerto. */
  suoni: Record<string, number>;
  pronta: boolean;
  telefoni: number;
  attacco: string | null;
  chi: Record<string, { persona: PersonaId; titolo: string }> | null;
}
interface Riga { tipo: TipoRecord; id: string; dati: Campi; eliminato: boolean; autore: PersonaId; aggiornato_il: string; versione: number }
interface RigaStorico extends Effetto { op_id: string; tipo: TipoRecord; id: string; autore: PersonaId; quando: string; annullata: boolean; versione: number }
interface Novita { esito: 'ok' | 'non_membro'; epoca: number; versione: number; azzera: boolean; altro: boolean; righe: Riga[]; rimossi: { tipo: TipoRecord; id: string }[] }
/** Un elenco che sostituisce il precedente (notifiche, widget): conta solo l'ultimo. */
interface Elenco { lista: unknown[]; impronta: string }
type NomeElenco = 'notifiche' | 'widget';
const ELENCHI: Record<NomeElenco, string> = { notifiche: 'pianifica_notifiche', widget: 'pubblica_widget' };

const daRiga = (r: Riga): Grezzo => ({ tipo: r.tipo, id: r.id, dati: r.dati, eliminato: r.eliminato, autore: r.autore, aggiornatoIl: new Date(r.aggiornato_il).toISOString(), versione: r.versione });
const adesso = () => new Date().toISOString();
const uuid = (): string => {
  // randomUUID manca fuori da https (telefono che apre il server di sviluppo in rete locale)
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 15) | 64;
  b[8] = (b[8]! & 63) | 128;
  return [...b].map((x, i) => (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
};
const riconosci = (e: unknown): Error => {
  if (e instanceof ErroreStore) return e;
  if (e instanceof ErroreRete) return new ErroreStore(e.raggiunto ? 'server' : 'rete');
  if (e instanceof Error && e.name === 'QuotaExceededError') return new ErroreStore('spazio');
  return e instanceof Error ? e : new Error(String(e));
};
const daEsito = (esito: string) => new ErroreStore(codiceNoto(esito) ? esito : 'server');
const ATTESE = [2000, 4000, 8000, 15_000, 30_000, 60_000];
const TENTATIVI_OP = 5;

export function creaStore(config: Configurazione = {}): Store { return new StoreViaggio(config); }

class StoreViaggio implements Store {
  readonly pronto: Promise<void>;
  readonly modalita: 'locale' | 'condivisa';
  private readonly config: Configurazione;
  private readonly nomeDb: string;
  private dep!: Deposito;
  private remoto: Remoto | null = null;

  // copia in memoria del disco
  private base = new Map<string, Grezzo>();
  private coda: Op[] = [];
  private scartate: OpRifiutata[] = [];
  private file = new Set<string>();
  private meta = new Map<string, unknown>();
  // ciò che si vede: base + coda
  private viste = new Map<string, { rec: Grezzo; inAttesa: boolean }>();
  private elenchi = new Map<TipoRecord, Rec[]>();

  private ascoltatori = new Set<() => void>();
  private canale: BroadcastChannel | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private inCorso: Promise<boolean> | null = null;
  private caricamento: Promise<boolean> | null = null;
  private ancora = false;
  private falliti = 0;
  private fallitiOp = { op: '', volte: 0 };
  private rete = true;
  private problema: string | undefined;
  private inAscolto = false;
  private chiuso = false;
  private registrazione: ServiceWorkerRegistration | null = null;
  private smonta: (() => void)[] = [];

  constructor(config: Configurazione) {
    this.config = config;
    this.modalita = config.url ? 'condivisa' : 'locale';
    this.nomeDb = config.nomeDb ?? (config.url ? 'puglia-2026' : 'puglia-2026-locale');
    this.pronto = this.avvia();
    this.pronto.catch(() => { /* chi aspetta "pronto" riceve l'errore, chi non lo aspetta non blocca l'app */ });
  }

  // ======================================================================= avvio

  private async avvia() {
    this.dep = await Deposito.apri(this.nomeDb);
    await this.rileggi();
    if (this.config.url) {
      this.remoto = await Remoto.crea(this.config.url, this.config.chiave ?? '', {
        getItem: async (k) => (await this.dep.meta<string>(`auth:${k}`)) ?? null,
        setItem: (k, v) => this.dep.scriviMeta({ [`auth:${k}`]: v }),
        removeItem: (k) => this.dep.scriviMeta({ [`auth:${k}`]: undefined }),
      }, this.config.fetch);
    }
    if (typeof BroadcastChannel !== 'undefined') {
      this.canale = new BroadcastChannel(this.nomeDb);
      this.canale.onmessage = () => { if (!this.chiuso) void this.rileggi().then(() => this.avvisa(), () => {}); };
      (this.canale as unknown as { unref?: () => void }).unref?.();
    }
    if (this.remoto) this.seguiLaRete();
    if (this.persona) setTimeout(() => this.programma(0), 0);
  }

  private seguiLaRete() {
    const su = (bersaglio: EventTarget | undefined, evento: string, fai: () => void) => {
      if (typeof bersaglio?.addEventListener !== 'function') return;
      bersaglio.addEventListener(evento, fai);
      this.smonta.push(() => bersaglio.removeEventListener(evento, fai));
    };
    const finestra = typeof window === 'undefined' ? undefined : window;
    const documento = typeof document === 'undefined' ? undefined : document;
    const subito = () => { this.falliti = 0; this.programma(0); };
    su(finestra, 'online', () => { this.rete = true; this.avvisa(); subito(); });
    su(finestra, 'offline', () => { this.rete = false; this.avvisa(); });
    su(documento, 'visibilitychange', subito); // anche quando si nasconde: ultima occasione per mandare la coda
  }
  private get visibile() { return typeof document === 'undefined' || document.visibilityState !== 'hidden'; }

  private async rileggi() {
    const t = await this.dep.leggi();
    this.base = new Map(t.record.map((r) => [chiave(r.tipo, r.id), r]));
    // le operazioni appena fatte e non ancora arrivate su disco restano in memoria
    const suDisco = new Set(t.coda.map((o) => o.op));
    this.coda = [...t.coda, ...this.coda.filter((o) => o.n === undefined && !suDisco.has(o.op))];
    this.scartate = t.rifiutate;
    this.file = t.file;
    this.meta = t.meta;
    this.ricalcolaTutto();
  }
  private async ricorda(valori: Record<string, unknown>) {
    for (const [k, v] of Object.entries(valori)) if (v === undefined) this.meta.delete(k); else this.meta.set(k, v);
    await this.dep.scriviMeta(valori);
  }

  // ======================================================================= lettura

  private get persona(): PersonaId | null { return (this.meta.get('persona') as PersonaId | undefined) ?? null; }
  private richiediPersona(): PersonaId {
    const p = this.persona;
    if (!p) throw new ErroreStore('non_entrato');
    return p;
  }

  sessione() { const p = this.persona; return p ? { persona: p } : null; }

  private ricalcola(tipo: TipoRecord, id: string) {
    const k = chiave(tipo, id);
    let rec = this.base.get(k);
    let inAttesa = false;
    for (const op of this.coda) {
      if (op.tipo !== tipo || op.id !== id) continue;
      inAttesa = true;
      rec = applica(rec, op.mostra ?? (op as Cambio), op, op.persona, op.quando)?.rec ?? rec;
    }
    if (rec) this.viste.set(k, { rec, inAttesa }); else this.viste.delete(k);
    this.elenchi.delete(tipo);
  }
  private ricalcolaTutto() {
    this.viste.clear();
    this.elenchi.clear();
    for (const r of this.base.values()) this.viste.set(chiave(r.tipo, r.id), { rec: r, inAttesa: false });
    for (const op of this.coda) this.ricalcola(op.tipo, op.id);
  }
  private siVede(r: Grezzo): boolean {
    return !r.eliminato && (r.tipo !== 'documento' || r.dati.visibilita === 'gruppo' || r.dati.persona === this.persona);
  }
  tutti<T extends TipoRecord>(tipo: T): Rec<T>[] {
    if (!this.persona) return [];
    let v = this.elenchi.get(tipo);
    if (!v) {
      v = [];
      for (const { rec, inAttesa } of this.viste.values()) if (rec.tipo === tipo && this.siVede(rec)) v.push(esterno(rec, inAttesa));
      this.elenchi.set(tipo, v);
    }
    return v as Rec<T>[];
  }
  uno<T extends TipoRecord>(tipo: T, id: string): Rec<T> | undefined {
    return this.tutti(tipo).find((r) => r.id === id);
  }

  ascolta(cb: () => void) {
    this.ascoltatori.add(cb);
    return () => { this.ascoltatori.delete(cb); };
  }
  private avvisa() {
    for (const cb of [...this.ascoltatori]) {
      try { cb(); } catch (e) { console.error(e); }
    }
  }
  /** Le altre schede rileggono dal disco: va chiamata a scrittura finita. */
  private avvisaSchede() { try { this.canale?.postMessage(1); } catch { /* canale chiuso */ } }

  stato() {
    const ultima = this.scartate.at(-1);
    const errore = this.problema ?? (ultima && `Una modifica non è stata accettata: ${ultima.messaggio}`);
    return {
      rete: (this.modalita === 'locale' || this.rete) && (typeof navigator === 'undefined' || navigator.onLine !== false),
      inCoda: this.coda.length,
      ultimoAggiornamento: (this.meta.get('ultimoAggiornamento') as string | undefined) ?? null,
      ...(errore ? { errore } : {}),
    };
  }

  // ======================================================================= scrittura

  async scrivi<T extends TipoRecord>(tipo: T, id: string, campi: { [K in keyof MappaTipi[T]]?: MappaTipi[T][K] | null }) {
    await this.pronto;
    const c = soloJson(campi);
    // se la voce non c'è (o è stata eliminata) si riparte da zero, altrimenti si uniscono i campi
    await this.esegui(tipo, id, (rec) => ({ azione: !rec || rec.eliminato ? 'crea' : 'modifica', campi: c }));
  }
  async elimina(tipo: TipoRecord, id: string) {
    await this.pronto;
    if (this.viste.has(chiave(tipo, id))) await this.esegui(tipo, id, () => ({ azione: 'elimina', campi: {} }));
  }
  async ripristina(tipo: TipoRecord, id: string) {
    await this.pronto;
    if (!this.viste.has(chiave(tipo, id))) throw new ErroreStore('non_trovato');
    await this.esegui(tipo, id, () => ({ azione: 'ripristina', campi: {} }));
  }

  /** Calcola il cambio, lo controlla, lo mostra e lo salva. Se non cambia niente si ferma qui. */
  private async esegui(tipo: TipoRecord, id: string, decidi: (rec: Grezzo | undefined) => Cambio, extra: { file?: FileLocale; bersaglio?: VoceLocale } = {}) {
    const persona = this.richiediPersona();
    const op = uuid(), quando = adesso();
    const prova = (prima: Grezzo | undefined): { rec: Grezzo; effetto: Effetto; cambio: Cambio } | null => {
      const cambio = decidi(prima);
      const r = applica(prima, cambio, { tipo, id }, persona, quando);
      if (!r) throw new ErroreStore('non_trovato');
      if (!r.effetto) return null;
      controllaPermesso(tipo, id, r.rec.dati, persona);
      if (prima) controllaPermesso(tipo, id, prima.dati, persona);
      if (cambio.azione !== 'elimina') controllaDati(tipo, id, r.rec.dati, prima);
      // al server vanno solo i campi cambiati davvero
      const campi = r.effetto.azione === 'modificato' ? Object.fromEntries(r.effetto.campi.map((k) => [k, r.rec.dati[k] ?? null]))
        : cambio.azione === 'crea' ? r.rec.dati : {};
      return { rec: r.rec, effetto: r.effetto, cambio: { azione: cambio.azione, campi } };
    };

    if (!this.remoto) return this.eseguiLocale(tipo, id, { op, quando, persona }, prova, extra);

    const r = prova(this.viste.get(chiave(tipo, id))?.rec);
    if (!r) return;
    const voce: Op = {
      op, tipo, id, persona, quando, effetto: r.effetto,
      ...(extra.bersaglio ? { azione: 'annulla', campi: { op: extra.bersaglio.op }, mostra: r.cambio } : r.cambio),
    };
    const daSalvare = { ...voce };
    this.coda.push(voce);
    if (extra.file) this.file.add(id);
    this.ricalcola(tipo, id);
    this.avvisa();
    try {
      voce.n = await this.dep.accoda(daSalvare, extra.file);
    } catch (e) {
      this.coda = this.coda.filter((o) => o.op !== op);
      if (extra.file) this.file.delete(id);
      this.ricalcola(tipo, id);
      this.avvisa();
      throw riconosci(e);
    }
    this.avvisaSchede();
    this.programma(0);
  }

  private async eseguiLocale(
    tipo: TipoRecord, id: string, chi: { op: string; quando: string; persona: PersonaId },
    prova: (prima: Grezzo | undefined) => { rec: Grezzo; effetto: Effetto } | null, extra: { file?: FileLocale; bersaglio?: VoceLocale },
  ) {
    const b = extra.bersaglio;
    // annullare un annullamento rimette in vigore la modifica di partenza
    const annullata = b ? [{ op: b.op, valore: true }, ...(b.annulla ? [{ op: b.annulla, valore: false }] : [])] : [];
    let scritto: Grezzo | null;
    try {
      scritto = await this.dep.cambia(tipo, id, (prima) => {
        const r = prova(prima);
        return r && {
          rec: { ...r.rec, versione: r.rec.versione + 1 },
          voce: { ...r.effetto, op: chi.op, tipo, id, autore: chi.persona, quando: chi.quando, annullata: false, ordine: performance.timeOrigin + performance.now(), ...(b ? { annulla: b.op } : {}) },
        };
      }, { file: extra.file, annullata });
    } catch (e) { throw riconosci(e); }
    if (!scritto) return;
    this.base.set(chiave(tipo, id), scritto);
    if (extra.file) this.file.add(id);
    this.ricalcola(tipo, id);
    this.avvisa();
    this.avvisaSchede();
  }

  // ======================================================================= storico

  async storico(): Promise<VoceStorico[]> {
    await this.pronto;
    if (!this.persona) return [];
    const codaPrima = [...this.coda]; // ciò che parte durante lo scaricamento non è né nello storico scaricato né più in coda
    if (this.remoto && this.stato().rete) {
      try {
        const righe = await this.remoto.rpc<RigaStorico[]>('storico');
        await this.dep.sostituisciStorico(righe.map(({ op_id, versione, ...r }) => ({ ...r, op: op_id, quando: new Date(r.quando).toISOString(), ordine: versione })));
      } catch (e) {
        if (!(e instanceof ErroreRete)) throw riconosci(e); // senza rete si mostra l'ultimo storico scaricato
      }
    }
    const salvate = await this.dep.storico();
    const inviate = new Set(salvate.map((v) => v.op));
    const respinte = new Set(this.rifiutate().map((o) => o.op));
    const adesso = new Set(this.coda.map((o) => o.op));
    const coda = [...codaPrima.filter((o) => !adesso.has(o.op) && !respinte.has(o.op)), ...this.coda];
    const annullate = new Set(coda.filter((o) => o.azione === 'annulla').map((o) => o.campi.op));
    const mie = coda.filter((o) => !inviate.has(o.op)).reverse()
      .map((o): VoceStorico => ({ op: o.op, tipo: o.tipo, id: o.id, autore: o.persona, quando: o.quando, azione: o.effetto.azione, campi: o.effetto.campi }));
    const altrui = (v: VoceLocale) => { const r = this.viste.get(chiave(v.tipo, v.id))?.rec; return v.tipo === 'documento' && (!r || (r.dati.visibilita !== 'gruppo' && r.dati.persona !== this.persona)); };
    const voci = salvate.filter((v) => !altrui(v)).sort((a, b) => b.ordine - a.ordine)
      .map((v): VoceStorico => ({ op: v.op, tipo: v.tipo, id: v.id, autore: v.autore, quando: v.quando, azione: v.azione, campi: v.campi, ...(v.annullata ? { annullata: true } : {}) }));
    return [...mie, ...voci].map((v) => (annullate.has(v.op) ? { ...v, annullata: true } : v));
  }

  async annulla(op: string) {
    await this.pronto;
    this.richiediPersona();
    const inCoda = this.coda.find((o) => o.op === op);
    let voce: VoceLocale | undefined = inCoda
      ? { ...inCoda.effetto, op, tipo: inCoda.tipo, id: inCoda.id, autore: inCoda.persona, quando: inCoda.quando, annullata: false, ordine: 0 }
      : await this.dep.voce(op);
    if (!voce) { await this.storico(); voce = await this.dep.voce(op); }
    if (!voce) throw new ErroreStore('non_trovato');
    if (voce.annullata || this.coda.some((o) => o.azione === 'annulla' && o.campi.op === op)) throw new ErroreStore('gia_annullata');
    const bersaglio = voce;
    await this.esegui(voce.tipo, voce.id, (rec) => {
      const c = inverso(rec, bersaglio);
      if (c === 'modificata_dopo') throw new ErroreStore('modificata_dopo');
      return c;
    }, { bersaglio });
  }

  // ======================================================================= ingresso e uscita

  /** Chiamate fatte da un tocco: l'errore torna a chi ha toccato, già in italiano. */
  private async chiedi<T>(fai: (r: Remoto) => Promise<T>): Promise<T> {
    await this.pronto;
    if (!this.remoto) throw new ErroreStore('non_disponibile');
    try { return await fai(this.remoto); } catch (e) { throw riconosci(e); }
  }

  /** Chiede con un accesso anonimo. Se quello salvato qui è di un viaggio cancellato ne prende uno nuovo, una volta sola. */
  private conAccesso<T>(fai: (r: Remoto) => Promise<T>): Promise<T> {
    return this.chiedi(async (r) => {
      await r.accedi();
      try { return await fai(r); } catch (e) {
        if (!(e instanceof ErroreStore) || e.codice !== 'non_membro') throw e;
        await r.lascia();
        await r.accedi();
        return fai(r);
      }
    });
  }

  async entra({ persona }: { persona: PersonaId }) {
    await this.pronto;
    if (!PERSONE.includes(persona)) throw new ErroreStore('non_valido', 'Scegli il tuo nome');
    if (!this.remoto) {
      await this.ricorda({ persona });
      this.ricalcolaTutto();
      this.avvisa();
      this.avvisaSchede();
      return;
    }
    const r = await this.conAccesso((remoto) => remoto.rpc<{ esito: string; epoca: number }>(
      'entra', { p_codice: '', p_persona: persona }));
    if (r.esito !== 'ok') throw daEsito(r.esito);
    // dati rimasti di un'altra persona o di un viaggio cancellato: via, tenendo solo l'accesso appena ottenuto
    const precedente = this.meta.get('ultimaPersona');
    if ((precedente && precedente !== persona) || (this.meta.has('epoca') && this.meta.get('epoca') !== r.epoca)) await this.svuotaTranneAccesso();
    await this.ricorda({ persona, ultimaPersona: persona, epoca: r.epoca, cursore: 0 });
    this.problema = undefined;
    this.ricalcolaTutto();
    this.avvisa();
    this.avvisaSchede();
    void globalThis.navigator?.storage?.persist?.().catch(() => {});
    await this.sincronizza();
  }

  async esci({ perdiModifiche = false }: { perdiModifiche?: boolean } = {}) {
    await this.pronto;
    const persona = this.persona;
    if (!persona) return;
    if (!this.remoto) {
      await this.dep.dimentica([...this.base.values()].filter((r) => r.tipo === 'documento' && r.dati.persona === persona && r.dati.visibilita === 'privato'));
      await this.dep.scriviMeta({ persona: undefined });
      await this.rileggi();
      this.avvisa();
      this.avvisaSchede();
      return;
    }
    if (this.coda.length && !perdiModifiche) {
      await this.sincronizza();
      if (this.coda.length) throw new ErroreStore('modifiche_in_attesa');
    }
    const remoto = this.remoto;
    // con la rete si avvisa il server, senza rete si esce lo stesso
    await alMassimo(6000, (async () => {
      await this.disattivaPush().catch(() => {});
      await remoto.rpc('esci').catch(() => {});
      await remoto.lascia().catch(() => {});
    })());
    await this.cancellaTutto();
  }

  async eliminaTutto(codice: string) {
    await this.pronto;
    this.richiediPersona();
    if (this.remoto) {
      const { esito } = await this.chiedi((r) => r.rpc<{ esito: string }>('elimina_tutto', { p_codice: codice }));
      if (esito !== 'ok') throw daEsito(esito);
      await alMassimo(4000, this.remoto.lascia().catch(() => {}));
    }
    await this.cancellaTutto();
  }

  private async cancellaTutto() {
    clearTimeout(this.timer);
    this.inAscolto = false;
    await this.remoto?.zittisci().catch(() => {});
    this.coda = [];
    await this.dep.svuota();
    await this.rileggi();
    this.problema = undefined;
    this.avvisa();
    this.avvisaSchede();
  }
  private async svuotaTranneAccesso() {
    const accesso = Object.fromEntries([...(await this.dep.leggi()).meta].filter(([k]) => k.startsWith('auth:')));
    this.coda = [];
    await this.dep.svuota();
    await this.dep.scriviMeta(accesso);
    await this.rileggi();
  }

  /** Il server non riconosce più questo telefono. Viaggio cancellato: via tutto. Nome liberato: la coda resta per il rientro. */
  private async scollega(epoca?: number) {
    if (epoca !== undefined && this.meta.has('epoca') && epoca !== this.meta.get('epoca')) {
      await this.cancellaTutto();
      this.problema = 'I dati del viaggio sono stati cancellati';
    } else {
      await this.dep.dimentica([...this.base.values()].filter((r) => r.tipo === 'documento' && r.dati.visibilita === 'privato'));
      await this.dep.scriviMeta({ persona: undefined });
      await this.rileggi();
      this.problema = new ErroreStore('non_membro').message;
      this.inAscolto = false;
      await this.remoto?.zittisci().catch(() => {});
      this.avvisaSchede();
    }
    this.avvisa();
  }

  // ======================================================================= sincronizzazione

  private programma(ms: number) {
    if (!this.remoto || this.chiuso || !this.persona) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.sincronizza(), ms);
    (this.timer as unknown as { unref?: () => void }).unref?.();
  }
  /** Prossimo giro: a intervalli regolari se va tutto bene, sempre più rado se la rete non c'è, fermo con l'app nascosta. */
  private riprogramma(ok: boolean) {
    this.falliti = ok ? 0 : this.falliti + 1;
    if (ok && !this.visibile) return;
    this.programma(ok ? this.config.intervallo ?? 30_000 : ATTESE[Math.min(this.falliti, ATTESE.length) - 1]! * (0.8 + Math.random() * 0.4));
  }

  async sincronizza(): Promise<void> {
    await this.pronto;
    if (!this.remoto || !this.persona || this.chiuso) return;
    // i file vanno per conto loro: una foto pesante non deve tenere ferme le spese
    if ((await this.giri()) && this.coda.some((o) => o.tipo === 'documento') && (await this.caricaFile())) await this.giri();
  }

  private giri(): Promise<boolean> {
    if (this.inCorso) { this.ancora = true; return this.inCorso; }
    this.inCorso = (async () => {
      let ok = true;
      try {
        do { this.ancora = false; ok = await this.conBlocco('giro', () => this.giro()); } while (this.ancora && ok && !this.chiuso);
      } finally { this.inCorso = null; }
      return ok;
    })();
    return this.inCorso;
  }
  /** Una scheda alla volta: le altre aspettano il turno e trovano la coda già vuota. */
  private conBlocco<T>(nome: string, fai: () => Promise<T>): Promise<T> {
    const blocchi = globalThis.navigator?.locks;
    return blocchi ? (blocchi.request(`${this.nomeDb}:${nome}`, fai) as Promise<T>) : fai();
  }

  /** Un giro completo: manda la coda, scarica le novità, aggiorna gli elenchi. false: da riprovare. */
  private async giro(): Promise<boolean> {
    if (!this.remoto || !this.persona || this.chiuso) return true;
    try {
      if (!(await this.remoto.haSessione())) { await this.scollega(); return true; }
      await this.invia();
      const programmaCambiato = await this.scarica();
      if (!this.persona) return true;
      this.rete = true;
      this.problema = undefined;
      await this.ricorda({ ultimoAggiornamento: adesso() });
      if (!this.inAscolto && this.config.tempoReale !== false) {
        this.inAscolto = true;
        this.remoto.ascolta(VIAGGIO, () => this.programma(150));
      }
      this.riprogramma(true);
      await this.inviaElenchi(programmaCambiato);
      this.avvisa();
      this.avvisaSchede();
      return true;
    } catch (e) {
      if (this.chiuso) return true;
      if (e instanceof ErroreStore && e.codice === 'non_membro') {
        // nome liberato o viaggio cancellato? lo dice l'epoca
        const n = await this.remoto.rpc<Novita>('cambiamenti').catch(() => null);
        await this.scollega(n?.epoca);
        return true;
      }
      this.rete = !(e instanceof ErroreRete) || e.raggiunto;
      this.problema = this.rete ? new ErroreStore('server').message : undefined;
      if (this.rete) console.error(e);
      this.riprogramma(false);
      this.avvisa();
      return false;
    }
  }

  /** La coda, in ordine. Chi aspetta il proprio file resta indietro senza fermare gli altri. */
  private async invia() {
    for (;;) {
      const fermi = await this.dep.daCaricare();
      const op = (await this.dep.coda()).find((o) => !(o.tipo === 'documento' && fermi.has(o.id)));
      if (!op || this.chiuso) return;
      try {
        const riga = await this.remoto!.rpc<Riga>('applica', { p_op_id: op.op, p_tipo: op.tipo, p_id: op.id, p_campi: op.campi, p_azione: op.azione });
        await this.accettata(op, daRiga(riga));
      } catch (e) {
        if (!this.rifiutoDefinitivo(op, e)) throw e;
        await this.rifiutata(op, e);
      }
    }
  }
  /** Un errore del database che si ripete uguale sulla stessa operazione non è la rete: dopo qualche prova si passa oltre. */
  private rifiutoDefinitivo(op: Op, e: unknown): boolean {
    if (e instanceof ErroreStore) return e.codice !== 'non_membro';
    if (!(e instanceof ErroreRete) || !e.dalDatabase) return false;
    this.fallitiOp = { op: op.op, volte: this.fallitiOp.op === op.op ? this.fallitiOp.volte + 1 : 1 };
    return this.fallitiOp.volte >= TENTATIVI_OP;
  }
  private async accettata(op: Op, rec: Grezzo) {
    await this.dep.conferma(op.n!, rec);
    const k = chiave(op.tipo, op.id);
    if ((this.base.get(k)?.versione ?? 0) <= rec.versione) this.base.set(k, rec);
    this.togliDallaCoda(op);
  }
  private async rifiutata(op: Op, errore: unknown) {
    const messaggio = riconosci(errore).message, quando = adesso();
    await this.dep.rifiuta(op, messaggio, quando);
    this.scartate = [...this.scartate, { op, messaggio, quando }];
    this.togliDallaCoda(op);
  }
  private togliDallaCoda(op: Op) {
    this.coda = this.coda.filter((o) => o.op !== op.op);
    this.ricalcola(op.tipo, op.id);
    this.avvisa();
  }

  /** Solo ciò che è cambiato dopo l'ultima versione vista. true: qualcun altro ha cambiato il programma. */
  private async scarica(): Promise<boolean> {
    let programma = false;
    for (;;) {
      const n = await this.remoto!.rpc<Novita>('cambiamenti', { p_da: this.meta.get('cursore') ?? 0, p_epoca: this.meta.get('epoca') ?? 0 });
      if (n.esito === 'non_membro') { await this.scollega(n.epoca); return false; }
      const righe = n.righe.map(daRiga);
      const nuove = n.azzera ? righe : righe.filter((r) => (this.base.get(chiave(r.tipo, r.id))?.versione ?? 0) < r.versione);
      await this.dep.ricevi(righe, n.rimossi, { cursore: n.versione, epoca: n.epoca }, n.azzera);
      if (nuove.length || n.rimossi.length || n.azzera) await this.rileggi();
      else { this.meta.set('cursore', n.versione); this.meta.set('epoca', n.epoca); }
      programma ||= nuove.some((r) => r.tipo === 'attivita');
      if (!n.altro) return programma;
    }
  }

  // ======================================================================= documenti

  async caricaDocumento(file: File | Blob, meta: Omit<Documento, 'percorso' | 'mime' | 'byte'>): Promise<string> {
    await this.pronto;
    const persona = this.richiediPersona();
    if (meta.persona !== persona) throw new ErroreStore('non_permesso', 'Puoi caricare solo documenti a tuo nome');
    if (file.size > MASSIMO_BYTE) throw new ErroreStore('file_troppo_grande');
    const byte = await file.arrayBuffer();
    const mime = riconosciMime(byte);
    if (!mime || !MIME_AMMESSI.includes(mime)) throw new ErroreStore('file_non_ammesso');
    const id = uuid();
    const campi = soloJson({ ...meta, mime, byte: byte.byteLength, percorso: percorsoDocumento(persona, id) });
    await this.esegui('documento', id, () => ({ azione: 'crea', campi }), { file: { id, byte, mime } });
    return id;
  }

  /** Manda i file in attesa. true se almeno uno è arrivato: resta da mandare la sua scheda. */
  private caricaFile(): Promise<boolean> {
    this.caricamento ??= this.conBlocco('file', async () => {
      let qualcuno = false;
      try {
        for (;;) {
          const daCaricare = await this.dep.daCaricare();
          const op = (await this.dep.coda()).find((o) => o.tipo === 'documento' && daCaricare.has(o.id));
          if (!op || this.chiuso) return qualcuno;
          const f = await this.dep.file(op.id);
          try {
            if (!f) throw new ErroreStore('non_trovato', 'Il file non è più sul telefono');
            await this.remoto!.carica(percorsoDocumento(op.persona, op.id), f.byte, f.mime);
            qualcuno = true;
          } catch (e) {
            if (!(e instanceof ErroreStore)) throw e;
            for (const o of (await this.dep.coda()).filter((x) => x.tipo === 'documento' && x.id === op.id)) await this.rifiutata(o, e);
          }
          await this.dep.caricato(op.id);
        }
      } catch (e) {
        if (!(e instanceof ErroreRete)) console.error(e);
        this.riprogramma(false);
        return qualcuno;
      }
    }).finally(() => { this.caricamento = null; });
    return this.caricamento;
  }

  async apriDocumento(id: string): Promise<Blob | null> {
    await this.pronto;
    const doc = this.uno('documento', id);
    if (!doc) return null;
    const f = (await this.dep.file(id)) ?? (await this.prendiFile(doc).catch(() => undefined));
    return f ? new Blob([f.byte], { type: f.mime }) : null;
  }
  private async prendiFile(doc: Rec<'documento'>): Promise<FileLocale | undefined> {
    const byte = await this.remoto?.scarica(doc.dati.percorso);
    if (!byte) return undefined;
    const f = { id: doc.id, byte, mime: doc.dati.mime };
    // spazio finito: il documento si apre comunque, solo non resta sul telefono
    await this.dep.scriviFile(f).then(() => { this.file.add(doc.id); this.avvisa(); }, () => {});
    return f;
  }
  async scaricaDocumentiOffline() {
    await this.pronto;
    let errore: unknown;
    for (const d of this.tutti('documento')) {
      if (this.file.has(d.id)) continue;
      try { await this.prendiFile(d); } catch (e) {
        errore = e;
        if (e instanceof ErroreRete && !e.raggiunto) break;
      }
    }
    if (errore) throw riconosci(errore);
  }
  documentiOffline() {
    const v = this.tutti('documento');
    return { salvati: v.filter((d) => this.file.has(d.id)).length, totale: v.length };
  }

  // ======================================================================= modifiche rifiutate

  rifiutate(): ModificaRifiutata[] {
    return this.scartate.map(({ op, messaggio, quando }) => ({ op: op.op, tipo: op.tipo, id: op.id, campi: op.effetto.campi, messaggio, quando }));
  }
  async riprovaRifiutate() {
    await this.pronto;
    await this.dep.riaccoda();
    await this.rileggi();
    this.avvisa();
    this.avvisaSchede();
    await this.sincronizza();
  }
  async scartaRifiutate() {
    await this.pronto;
    await this.dep.scartaRifiutate();
    this.scartate = [];
    this.avvisa();
    this.avvisaSchede();
  }

  // ======================================================================= notifiche

  async attivaPush(reg: ServiceWorkerRegistration): Promise<'attive' | 'negate' | 'non supportate'> {
    if (!this.remoto || !this.config.vapid || typeof Notification === 'undefined' || !reg.pushManager) return 'non supportate';
    // prima il permesso: su iPhone va chiesto dentro il tocco, senza aspettare altro
    if ((await Notification.requestPermission()) !== 'granted') return 'negate';
    this.registrazione = reg;
    const chiavePubblica = daBase64url(this.config.vapid);
    let iscrizione = await reg.pushManager.getSubscription();
    const usata = iscrizione?.options.applicationServerKey;
    if (iscrizione && usata && !uguali([...new Uint8Array(usata)], [...chiavePubblica])) {
      await iscrizione.unsubscribe();
      iscrizione = null;
    }
    iscrizione ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiavePubblica });
    const { endpoint, keys } = iscrizione.toJSON();
    await this.chiedi((r) => r.rpc('iscrivi_push', { p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth }));
    await this.ricorda({ push: endpoint });
    this.avvisa();
    return 'attive';
  }
  async disattivaPush() {
    await this.pronto;
    const endpoint = this.meta.get('push') as string | undefined;
    if (!endpoint) return;
    const reg = this.registrazione ?? (await alMassimo(1000, globalThis.navigator?.serviceWorker?.ready ?? Promise.resolve(undefined)));
    await (await reg?.pushManager?.getSubscription())?.unsubscribe();
    await this.ricorda({ push: undefined });
    this.avvisa();
    // se ora non c'è rete, al primo invio il server scopre che l'iscrizione è scaduta e la toglie da solo
    await this.remoto?.rpc('cancella_push', { p_endpoint: endpoint }).catch(() => {});
  }
  pushAttive() { return this.meta.has('push') && (typeof Notification === 'undefined' || Notification.permission === 'granted'); }
  notificaDiProva() { return this.chiedi(async (r) => { await r.rpc('notifica_di_prova'); }); }

  // ======================================================================= elenchi per notifiche e widget

  pianificaNotifiche(lista: NotificaPianificata[]) { return this.preparaElenco('notifiche', lista); }
  pubblicaWidget(prossime: ProssimaWidget[]) { return this.preparaElenco('widget', prossime); }

  /** Si può chiamare a ogni cambiamento: se l'elenco è uguale all'ultimo inviato non parte niente. Senza rete aspetta. */
  private async preparaElenco(nome: NomeElenco, lista: unknown[]) {
    await this.pronto;
    if (!this.remoto || !this.persona) return;
    const impronta = JSON.stringify(lista);
    const inAttesa = this.meta.get(`elenco:${nome}`) as Elenco | undefined;
    if ((inAttesa?.impronta ?? this.meta.get(`inviato:${nome}`)) === impronta) return;
    await this.ricorda({ [`elenco:${nome}`]: { lista, impronta } satisfies Elenco });
    this.programma(300);
  }
  private async inviaElenchi(programmaCambiato: boolean) {
    for (const nome of Object.keys(ELENCHI) as NomeElenco[]) {
      const e = this.meta.get(`elenco:${nome}`) as Elenco | undefined;
      if (!e) continue;
      // l'elenco è stato calcolato su un programma vecchio: si lascia all'app il tempo di rifarlo
      if (programmaCambiato) { this.programma(1500); return; }
      try {
        const { esito } = await this.remoto!.rpc<{ esito: string }>(ELENCHI[nome], { p_lista: e.lista, p_versione: this.meta.get('cursore') ?? 0 });
        if (esito === 'superato') { this.programma(500); return; }
      } catch (errore) {
        if (!(errore instanceof ErroreStore) || errore.codice === 'non_membro') throw errore;
        console.error(errore); // elenco rifiutato per sempre: riprovare non serve
      }
      const ancoraQuello = (this.meta.get(`elenco:${nome}`) as Elenco | undefined)?.impronta === e.impronta;
      await this.ricorda({ [`inviato:${nome}`]: e.impronta, ...(ancoraQuello ? { [`elenco:${nome}`]: undefined } : {}) });
      if (!ancoraQuello) this.programma(300);
    }
  }

  creaCodiceWidget() { return this.chiedi((r) => r.rpc<string>('crea_codice_widget')); }
  revocaCodiceWidget() { return this.chiedi(async (r) => { await r.rpc('revoca_codice_widget'); }); }

  // La banda: lo stato arriva sempre dal server, che è l'unico a sapere chi ha quale parte
  banda() { return this.chiedi((r) => r.rpc<StatoBanda>('banda')); }
  riscattaParte() { return this.chiedi((r) => r.rpc<StatoBanda>('riscatta_parte')); }
  consegnaParte(suono: string) { return this.chiedi((r) => r.rpc<StatoBanda>('consegna_parte', { p_suono: suono })); }
  suonoBanda(strumento: string) { return this.chiedi((r) => r.rpc<string | null>('suono_banda', { p_strumento: strumento })); }
  telefonoPronto(via = false) { return this.chiedi((r) => r.rpc<StatoBanda>('telefono_pronto', { p_via: via })); }

  async chiudi() {
    this.chiuso = true;
    clearTimeout(this.timer);
    for (const f of this.smonta) f();
    this.canale?.close();
    this.canale = null;
    await this.pronto.catch(() => {});
    await this.remoto?.chiudi().catch(() => {});
    await Promise.allSettled([this.inCorso, this.caricamento]);
    this.dep?.chiudi();
  }
}

const esterno = (r: Grezzo, inAttesa: boolean): Rec => ({
  id: r.id, tipo: r.tipo, dati: r.dati as unknown as MappaTipi[TipoRecord], eliminato: r.eliminato, autore: r.autore, aggiornatoIl: r.aggiornatoIl,
  ...(inAttesa ? { inAttesa } : {}),
});
const alMassimo = <T>(ms: number, p: Promise<T>): Promise<T | undefined> => {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<undefined>((ok) => { t = setTimeout(ok, ms, undefined); })]).finally(() => clearTimeout(t));
};
const daBase64url = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
