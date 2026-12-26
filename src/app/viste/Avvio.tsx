import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import type { PersonaId } from '../../tipi';
import { apri, chiudi, dillo, io, messaggio, momento, nomeDi, statoRete, store, vai, viaggio } from '../stato';
import { Campo, Icona, Luci } from '../pezzi';
import { estraiInvito, invito, salvaInvito } from '../invito';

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
    ? [['condividi', 'Apri questa pagina in Safari e tocca Condividi, in basso.'], ['piu', 'Scorri e tocca "Aggiungi alla schermata Home".'], ['spunta', 'Tocca Aggiungi, poi apri l\'app dalla nuova icona.']]
    : [['sito', 'Apri questa pagina in Chrome e tocca il menu, in alto a destra.'], ['scarica', 'Tocca "Installa app" o "Aggiungi a schermata Home".'], ['spunta', 'Conferma, poi apri l\'app dalla nuova icona.']];
  return (
    <>
      <ol class="passi">{passi.map(([i, t]) => <li key={t}><span class="passi-icona"><Icona n={i as any} m={28} /></span><p>{t}</p></li>)}</ol>
      {iPhone && <p>Su iPhone le notifiche arrivano solo dall'app installata. Scegli il tuo nome dopo averla aperta dall'icona, non qui in Safari.</p>}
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
export function Accesso() {
  const [codice, setCodice] = useState(invito());
  const [libere, setLibere] = useState<{ id: PersonaId; occupata: boolean }[]>();
  const [chi, setChi] = useState<{ id: PersonaId; occupata: boolean }>();
  const [mio, setMio] = useState('');
  const [errore, setErrore] = useState('');
  const [attesa, setAttesa] = useState(false);
  const prova = async (f: () => Promise<void>) => {
    if (attesa) return;
    setAttesa(true); setErrore('');
    try { await f(); } catch (e) { setErrore(!navigator.onLine ? 'Per il primo accesso serve la rete.' : e instanceof Error ? e.message : 'Qualcosa non va, riprova.'); }
    setAttesa(false);
  };
  const cerca = () => prova(async () => { const i = estraiInvito(codice); const l = await store.personeLibere(i); salvaInvito(i); setCodice(i); setLibere(l); });
  useEffect(() => { if (codice) void cerca(); }, []);
  const entra = (p: PersonaId, personale?: string) => prova(async () => {
    const r = await store.entra({ codice: codice.trim(), persona: p, codicePersonale: personale });
    messaggio.value = null;
    vai('oggi');
    if (!personale && r.codicePersonale && store.modalita === 'condivisa') setTimeout(() => apri('Il tuo codice personale', <CodicePersonale c={r.codicePersonale} />), 150); // dopo il cambio di pagina, che chiude i fogli
  });
  return (
    <main class="accesso">
      <Luci archi={5} accese={libere ? (chi ? 5 : 3) : 1} />
      <h1>{viaggio.titolo}</h1>
      {!libere ? (
        <form class="modulo" onSubmit={(e) => { e.preventDefault(); void cerca(); }}>
          <p>Tre giorni, sei campanili, una focaccia. {codice && attesa ? 'Apro la porta.' : 'Per entrare apri il link che gira nel gruppo, oppure incollalo qui.'}</p>
          <Campo e="Link ricevuto"><input required autocomplete="off" autocapitalize="off" spellcheck={false} value={codice} onInput={(e) => setCodice(e.currentTarget.value)} /></Campo>
          <button class="btn btn-primario btn-largo" disabled={attesa}>{attesa ? 'Un attimo' : 'Entra'}</button>
        </form>
      ) : !chi ? (
        <>{iPhone && !installata() && <div class="avviso" data-tono="attenzione"><Icona n="scarica" /><span>Su iPhone conviene metterla prima sulla schermata Home e scegliere il nome da lì. <button type="button" class="btn" onClick={() => apri('Prima installa l\'app', <GuidaInstalla />)}>Come si fa</button></span></div>}<p>Chi sei?</p><ul class="chi-sei">{viaggio.persone.map((p) => { const l = libere.find((x) => x.id === p.id); return <li key={p.id}><button class="btn btn-largo" disabled={attesa} onClick={() => (l?.occupata ? setChi(l) : entra(p.id))}><Icona n={l?.occupata ? 'lucchetto' : 'persona'} />{p.nome}{l?.occupata && <small>già entrato, serve il codice personale</small>}</button></li>; })}</ul></>
      ) : (
        <form class="modulo" onSubmit={(e) => { e.preventDefault(); void entra(chi.id, mio.trim()); }}>
          <p>{nomeDi(chi.id)} è già su un altro telefono. Per usare lo stesso nome anche qui scrivi il codice personale: sta in Altro, Impostazioni.</p>
          <Campo e="Codice personale"><input required autocomplete="off" spellcheck={false} value={mio} onInput={(e) => setMio(e.currentTarget.value)} /></Campo>
          <button class="btn btn-primario btn-largo" disabled={attesa}>Entra come {nomeDi(chi.id)}</button>
          <button type="button" class="btn btn-quieto" onClick={() => setChi(undefined)}>Non sono {nomeDi(chi.id)}</button>
        </form>
      )}
      {errore && <p class="avviso" data-tono="attenzione" role="alert"><Icona n="avviso" /><span>{errore}</span></p>}
    </main>
  );
}
export function CodicePersonale({ c }: { c: string }) {
  return (
    <>
      <p>Serve solo per entrare con il nome {nomeDi(io.value)} da un altro telefono, o dall'app appena installata su iPhone. Protegge i tuoi biglietti privati: non mandarlo nel gruppo.</p>
      <p class="codice">{c}</p>
      <div class="foglio-azioni"><button class="btn btn-primario" onClick={() => { void navigator.clipboard?.writeText(c); dillo('Copiato'); }}><Icona n="copia" />Copia</button></div>
    </>
  );
}
