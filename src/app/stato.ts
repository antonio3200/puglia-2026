import { computed, signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import viaggioJson from '../dati/viaggio.json';
import { creaStore } from '../core';
import type { DataISO, Impostazioni, ModificaAttivita, PersonaId, Rec, Scenario, TipoRecord, Viaggio } from '../tipi';
import { SUPABASE_CHIAVE, SUPABASE_URL, VAPID_PUBBLICA } from './config';
import { adessoEDopo, calcolaProgramma, inizioMs, fineMs, personeDi, type Cambio } from './programma';
import { dataOraRoma, istante } from './tempo';

export const viaggio = viaggioJson as unknown as Viaggio;
export const store = creaStore({ url: SUPABASE_URL || undefined, chiave: SUPABASE_CHIAVE || undefined, vapid: VAPID_PUBBLICA || undefined, ...(import.meta.env.VITE_PROVA ? { tempoReale: false, intervallo: 1000 } : {}) });

// ---- reattività
const versione = signal(0);
store.ascolta(() => { versione.value++; });
export const rec = <T extends TipoRecord>(t: T): Rec<T>[] => { versione.value; return store.tutti(t); };
export const uno = <T extends TipoRecord>(t: T, id: string): Rec<T> | undefined => { versione.value; return store.uno(t, id); };
export const sessione = computed(() => { versione.value; return store.sessione(); });
export const statoRete = computed(() => { versione.value; return store.stato(); });
export const io = computed<PersonaId>(() => sessione.value?.persona ?? 'antonio');

// ---- orologio (con ?ora=2026-12-29T14:00 si prova l'app in un altro momento)
const prova = new URLSearchParams(location.search).get('ora')?.match(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)$/);
const scarto = prova ? istante(prova[1]!, prova[2]!) - Date.now() : 0;
export const orologio = signal(Date.now() + scarto);
const batti = () => { orologio.value = Date.now() + scarto; };
setInterval(batti, 15_000);
document.addEventListener('visibilitychange', batti);
export const inProva = !!prova;

// ---- derivati
export const impostazioni = computed<Impostazioni>(() => uno('impostazioni', 'impostazioni')?.dati ?? {});
export const persone = computed(() => personeDi(viaggio));
/** Chi usa questo telefono segue il viaggio da casa */
export const daCasa = computed(() => !persone.value.includes(io.value));
export const nomeDi = (p: PersonaId) => viaggio.persone.find((x) => x.id === p)?.nome ?? p;
export const programma = computed(() => calcolaProgramma(viaggio, rec('attivita')));
export const momento = computed(() => adessoEDopo(programma.value, orologio.value));
export const oggi = computed(() => dataOraRoma(orologio.value));
export const giorni = viaggio.giorni.map((g) => g.data);
export const giornoAttivo = signal<DataISO>(giorni.includes(oggi.peek().data) ? oggi.peek().data : giorni[0]!);
export const equipaggi = computed(() => {
  if (numeroAuto.value === 1) return { a: persone.value, b: [] as PersonaId[] };
  const e = impostazioni.value.equipaggi;
  const b = (e?.b ?? ['fabiana', 'raffaella', 'filippo']) as PersonaId[];
  return { a: persone.value.filter((p) => !b.includes(p)), b };
});
/** Valori di partenza delle auto, finché nessuno li cambia nell'app. Il consumo è una stima */
export const AUTO = { a: { nome: 'Skoda Yeti', consumo: 8 }, b: { nome: 'Toyota Yaris', consumo: 6 } } as const;
export const nomeAuto = (k: 'a' | 'b') => impostazioni.value.auto?.[k]?.nome ?? AUTO[k].nome;
export const numeroAuto = computed(() => (persone.value.length > 5 ? 2 : 1));
/** quota di viaggio trascorsa, 0-1: accende la luminaria */
export const avanzamento = computed(() => {
  const v = programma.value.filter((x) => !x.saltata);
  if (!v.length) return 0;
  const a = inizioMs(v[0]!), b = Math.max(...v.map(fineMs));
  return Math.min(1, Math.max(0, (orologio.value - a) / (b - a)));
});
export const avanzamentoGiorno = (g: DataISO) => {
  const v = programma.value.filter((x) => x.giorno === g && !x.saltata);
  if (!v.length) return 0;
  return v.filter((x) => fineMs(x) <= orologio.value).length / v.length;
};

// ---- navigazione
export type Pagina = 'oggi' | 'itinerario' | 'spese' | 'mappa' | 'altro' | 'biglietti' | 'prenotazioni' | 'auto' | 'casa' | 'info' | 'storico' | 'impostazioni' | 'giochi' | 'guida' | 'banda';
const leggi = () => (location.hash.replace(/^#\//, '').split('?')[0] || 'oggi') as Pagina;
export const pagina = signal<Pagina>(leggi());
addEventListener('hashchange', () => { pagina.value = leggi(); foglio.value = null; scrollTo(0, 0); });
export const vai = (p: Pagina) => { location.hash = `#/${p}`; };

// ---- foglio e messaggi
export const foglio = signal<{ titolo: string; corpo: ComponentChildren } | null>(null);
export const apri = (titolo: string, corpo: ComponentChildren) => { foglio.value = { titolo, corpo }; };
export const chiudi = () => { foglio.value = null; };
export const messaggio = signal<{ testo: string; annulla?: () => void; tasto?: string; n: number } | null>(null);
let timer = 0;
export function dillo(testo: string, annulla?: () => void, tasto?: string): void {
  messaggio.value = { testo, annulla, tasto, n: Date.now() };
  clearTimeout(timer);
  timer = window.setTimeout(() => { messaggio.value = null; }, annulla ? 7000 : 3500);
}

/** Applica cambi al programma con "Annulla" che rimette i valori precedenti */
export async function applicaCambi(cambi: Cambio[], testo: string): Promise<void> {
  if (!cambi.length) return;
  const prima = cambi.map(({ id, campi }) => {
    const d = (store.uno('attivita', id)?.dati ?? {}) as Record<string, unknown>;
    return { id, campi: Object.fromEntries(Object.keys(campi).map((k) => [k, d[k] ?? null])) as Partial<ModificaAttivita> };
  });
  for (const c of cambi) await store.scrivi('attivita', c.id, c.campi);
  dillo(testo, async () => { for (const c of prima) await store.scrivi('attivita', c.id, c.campi); dillo('Rimesso com\'era'); });
}
/** Elimina un elemento condiviso, con "Annulla" */
export async function togli(tipo: TipoRecord, id: string, testo: string): Promise<void> {
  await store.elimina(tipo, id);
  dillo(testo, () => void store.ripristina(tipo, id));
}
export const nuovoId = () => crypto.randomUUID();
