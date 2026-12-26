import type { Prenotazione } from '../tipi';
import { persone, programma, rec } from './stato';

/** Le prenotazioni suggerite dall'itinerario più quelle aggiunte a mano */
export function elencoPrenotazioni(): { id: string; d: Prenotazione; priorita: number; voce?: ReturnType<typeof programma.peek>[number]; nota?: string }[] {
  const salvate = new Map(rec('prenotazione').map((r) => [r.id, r]));
  const base = programma.value.filter((v) => v.base?.prenotare && !v.saltata).map((v) => {
    const s = salvate.get(`p-${v.id}`)?.dati;
    // se il locale è cambiato dopo la prenotazione, si riparte da "da fare"
    const valida = s && (!s.luogo || s.luogo === v.luogo?.id) ? s : undefined;
    return { id: `p-${v.id}`, priorita: v.base!.prenotare!.priorita, voce: v, nota: v.base!.prenotare!.nota, d: { stato: 'da fare' as const, entro: v.base!.prenotare!.entro, ...valida, attivita: v.id, luogo: v.luogo?.id, titolo: v.luogo?.nome ?? v.titolo, persone: persone.value.length } };
  });
  const altre = [...salvate.values()].filter((r) => !r.id.startsWith('p-')).map((r) => ({ id: r.id, priorita: 2, d: r.dati, voce: undefined, nota: r.dati.nota }));
  const peso = { 'da fare': 0, pieno: 1, prenotato: 2 };
  return [...base, ...altre].sort((a, b) => peso[a.d.stato] - peso[b.d.stato] || a.priorita - b.priorita);
}
