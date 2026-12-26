import { describe, expect, it } from 'vitest';
import type { Luogo, Rec, Viaggio } from '../tipi';
import { adessoEDopo, calcolaProgramma, controllaOrario, riordina, ritardo } from './programma';
import { dataOraRoma, giornoLungo, istante, traQuanto } from './tempo';
import { creaIcs } from './calendario';

const G = '2026-12-29';
const luogo = (id: string, fasce: [string, string][]): Luogo => ({ id, nome: 'Osteria ' + id.toUpperCase(), tipo: 'ristorante', citta: 'X', lat: 0, lon: 0, mappe: '', orari: { [G]: { fasce, stato: 'verificato' } }, prenotazione: 'non serve', fonte: '', verificatoIl: G, stato: 'verificato' });
const att = (id: string, inizio: string, durata: number, l?: string, alternative: string[] = []) => ({ id, giorno: G, inizio, durata, titolo: 'Pranzo da Osteria ' + (l ?? id).toUpperCase(), tipo: 'pasto' as const, luogo: l, alternative, descrizione: '', illustrazione: 'tavola' as const });
const v = { luoghi: [luogo('a', [['12:00', '14:30']]), luogo('b', [['12:00', '15:00']]), luogo('c', [])], attivita: [att('uno', '10:00', 60), att('due', '12:30', 90, 'a', ['b', 'c']), att('tre', '15:00', 60)] } as unknown as Viaggio;
const mod = (id: string, dati: object): Rec<'attivita'> => ({ id, tipo: 'attivita', dati, eliminato: false, autore: 'antonio', aggiornatoIl: '' });

describe('programma', () => {
  it('le date del viaggio cadono nei giorni giusti', () => {
    expect(giornoLungo('2026-12-29')).toBe('martedì 29 dicembre');
    expect(giornoLungo('2026-12-30')).toBe('mercoledì 30 dicembre');
    expect(giornoLungo('2026-12-31')).toBe('giovedì 31 dicembre');
  });
  it('ore italiane indipendenti dal fuso del telefono', () => {
    expect(new Date(istante(G, '08:00')).toISOString()).toBe('2026-12-29T07:00:00.000Z');
    expect(new Date(istante(G, '25:00')).toISOString()).toBe('2026-12-30T00:00:00.000Z');
    expect(new Date(istante('2026-07-01', '08:00')).toISOString()).toBe('2026-07-01T06:00:00.000Z');
    expect(dataOraRoma(istante(G, '23:30'))).toEqual({ data: G, min: 1410 });
    expect(traQuanto(130 * 60000)).toBe('tra 2 h 10 min');
  });
  it('sostituzione del luogo, titolo compreso', () => {
    const p = calcolaProgramma(v, [mod('due', { luogo: 'b' })]);
    expect(p[1]!.titolo).toBe('Pranzo da Osteria B');
    expect(p[1]!.alternative.map((x) => x.id)).toEqual(['a', 'c']);
  });
  it('avvisa quando un locale è chiuso o sta per chiudere', () => {
    const [a, , c] = v.luoghi;
    expect(controllaOrario(a, G, '12:30', 90)).toBeNull();
    expect(controllaOrario(a, G, '13:30', 90)?.livello).toBe('attenzione');
    expect(controllaOrario(a, G, '15:00', 60)?.livello).toBe('chiuso');
    expect(controllaOrario(c, G, '12:30', 60)?.livello).toBe('chiuso');
  });
  it('ritardo: allunga quella in corso e sposta il resto', () => {
    const p = calcolaProgramma(v, []);
    expect(ritardo(p, G, 12 * 60 + 40, 30)).toEqual([{ id: 'due', campi: { durata: 120 } }, { id: 'tre', campi: { inizio: '15:30' } }]);
  });
  it('riordino: nessuna sovrapposizione, stessa durata totale', () => {
    const p = calcolaProgramma(v, []);
    const c = riordina(p, ['due', 'uno', 'tre']);
    const q = calcolaProgramma(v, c.map((x) => mod(x.id, x.campi)));
    expect(q.map((x) => x.id)).toEqual(['due', 'uno', 'tre']);
    expect(q.map((x) => [x.inizio, x.fine])).toEqual([['10:00', '11:30'], ['13:00', '14:00'], ['15:00', '16:00']]);
  });
  it('spostando un\'attività cambia la prossima', () => {
    const ora = istante(G, '11:30');
    expect(adessoEDopo(calcolaProgramma(v, []), ora).dopo?.id).toBe('due');
    expect(adessoEDopo(calcolaProgramma(v, [mod('due', { inizio: '16:30' })]), ora).dopo?.id).toBe('tre');
    expect(adessoEDopo(calcolaProgramma(v, []), istante(G, '20:00')).fase).toBe('finito');
  });
  it('calendario con orario italiano, promemoria e righe corte', () => {
    const ics = creaIcs(calcolaProgramma(v, []), 'Puglia');
    expect(ics).toContain('DTSTART;TZID=Europe/Rome:20261229T123000');
    expect(ics).toContain('TRIGGER:-PT30M');
    expect(ics.split('\r\n').every((r) => new TextEncoder().encode(r).length <= 75)).toBe(true);
  });
});
