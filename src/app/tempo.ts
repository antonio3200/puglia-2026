import type { DataISO, Ora } from '../tipi';

const FUSO = 'Europe/Rome';

export const minuti = (o: Ora): number => {
  const [h, m] = o.split(':').map(Number);
  return h! * 60 + m!;
};
/** 1500 -> "25:00" (formato interno, oltre la mezzanotte continua) */
export const oraDa = (min: number): Ora => {
  const m = Math.max(0, Math.round(min));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
/** "25:00" -> "01:00" */
export const mostraOra = (o: Ora): string => oraDa(minuti(o) % 1440);

function scartoRoma(istante: number): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(istante)).map((x) => [x.type, x.value]),
  );
  return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!) - Math.floor(istante / 1000) * 1000;
}
/** Data e ora italiane in istante assoluto, qualunque sia il fuso del telefono */
export function istante(data: DataISO, ora: Ora): number {
  const [a, m, g] = data.split('-').map(Number);
  const finto = Date.UTC(a!, m! - 1, g!, 0, minuti(ora));
  return finto - scartoRoma(finto - scartoRoma(finto));
}
export function dataOraRoma(ist: number): { data: DataISO; min: number } {
  const d = new Date(ist + scartoRoma(ist));
  return { data: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('it-IT', { timeZone: 'UTC', ...o });
const comeData = (d: DataISO) => new Date(`${d}T12:00:00Z`);
export const giornoLungo = (d: DataISO) => f({ weekday: 'long', day: 'numeric', month: 'long' }).format(comeData(d));
export const giornoCorto = (d: DataISO) => f({ weekday: 'short' }).format(comeData(d)).replace('.', '');
export const numeroGiorno = (d: DataISO) => String(Number(d.slice(8)));

/** "tra 25 min", "tra 2 h 10 min", "tra 3 giorni" */
export function traQuanto(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return 'adesso';
  if (m < 60) return `tra ${m} min`;
  if (m < 1440) return m % 60 ? `tra ${Math.floor(m / 60)} h ${m % 60} min` : `tra ${Math.floor(m / 60)} h`;
  const g = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  return `tra ${g === 1 ? '1 giorno' : `${g} giorni`}${g < 3 && h ? ` e ${h} h` : ''}`;
}
/** "1h30", per gli spazi stretti */
export const durataCorta = (min: number): string => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`);
export function durataTesto(min: number): string {
  if (min < 60) return `${min} min`;
  return min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.floor(min / 60)} h`;
}
