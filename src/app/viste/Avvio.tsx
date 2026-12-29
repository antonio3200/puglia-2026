import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import type { PersonaId } from '../../tipi';
import { apri, chiudi, dillo, io, messaggio, momento, nomeDi, statoRete, store, vai, viaggio } from '../stato';
import { Icona, Luci, Tondo } from '../pezzi';

// ---- installazione e preparazione offline
export const offlinePronta = signal(false);
export const installabile = signal<any>(null);
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installabile.value = e; });
export const installata = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const iPhone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const pushAttive = signal(typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem('puglia-push') === '1');

export async function attivaPush() {
  if (iPhone && !installata()) { apri('Prima installa l\'app', <GuidaInstalla />); return; }
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) { dillo('Notifiche non disponibili su questo browser'); return; }
  try {
    const r = await store.attivaPush(reg);
    pushAttive.value = r === 'attive';
    if (r === 'attive') localStorage.setItem('puglia-push', '1');
    dillo(r === 'attive' ? 'Notifiche attive' : r === 'negate' ? 'Permesso negato: riattivalo dalle impostazioni del telefono' : 'Notifiche non disponibili su questo telefono');
  } catch { dillo('Serve la rete per attivare le notifiche'); }
}

export function GuidaInstalla() {
  const passi: [string, string][] = iPhone
    ? [['condividi', 'Apri questa pagina in Safari e tocca Condividi. Se non lo vedi, è nel menu con i tre puntini.'], ['piu', 'Scorri e tocca "Aggiungi alla schermata Home".'], ['spunta', 'Tocca Aggiungi, poi apri l\'app dalla nuova icona.']]
    : [['sito', 'Apri questa pagina in Chrome e tocca il menu, in alto a destra.'], ['scarica', 'Tocca "Installa app" o "Aggiungi a schermata Home".'], ['spunta', 'Conferma, poi apri l\'app dalla nuova icona.']];
  return (
    <>
      <ol class="passi">{passi.map(([i, t]) => <li key={t}><span class="passi-icona"><Icona n={i as any} m={28} /></span><p>{t}</p></li>)}</ol>
      {iPhone && <p>Su iPhone le notifiche arrivano solo dall'app installata. Aprila dall'icona e tocca il tuo nome.</p>}
      {installabile.value && <div class="foglio-azioni"><button class="btn btn-primario" onClick={async () => { await installabile.value.prompt(); installabile.value = null; chiudi(); }}>Installa adesso</button></div>}
    </>
  );
}

export function Preparazione() {
  const st = statoRete.value, doc = store.documentiOffline();
  if (momento.value.fase === 'finito') return null;
  const pronta = offlinePronta.value && doc.salvati >= doc.totale && st.inCoda === 0 && (store.modalita === 'locale' || !!st.ultimoAggiornamento);
  const voci: [boolean, string, string, (() => void) | null][] = [
    [installata(), 'App sulla schermata Home', 'Come si fa', () => apri('Metti l\'app sul telefono', <GuidaInstalla />)],
    [pronta, pronta ? 'Pronta per l\'uso offline' : doc.salvati < doc.totale ? `Scarico i documenti, ${doc.salvati} di ${doc.totale}` : 'Preparo l\'uso offline, resta con la rete', '', null],
    [pushAttive.value, 'Notifiche 30 minuti prima', 'Attiva', () => void attivaPush()],
  ];
  if (voci.every(([f]) => f)) return <p class="pronta"><Icona n="spunta" />Pronta per l'uso offline</p>;
  return (
    <section class="sezione preparazione"><h2>Prepara il telefono</h2>
      <ul class="lista">{voci.map(([f, t, b, az]) => <li class="riga" key={b || 'offline'} data-fatto={f}><Icona n={f ? 'spunta' : 'orologio'} /><span class="riga-testo"><strong>{t}</strong></span>{!f && az && <button class="btn" onClick={az}>{b}</button>}</li>)}</ul>
    </section>
  );
}

// ---- accesso
/** Nome toccato per sbaglio: si lascia questo nome e si torna alla scelta */
export async function cambiaNome() {
  if (!navigator.onLine) { dillo('Per cambiare nome serve la rete'); return; }
  try { await store.esci(); } catch { dillo('Ci sono modifiche non ancora inviate: riprova tra poco'); return; }
  pushAttive.value = false; localStorage.removeItem('puglia-push');
  chiudi(); vai('oggi');
}
export function Accesso() {
  const [errore, setErrore] = useState('');
  const [attesa, setAttesa] = useState<PersonaId>();
  const entra = async (persona: PersonaId) => {
    if (attesa) return;
    setAttesa(persona); setErrore('');
    try { vai('oggi'); await store.entra({ persona }); dillo(`Nome scelto: ${nomeDi(persona)}`, () => void cambiaNome(), 'Non sono io'); }
    catch (e) { setErrore(!navigator.onLine ? 'Per il primo accesso serve la rete.' : e instanceof Error ? e.message : 'Qualcosa non va, riprova.'); }
    setAttesa(undefined);
  };
  return (
    <main class="accesso">
      <Luci archi={5} accese={attesa ? 5 : 3} />
      <h1>{viaggio.titolo}</h1>
      <p>Chi sei?</p>
      <ul class="chi-sei">{viaggio.persone.filter((p) => !p.daCasa).map((p) => <li key={p.id}><button disabled={!!attesa} aria-busy={attesa === p.id} onClick={() => void entra(p.id)}><Tondo p={p.id} />{p.nome}</button></li>)}</ul>
      <p class="da-casa">Segui da casa? {viaggio.persone.filter((p) => p.daCasa).map((p) => <button class="btn btn-quieto" key={p.id} disabled={!!attesa} onClick={() => void entra(p.id)}>{p.nome}</button>)}</p>
      {errore && <p class="avviso" data-tono="attenzione" role="alert"><Icona n="avviso" /><span>{errore}</span></p>}
    </main>
  );
}
