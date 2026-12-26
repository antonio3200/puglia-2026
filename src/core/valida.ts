// Controlli prima di salvare. Il database li ripete per conto suo (privato.controlla): questi servono a
// dare subito un messaggio chiaro, non a proteggere i dati.

import type { PersonaId, Spesa, TipoRecord } from '../tipi';
import { MASSIMO_CENTESIMI, PERSONE, erroreDivisione } from './conti';
import { ErroreStore } from './errori';
import type { Campi, Grezzo } from './unione';

export const VIAGGIO = 'puglia-2026';
export const MASSIMO_BYTE = 10 * 1024 * 1024;
export const MIME_AMMESSI = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/avif', 'application/pdf'];
const MASSIMO_JSON = 20_000;
const CATEGORIE = ['casa', 'cibo', 'carburante', 'pedaggi', 'parcheggi', 'ingressi', 'spesa', 'altro'];

const testo = (v: unknown, massimo: number): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= massimo;
const nota = (v: unknown): v is PersonaId => PERSONE.includes(v as PersonaId);
const dataValida = (v: unknown) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const no = (messaggio: string): never => { throw new ErroreStore('non_valido', messaggio); };

export const percorsoDocumento = (persona: PersonaId, id: string) => `${VIAGGIO}/${persona}/${id}`;

/** Voti, profili e documenti li tocca solo la persona a cui appartengono. */
export function controllaPermesso(tipo: TipoRecord, id: string, dati: Campi, persona: PersonaId): void {
  const mio = tipo === 'voto' ? dati.persona === persona && id === `${String(dati.attivita)}:${persona}`
    : tipo === 'profilo' ? id === persona
      : tipo === 'documento' ? dati.persona === persona
        : true;
  if (!mio) throw new ErroreStore('non_permesso');
}

export function controllaDati(tipo: TipoRecord, id: string, d: Campi, prima?: Grezzo): void {
  if (!id || id.length > 200 || /[\u0000-\u001f]/.test(id)) no("L'identificativo non è valido");
  if (JSON.stringify(d).length > MASSIMO_JSON) no('Il testo è troppo lungo');
  switch (tipo) {
    case 'spesa': {
      if (!testo(d.titolo, 200)) no('Manca il titolo della spesa');
      const errore = erroreDivisione(d as Partial<Spesa>);
      if (errore) no(errore);
      if (!CATEGORIE.includes(d.categoria as string)) no('Manca la categoria');
      if (!dataValida(d.data)) no('La data non è valida');
      return;
    }
    case 'rimborso':
      if (!nota(d.da) || !nota(d.a) || d.da === d.a) no('Scegli due persone diverse');
      if (!Number.isSafeInteger(d.centesimi) || (d.centesimi as number) <= 0 || (d.centesimi as number) > MASSIMO_CENTESIMI) no("L'importo non è valido");
      if (!dataValida(d.data)) no('La data non è valida');
      return;
    case 'voto':
      if (!testo(d.attivita, 150) || !testo(d.luogo, 150)) no('Il voto non è completo');
      return;
    case 'casa': case 'impostazioni':
      if (id !== tipo) no("L'identificativo non è valido");
      if (tipo === 'impostazioni' && d.scenario !== undefined && d.scenario !== 'cinque' && d.scenario !== 'sei') no('Lo scenario non è valido');
      return;
    case 'documento': {
      if (!testo(d.titolo, 200)) no('Manca il titolo del documento');
      if (d.visibilita !== 'privato' && d.visibilita !== 'gruppo') no('Scegli chi può vedere il documento');
      if (!MIME_AMMESSI.includes(d.mime as string)) throw new ErroreStore('file_non_ammesso');
      if (!Number.isSafeInteger(d.byte) || (d.byte as number) <= 0) no('Il file è vuoto');
      if ((d.byte as number) > MASSIMO_BYTE) throw new ErroreStore('file_troppo_grande');
      if (!/^[A-Za-z0-9-]{8,64}$/.test(id) || d.percorso !== percorsoDocumento(d.persona as PersonaId, id)) no('Il percorso del file non è valido');
      if (prima && !prima.eliminato && ['persona', 'percorso', 'mime', 'byte'].some((k) => prima.dati[k] !== d[k])) no('Il file di un documento non si cambia: caricane uno nuovo');
      return;
    }
    default:
  }
}

const ascii = (b: Uint8Array, da: number, a: number) => String.fromCharCode(...b.slice(da, a));
const FIRME: [string, (b: Uint8Array) => boolean][] = [
  ['application/pdf', (b) => ascii(b, 0, 5) === '%PDF-'],
  ['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['image/png', (b) => b[0] === 0x89 && ascii(b, 1, 4) === 'PNG'],
  ['image/gif', (b) => ascii(b, 0, 4) === 'GIF8'],
  ['image/webp', (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP'],
  ['image/avif', (b) => ascii(b, 4, 8) === 'ftyp' && /^avi[fs]/.test(ascii(b, 8, 12))],
  ['image/heic', (b) => ascii(b, 4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(ascii(b, 8, 12))],
];

/** Il tipo si legge dal contenuto: alcuni telefoni non lo dichiarano e un'estensione può mentire. */
export function riconosciMime(byte: ArrayBuffer): string | null {
  const b = new Uint8Array(byte.slice(0, 16));
  return FIRME.find(([, prova]) => prova(b))?.[0] ?? null;
}
