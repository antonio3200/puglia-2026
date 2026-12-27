// COPIA di src/core/conti.ts: non modificare qui, eseguire "node supabase/copia-condivisi.mjs"
// Conti del viaggio: funzioni pure, solo centesimi interi.
// Le usa anche la funzione del widget (copia generata da supabase/copia-condivisi.mjs):
// qui dentro niente import oltre ai tipi e niente API del browser.
//
// Regola dei resti. Quando il totale non si divide esattamente, ognuno paga la parte intera
// e i centesimi avanzati (sempre meno dei partecipanti) vanno uno a testa a persone consecutive
// nell'ordine fisso di PERSONE, partendo dalla posizione "parte intera modulo numero di partecipanti".
// Il risultato dipende solo dall'importo e da chi partecipa: non dall'ordine della lista, dal titolo
// o da chi ha pagato. Il punto di partenza gira con l'importo, così non tocca sempre agli stessi.

import type { PersonaId, Rec, Spesa } from './tipi.ts';

/** Ordine fisso di riferimento per resti e bonifici. */
export const PERSONE: readonly PersonaId[] = ['antonio', 'valentina', 'filippo', 'giulio', 'raffaella', 'fabiana'];

/** Un milione di euro: oltre è certamente un errore di battitura. */
export const MASSIMO_CENTESIMI = 100_000_000;

export type Saldi = Record<PersonaId, number>;
export interface Bonifico { da: PersonaId; a: PersonaId; centesimi: number }

const interoValido = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n);
const nota = (p: unknown): p is PersonaId => PERSONE.includes(p as PersonaId);

/** Motivo per cui importo e divisione non tornano, oppure null. Stesse regole del database. */
export function erroreDivisione(s: Partial<Spesa>): string | null {
  if (!interoValido(s.centesimi) || s.centesimi <= 0 || s.centesimi > MASSIMO_CENTESIMI) return "L'importo non è valido";
  if (!nota(s.pagatoDa)) return 'Manca chi ha pagato';
  const p = s.partecipanti;
  if (!Array.isArray(p) || p.length === 0) return 'Scegli almeno una persona tra cui dividere';
  if (!p.every(nota) || new Set(p).size !== p.length) return "L'elenco dei partecipanti non è valido";
  if (s.divisione === 'uguale') return null;
  if (s.divisione !== 'personalizzata') return 'Il tipo di divisione non è valido';
  const q = s.quote;
  if (!q || typeof q !== 'object') return 'Mancano le quote';
  let somma = 0;
  for (const [chi, c] of Object.entries(q)) {
    if (!p.includes(chi as PersonaId)) return 'Una quota è di chi non partecipa';
    if (!interoValido(c) || c < 0) return 'Una quota non è valida';
    somma += c;
  }
  return somma === s.centesimi ? null : 'Le quote non fanno il totale';
}

/** Quanto spetta a ciascun partecipante. La somma è sempre uguale al totale; spesa non valida: errore. */
export function quote(s: Spesa): Partial<Record<PersonaId, number>> {
  const errore = erroreDivisione(s);
  if (errore) throw new RangeError(errore);
  const chi = PERSONE.filter((p) => s.partecipanti.includes(p));
  const r: Partial<Record<PersonaId, number>> = {};
  if (s.divisione === 'personalizzata') {
    for (const p of chi) r[p] = s.quote![p] ?? 0;
    return r;
  }
  const base = Math.floor(s.centesimi / chi.length);
  const resto = s.centesimi - base * chi.length;
  chi.forEach((p, i) => {
    const distanza = (i - (base % chi.length) + chi.length) % chi.length;
    r[p] = base + (distanza < resto ? 1 : 0);
  });
  return r;
}

/**
 * Divide in proporzione alle "parti" di ciascuno: 2 parti pagano il doppio di 1. La somma è sempre il totale.
 * I centesimi avanzati vanno a chi ci ha perso di più nell'arrotondamento; a pari merito vale lo stesso giro di "quote",
 * quindi con una parte a testa il risultato è identico alla divisione in parti uguali.
 */
export function dividiInParti(centesimi: number, parti: Partial<Record<PersonaId, number>>): Partial<Record<PersonaId, number>> {
  const chi = PERSONE.filter((p) => (parti[p] ?? 0) > 0), tutte = chi.reduce((t, p) => t + parti[p]!, 0);
  if (!interoValido(centesimi) || centesimi < 0 || !chi.length || !chi.every((p) => interoValido(parti[p]))) throw new RangeError('La divisione in parti non è valida');
  const righe = chi.map((p, i) => ({ p, base: Math.floor((centesimi * parti[p]!) / tutte), resto: (centesimi * parti[p]!) % tutte, giro: (i - (Math.floor(centesimi / chi.length) % chi.length) + chi.length) % chi.length }));
  let avanzo = centesimi - righe.reduce((t, x) => t + x.base, 0);
  for (const x of [...righe].sort((a, b) => b.resto - a.resto || a.giro - b.giro)) { if (avanzo <= 0) break; x.base++; avanzo--; }
  return Object.fromEntries(righe.map((x) => [x.p, x.base]));
}

const attivi = <T extends { eliminato: boolean }>(v: readonly T[]) => v.filter((r) => !r.eliminato);

/**
 * Pagato meno quota, più i rimborsi fatti, meno quelli ricevuti. Positivo: deve ricevere. Somma sempre zero.
 * Una spesa non valida (può capitare solo per un attimo, tra una modifica locale e la risposta del server) non conta.
 */
export function saldi(spese: readonly Rec<'spesa'>[], rimborsi: readonly Rec<'rimborso'>[]): Saldi {
  const s = Object.fromEntries(PERSONE.map((p) => [p, 0])) as Saldi;
  for (const { dati } of attivi(spese)) {
    if (erroreDivisione(dati)) continue;
    s[dati.pagatoDa] += dati.centesimi;
    for (const [p, c] of Object.entries(quote(dati))) s[p as PersonaId] -= c!;
  }
  for (const { dati } of attivi(rimborsi)) {
    if (!nota(dati.da) || !nota(dati.a) || dati.da === dati.a || !interoValido(dati.centesimi) || dati.centesimi <= 0) continue;
    s[dati.da] += dati.centesimi;
    s[dati.a] -= dati.centesimi;
  }
  return s;
}

/**
 * Numero minimo esatto di bonifici che azzera i saldi.
 * Chi ha un saldo diverso da zero va diviso nel maggior numero possibile di gruppi a somma zero:
 * un gruppo di k persone si chiude con k-1 bonifici, quindi più gruppi significa meno bonifici.
 * Il numero massimo di gruppi si trova con la programmazione dinamica sui sottoinsiemi (al più 2^6).
 */
export function bonifici(saldi: Partial<Saldi>): Bonifico[] {
  const chi = PERSONE.filter((p) => (saldi[p] ?? 0) !== 0);
  const valori = chi.map((p) => saldi[p]!);
  if (!valori.every(interoValido) || valori.reduce((a, b) => a + b, 0) !== 0) throw new RangeError('I saldi non fanno zero');
  if (chi.length === 0) return [];

  const tutti = (1 << chi.length) - 1;
  const somme = new Array<number>(tutti + 1).fill(0);
  const gruppi = new Array<number>(tutti + 1).fill(0); // massimo numero di gruppi a somma zero completati
  const ultimo = new Array<number>(tutti + 1).fill(-1); // persona aggiunta per ultima nella soluzione migliore
  for (let m = 1; m <= tutti; m++) {
    const primo = 31 - Math.clz32(m & -m);
    somme[m] = somme[m & (m - 1)]! + valori[primo]!;
    let migliore = -1;
    for (let i = 0; i < chi.length; i++) {
      if (m & (1 << i) && gruppi[m ^ (1 << i)]! > migliore) { migliore = gruppi[m ^ (1 << i)]!; ultimo[m] = i; }
    }
    gruppi[m] = migliore + (somme[m] === 0 ? 1 : 0);
  }

  const risultato: Bonifico[] = [];
  let resto = tutti;
  while (resto) {
    // risale la soluzione fino al precedente sottoinsieme a somma zero: le persone tolte sono un gruppo
    let gruppo = 0;
    do { const i = ultimo[resto]!; gruppo |= 1 << i; resto ^= 1 << i; } while (somme[resto] !== 0);
    risultato.push(...chiudiGruppo(chi.map((p, i) => ({ p, c: valori[i]!, dentro: (gruppo & (1 << i)) !== 0 })).filter((x) => x.dentro)));
  }
  return risultato.sort((x, y) => PERSONE.indexOf(x.da) - PERSONE.indexOf(y.da) || PERSONE.indexOf(x.a) - PERSONE.indexOf(y.a));
}

/** Il debito più alto paga il credito più alto: ogni bonifico azzera una persona, l'ultimo ne azzera due. */
function chiudiGruppo(gruppo: { p: PersonaId; c: number }[]): Bonifico[] {
  const fatti: Bonifico[] = [];
  for (;;) {
    let debito = gruppo[0]!, credito = gruppo[0]!;
    for (const x of gruppo) { if (x.c < debito.c) debito = x; if (x.c > credito.c) credito = x; }
    if (debito.c === 0) return fatti;
    const centesimi = Math.min(-debito.c, credito.c);
    fatti.push({ da: debito.p, a: credito.p, centesimi });
    debito.c += centesimi;
    credito.c -= centesimi;
  }
}

/**
 * media: totale diviso per "persone", arrotondato al centesimo.
 * divisioneSemplice: tutte le spese sono in parti uguali tra tutte le "persone" e non ci sono rimborsi,
 * quindi "pagato meno media" spiega il saldo (a meno dei centesimi di resto).
 */
export function riepilogo(
  persona: PersonaId, spese: readonly Rec<'spesa'>[], rimborsi: readonly Rec<'rimborso'>[], persone: readonly PersonaId[],
): { pagato: number; totale: number; media: number; saldo: number; divisioneSemplice: boolean } {
  const valide = attivi(spese).filter((s) => !erroreDivisione(s.dati));
  let pagato = 0, totale = 0;
  for (const { dati } of valide) { totale += dati.centesimi; if (dati.pagatoDa === persona) pagato += dati.centesimi; }
  const tutte = new Set(persone);
  return {
    pagato, totale,
    media: persone.length ? Math.round(totale / persone.length) : 0,
    saldo: saldi(spese, rimborsi)[persona],
    divisioneSemplice: attivi(rimborsi).length === 0 && valide.every(({ dati }) =>
      dati.divisione === 'uguale' && dati.partecipanti.length === tutte.size && dati.partecipanti.every((p) => tutte.has(p))),
  };
}

const numero = (centesimi: number) => {
  const c = Math.abs(centesimi);
  const intero = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${centesimi < 0 ? '-' : ''}${intero},${String(c % 100).padStart(2, '0')}`;
};

/** 3400 -> "34,00 €" */
export const formattaEuro = (centesimi: number): string => `${numero(Math.round(centesimi) || 0)} €`;

/** "34,5" -> 3450. Il punto vale come decimale ("34.50") o come migliaia ("1.234"). Vuoto, negativo o ambiguo: null. */
export function leggiEuro(testo: string): number | null {
  const t = testo.replace(/€|\s/g, '');
  const m = /^(\d{1,3}(?:\.\d{3})+|\d*)(?:,(\d{0,2}))?$/.exec(t) ?? /^(\d*)\.(\d{1,2})$/.exec(t);
  if (!m || !(m[1] || m[2])) return null;
  const c = Number(m[1]!.replace(/\./g, '') || '0') * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return c <= MASSIMO_CENTESIMI ? c : null;
}

export const testoSaldo = (centesimi: number): string =>
  centesimi > 0 ? `Devi ricevere ${formattaEuro(centesimi)}` : centesimi < 0 ? `Devi dare ${formattaEuro(-centesimi)}` : 'Sei in pari';

/** Cella CSV: tra virgolette se serve, e mai interpretabile come formula da un foglio di calcolo. */
function cella(v: string | number | undefined): string {
  let t = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(t) && !/^-?[\d.]+,\d\d$/.test(t)) t = `'${t}`;
  return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** Punto e virgola, virgola decimale e BOM: si apre con un doppio clic in un foglio di calcolo italiano. */
export function csvSpese(spese: readonly Rec<'spesa'>[], rimborsi: readonly Rec<'rimborso'>[], nomi: Partial<Record<PersonaId, string>>): string {
  const nome = (p: PersonaId) => nomi[p] ?? p;
  const righe: (string | number | undefined)[][] = [
    ['Data', 'Tipo', 'Titolo', 'Categoria', 'Pagato da', 'Importo', 'Divisione', ...PERSONE.map((p) => `Quota ${nome(p)}`), 'Nota'],
  ];
  const vuote = PERSONE.map(() => '');
  const perData = <T extends { dati: { data: string }; aggiornatoIl: string }>(v: readonly T[]) =>
    [...v].sort((x, y) => x.dati.data.localeCompare(y.dati.data) || x.aggiornatoIl.localeCompare(y.aggiornatoIl));
  for (const { dati: d } of perData(attivi(spese).filter((s) => !erroreDivisione(s.dati)))) {
    const q = quote(d);
    righe.push([d.data, 'spesa', d.titolo, d.categoria, nome(d.pagatoDa), numero(d.centesimi), d.divisione,
      ...PERSONE.map((p) => (q[p] === undefined ? '' : numero(q[p]!))), d.nota]);
  }
  for (const { dati: d } of perData(attivi(rimborsi))) {
    righe.push([d.data, 'rimborso', `${nome(d.da)} a ${nome(d.a)}`, '', nome(d.da), numero(d.centesimi), '', ...vuote, '']);
  }
  const finali = saldi(spese, rimborsi);
  for (const p of PERSONE) if (nomi[p]) righe.push(['', 'saldo', nome(p), '', '', numero(finali[p]), '', ...vuote, '']);
  return `\uFEFF${righe.map((r) => r.map(cella).join(';')).join('\r\n')}\r\n`;
}
