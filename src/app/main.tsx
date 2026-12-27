import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import '../design/base.css';
import './app.css';
import './tema';
import { apertura } from '../design/apertura';
import { apri, inProva, messaggio, pagina, programma, sessione, store, viaggio, type Pagina } from './stato';
import { Brindisi, Foglio, Icona, StatoRete } from './pezzi';
import { Oggi } from './viste/Oggi';
import { Itinerario } from './viste/Itinerario';
import { Spese } from './viste/Spese';
import { Mappa } from './viste/Mappa';
import { Altro, Auto, Biglietti, Casa, ImpostazioniVista, Info, Prenotazioni, Storico } from './viste/Altro';
import { Giochi, toccoSegreto, trasferta } from './viste/Giochi';
import { Banda } from './viste/Banda';
import { Accesso, offlinePronta } from './viste/Avvio';
import { avviaPianificazione } from './pianifica';
import { FoglioVoce } from './viste/Itinerario';
import type { NomeIcona } from '../design/icone';
import type { ComponentType } from 'preact';

const VISTE: Record<string, ComponentType> = { oggi: Oggi, itinerario: Itinerario, spese: Spese, mappa: Mappa as ComponentType, altro: Altro, biglietti: Biglietti, prenotazioni: Prenotazioni, auto: Auto, casa: Casa, info: Info, storico: Storico, impostazioni: ImpostazioniVista, giochi: Giochi, guida: ComeFunziona, banda: Banda };
/** Ogni sezione ha il colore di una lampadina: si riconosce prima di leggere il titolo */
const CAMPI: Partial<Record<Pagina, string>> = { spese: 'oro', mappa: 'mare', casa: 'mare', auto: 'verde', prenotazioni: 'rosso', biglietti: 'rosso', giochi: 'rosso' };
const NAV: [Pagina, NomeIcona, string][] = [['oggi', 'oggi', 'Oggi'], ['itinerario', 'itinerario', 'Programma'], ['spese', 'spese', 'Spese'], ['mappa', 'mappa', 'Mappa'], ['altro', 'altro', 'Altro']];

import { ComeFunziona } from './viste/Guida';

function App() {
  useEffect(() => { document.documentElement.dataset.trasferta = String(trasferta.value); }, [trasferta.value]);
  if (!sessione.value) return <><Accesso /><Foglio /><Brindisi /></>;
  const V = VISTE[pagina.value] ?? Oggi, p = pagina.value in VISTE ? pagina.value : 'oggi';
  document.documentElement.dataset.campo = CAMPI[p as Pagina] ?? 'blu';
  const attiva = NAV.some(([k]) => k === p) ? p : p === 'banda' ? 'oggi' : 'altro';
  return (
    <>
      {p !== 'oggi' && p !== 'banda' && <div class="rete-angolo"><StatoRete /></div>}
      <main key={p} class={`pagina pagina-${p}`} onClick={(e) => { if ((e.target as HTMLElement).closest('.widget-luci')) toccoSegreto(); }}><V /></main>
      <nav class="barra-nav" aria-label="Sezioni" style={{ '--qui': NAV.findIndex(([k]) => k === attiva) }}><i class="nav-arco" aria-hidden="true" />{NAV.map(([k, i, t]) => <a key={k} href={`#/${k}`} aria-current={k === attiva ? 'page' : undefined}><Icona n={i} m={24} /><span>{t}</span></a>)}</nav>
      <Foglio /><Brindisi />
    </>
  );
}

/** Dal tocco su una notifica: apre la scheda dell'attività */
function apriAttivita(id: string) {
  const v = programma.value.find((x) => x.id === id);
  if (v && sessione.value) apri(v.titolo, <FoglioVoce id={id} />);
}
navigator.serviceWorker?.addEventListener('message', (e: MessageEvent) => { if (e.data?.tipo === 'apri-attivita') apriAttivita(String(e.data.attivita)); });
const daNotifica = location.hash.match(/^#attivita=(.+)$/)?.[1];
if (daNotifica) history.replaceState(null, '', `${location.pathname}${location.search}#/oggi`);

/** Biglietti e scontrini si scaricano da soli, così si aprono anche senza rete */
let scaricati = '';
function scaricaDocumenti() {
  const elenco = store.sessione() && store.stato().rete ? store.tutti('documento').map((d) => d.id).sort().join() : '';
  if (!elenco || elenco === scaricati) return;
  scaricati = elenco;
  store.scaricaDocumentiOffline().catch(() => { scaricati = ''; });
}

async function avvia() {
  const radice = document.getElementById('app')!;
  const gia = localStorage.getItem('puglia-apertura') === '1' || inProva;
  await store.pronto;
  render(<App />, radice);
  document.getElementById('attesa')?.remove();
  avviaPianificazione();
  scaricaDocumenti();
  store.ascolta(scaricaDocumenti);
  if (daNotifica) apriAttivita(decodeURIComponent(daNotifica));
  if (!gia) {
    localStorage.setItem('puglia-apertura', '1');
    const c = document.createElement('div'); c.className = 'apertura-contenitore'; document.body.append(c);
    try { await apertura(c, { titolo: viaggio.titolo, sottotitolo: '29, 30 e 31 dicembre' }); } finally { c.remove(); }
  }
}

const aggiorna = registerSW({
  onOfflineReady() { offlinePronta.value = true; },
  onRegisteredSW(_u, reg) {
    if (reg?.active) offlinePronta.value = true;
    void navigator.serviceWorker.ready.then(() => { offlinePronta.value = true; });
    if (reg) document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) void reg.update().catch(() => {}); });
  },
  onNeedRefresh() { messaggio.value = { testo: 'C\'è una versione nuova', annulla: undefined, n: Date.now() }; setTimeout(() => void aggiorna(true), 1200); },
});
void store.pronto.then(() => navigator.storage?.persist?.());
void avvia();
