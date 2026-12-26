import { effect } from '@preact/signals';
import { programma, sessione, statoRete, store, orologio } from './stato';
import { fineMs, inizioMs } from './programma';
import { mostraOra } from './tempo';

/** Quando il programma cambia, aggiorna sul server promemoria e dati del widget. */
let timer = 0;
export function avviaPianificazione(): void {
  if (store.modalita !== 'condivisa') return;
  effect(() => {
    const voci = programma.value.filter((v) => !v.saltata), st = statoRete.value;
    if (!sessione.value) { localStorage.removeItem('puglia-pianificato'); return; } // chi rientra ripubblica tutto
    if (!st.rete || st.inCoda > 0 || !st.ultimoAggiornamento) return;
    const impronta = JSON.stringify(voci.map((v) => [v.id, v.giorno, v.inizio, v.durata, v.titolo, v.luogo?.id]));
    if (localStorage.getItem('puglia-pianificato') === impronta) return;
    clearTimeout(timer);
    timer = window.setTimeout(async () => {
      const ora = orologio.peek(), iso = (n: number) => new Date(n).toISOString();
      try {
        await store.pianificaNotifiche(voci.filter((v) => inizioMs(v) - 30 * 60000 > ora).map((v) => ({
          attivita: v.id, quando: iso(inizioMs(v) - 30 * 60000), titolo: `Tra 30 minuti: ${v.titolo}`,
          testo: `Alle ${mostraOra(v.inizio)}${v.luogo && v.luogo.tipo !== 'casa' ? `, ${v.luogo.nome}` : ''}`,
        })));
        await store.pubblicaWidget(voci.map((v) => ({ titolo: v.titolo, inizio: iso(inizioMs(v)), fine: iso(fineMs(v)), luogo: v.luogo && v.luogo.tipo !== 'casa' ? v.luogo.nome : v.luogo ? 'Casa' : '' })));
        localStorage.setItem('puglia-pianificato', impronta);
      } catch { /* si riprova al prossimo aggiornamento */ }
    }, 1000);
  });
}
