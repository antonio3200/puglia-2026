import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { StatoBanda } from '../../core/store';
import { cassarmonica, PALCO } from '../../design/cassarmonica';
import { coriandoli, vibra } from '../../design/effetti';
import { accendiAudio, ascolta, decodifica, marciaWav, preparaSuono, registra, suona, type Strumento, type Suoni } from '../banda-suono';
import { Icona } from '../pezzi';
import { daCasa, dillo, io, nomeDi, orologio, persone, store, vai } from '../stato';

const NOMI: Record<Strumento, string> = { grancassa: 'Grancassa', rullante: 'Rullante', piatti: 'Piatti', clarinetto: 'Clarinetto', flicorno: 'Flicorno', bombardino: 'Bombardino' };
const nomeS = (s: string) => NOMI[s as Strumento] ?? s;
export const NOME_BANDA = 'Quattro in Yeti';

const leggi = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T; } catch { return null; } };
const scrivi = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* spazio finito: si riscarica */ } };

export const banda = signal<StatoBanda | null>(leggi<{ di: string; s: StatoBanda }>('puglia-banda')?.s ?? null);
/** Differenza tra l'orologio del server e quello del telefono: serve ad attaccare tutti insieme */
let scarto = 0, migliore = Infinity;

function arrivato(s: StatoBanda, partenza: number) {
  const viaggio = performance.now() - partenza;
  if (viaggio < migliore) { migliore = viaggio; scarto = Date.parse(s.adesso) + viaggio / 2 - Date.now(); }
  banda.value = s;
  scrivi('puglia-banda', { di: io.value, s });
  return s;
}
const conOra = async (f: () => Promise<StatoBanda>) => { const t = performance.now(); return arrivato(await f(), t); };

export async function caricaBanda(): Promise<void> {
  if (store.modalita !== 'condivisa' || !store.sessione()) return;
  if (leggi<{ di: string }>('puglia-banda')?.di !== io.value) banda.value = null; // il telefono ha cambiato proprietario
  try {
    await conOra(() => store.banda());
    const mio = leggi<{ di: string; t: string }>('puglia-suono-mio');
    if (mio?.di === io.value) { await conOra(() => store.consegnaParte(mio.t)); localStorage.removeItem('puglia-suono-mio'); }
  } catch { /* senza rete resta quello che c'era */ }
}

/** Scarica i suoni nuovi e li tiene sul telefono: la marcia si riascolta anche senza rete */
async function suoniDella(s: StatoBanda): Promise<Suoni> {
  const r: Suoni = {};
  await Promise.all(Object.entries(s.suoni).map(async ([k, v]) => {
    let c = leggi<{ v: number; t: string }>(`puglia-suono-${k}`);
    if (c?.v !== v) { const t = await store.suonoBanda(k).catch(() => null); if (t) scrivi(`puglia-suono-${k}`, c = { v, t }); }
    if (c) r[k as Strumento] = decodifica(c.t);
  }));
  return r;
}

const consegnate = (s: StatoBanda | null) => Object.keys(s?.suoni ?? {}).length;
const posti = (s: StatoBanda | null) => s?.posti ?? persone.value.length;
const inLettere = (n: number) => ['', 'un', 'due', 'tre', 'quattro', 'cinque', 'sei'][n] ?? String(n);

/** Cosa suona un telefono al concerto: il suo strumento e, per il primo sul palco, anche quelli rimasti senza nessuno */
export function partiDi(mio: Strumento, suoni: readonly string[]): Strumento[] {
  const primo = PALCO.find((s) => suoni.includes(s));
  return primo === mio ? [mio, ...PALCO.filter((s) => !suoni.includes(s))] : [mio];
}

function salta(radice: HTMLElement | null, s: Strumento) {
  const m = radice?.querySelector<SVGGElement>(`.mus[data-s="${s}"]`);
  if (!m || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  m.animate([{ transform: 'none' }, { transform: 'translateY(-7px) rotate(-2.5deg)' }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.3,1.3,.5,1)' });
}

// ------------------------------------------------------------ in Oggi

/** La riga in Oggi: dice solo a che punto è la banda e se tocca a te */
export function InvitoBanda() {
  useEffect(() => { void caricaBanda(); }, []);
  const b = banda.value;
  if (store.modalita !== 'condivisa') return null;
  const n = consegnate(b), mia = b?.mia;
  const testo = b?.chi ? 'La marcia e lo stemma sono qui' : daCasa.value ? (n ? `Per ora suonano in ${n}` : 'Da casa la ascolti alla fine') : b?.pronta ? 'È il momento: telefoni sul tavolo' : !mia ? 'C\'è una parte segreta per te' : !mia.consegnata ? 'La tua parte ti aspetta' : n >= posti(b) ? 'Ci siete tutti' : `Consegnata. Suonate in ${n}`;
  return (
    <button class="invito-banda" data-tema="notte" onClick={() => vai('banda')}>
      <span class="invito-palco" aria-hidden="true" dangerouslySetInnerHTML={{ __html: cassarmonica(PALCO.filter((s) => b?.suoni[s]), posti(b)) }} />
      <span class="invito-testo"><strong>La banda {NOME_BANDA}</strong><span>{testo}</span></span>
      <Icona n="avanti" />
    </button>
  );
}

// ------------------------------------------------------------ il tagliando

function Tagliando({ strappa, occupato }: { strappa: () => void; occupato: boolean }) {
  const r = useRef<HTMLDivElement>(null), da = useRef<number | null>(null), trascinato = useRef(false);
  const muovi = (d: number) => { if (r.current) { r.current.style.transform = d ? `translate(${d}px, ${d * 0.12}px) rotate(${d * 0.045}deg)` : ''; } };
  const via = () => { vibra([14, 30, 24]); r.current?.animate([{}, { transform: 'translate(120%, 40px) rotate(16deg)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }); setTimeout(strappa, 330); };
  return (
    <div class="tagliando" aria-busy={occupato}>
      <div class="tagliando-matrice"><b>Gran Concerto Bandistico</b><span>{NOME_BANDA}</span><small>Vale una parte sola, estratta a sorte. Non si cambia e non si racconta.</small></div>
      <div class="tagliando-figlia" ref={r}
        onPointerDown={(e) => { da.current = e.clientX; }}
        onPointerMove={(e) => { if (da.current === null) return; const d = e.clientX - da.current; if (d > 6 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId); muovi(Math.max(0, d)); }}
        onPointerUp={(e) => { const d = da.current === null ? 0 : e.clientX - da.current; da.current = null; trascinato.current = d > 6; if (d > 70 && !occupato) via(); else muovi(0); }}
        onPointerCancel={() => { da.current = null; muovi(0); }}>
        <button disabled={occupato} onClick={() => { if (!trascinato.current) via(); trascinato.current = false; }}>Strappa<Icona n="avanti" /></button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ registrare e consegnare

function Registratore({ strumento, rifai, fatto }: { strumento: Strumento; rifai: boolean; fatto: () => void }) {
  const [stato, setStato] = useState<'fermo' | 'registra' | 'prepara' | 'pronto'>('fermo');
  const [suono, setSuono] = useState<string>();
  const barra = useRef<HTMLElement>(null), ferma = useRef<(() => void) | undefined>(undefined), zitto = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => { ferma.current?.(); zitto.current?.(); }, []);
  const tieni = async (b: Blob) => {
    setStato('prepara');
    try { setSuono(await preparaSuono(b)); setStato('pronto'); vibra(); } catch (x) { setStato('fermo'); dillo(x instanceof Error && x.message.startsWith('Non si sente') ? x.message : 'Questo suono non si apre: prova a registrarlo da qui'); }
  };
  const vai = async () => {
    try {
      const g = await registra((v) => { if (barra.current) barra.current.style.transform = `scaleX(${Math.min(1, v * 1.6)})`; });
      ferma.current = g.ferma; setStato('registra'); vibra();
      await tieni(await g.fatto);
    } catch { setStato('fermo'); dillo('Serve il permesso per il microfono, oppure scegli un file già registrato'); }
  };
  const conBanda = async () => { accendiAudio(); zitto.current?.(); const s = banda.value ? await suoniDella(banda.value) : {}; zitto.current = suona({ ...s, [strumento]: decodifica(suono!) }); };
  const consegna = async () => {
    zitto.current?.();
    scrivi('puglia-suono-mio', { di: io.value, t: suono });
    await caricaBanda();
    if (leggi('puglia-suono-mio')) dillo('Senza rete: parte da solo appena torna'); else { coriandoli(); vibra([20, 40, 20]); dillo('Consegnata. Acqua in bocca'); }
    fatto();
  };
  if (stato === 'pronto') return (
    <div class="registratore">
      <div class="fila azioni"><button class="btn" onClick={() => ascolta(decodifica(suono!))}>Riascolta</button><button class="btn" onClick={() => void conBanda()}>Senti con la banda</button></div>
      <button class="btn btn-primario btn-largo" onClick={() => void consegna()}><Icona n="spunta" />Consegna</button>
      <button class="link" onClick={() => { zitto.current?.(); setStato('fermo'); }}>Rifallo</button>
    </div>
  );
  return (
    <div class="registratore">
      <button class="tasto-rec" data-attivo={stato === 'registra'} disabled={stato === 'prepara'} onClick={() => (stato === 'registra' ? ferma.current?.() : void vai())}>
        <i aria-hidden="true" /><span>{stato === 'registra' ? 'Ferma' : stato === 'prepara' ? 'Un attimo' : rifai ? 'Registra di nuovo' : 'Registra'}</span></button>
      <span class="livello" aria-hidden="true"><i ref={barra} /></span>
      <label class="link">Ho già un audio o un video<input class="solo-lettore" type="file" accept="audio/*,video/*" onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) { accendiAudio(); void tieni(f); } }} /></label>
    </div>
  );
}

function MiaParte({ m }: { m: NonNullable<StatoBanda['mia']> }) {
  const [vista, setVista] = useState(() => !leggi('puglia-parte-vista')), [rifai, setRifai] = useState(false);
  useEffect(() => { scrivi('puglia-parte-vista', 1); }, []);
  return (
    <section class="sezione parte">
      <div class="sezione-testa"><h2>La tua parte</h2><button class="btn btn-quieto" aria-expanded={vista} onClick={() => setVista(!vista)}>{vista ? 'Copri' : 'Mostra'}</button></div>
      {!vista ? <p class="parte-coperta">Coperta, così nessuno sbircia.</p> : (
        <div class="spartito">
          <p class="spartito-strumento">{nomeS(m.strumento)}</p>
          <h3>{m.titolo}</h3>
          <p>{m.testo}</p>
          <p class="spartito-registra"><b>Porta a casa:</b> {m.registra}</p>
          {m.consegnata && !rifai ? <p class="spartito-fatta"><Icona n="spunta" /><span>Consegnata. <button class="link" onClick={() => setRifai(true)}>Ne ho una migliore</button></span></p>
            : <Registratore strumento={m.strumento as Strumento} rifai={m.consegnata} fatto={() => setRifai(false)} />}
          <p class="piccolo">Due secondi e mezzo bastano. Mai mentre si guida, e se si sente la voce di qualcuno fuori dal gruppo chiedi prima.</p>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------ il concerto

function Concerto({ b, parti }: { b: StatoBanda; parti: (solo?: Strumento[], tra?: number) => Promise<void> }) {
  const [pronto, setPronto] = useState(false);
  const visto = useRef(b.attacco), direttore = useRef(false);
  useEffect(() => {
    if (!pronto) return;
    let vivo = true, giri = 0;
    const giro = async () => {
      if (!vivo) return;
      const s = await conOra(() => (giri++ % 20 === 19 ? store.telefonoPronto() : store.banda())).catch(() => null);
      if (!vivo) return;
      if (s?.attacco && s.attacco !== visto.current) {
        visto.current = s.attacco;
        setPronto(false);
        const tra = (Date.parse(s.attacco) - (Date.now() + scarto)) / 1000;
        if (tra > 0.1) await parti(direttore.current || !s.mia ? undefined : partiDi(s.mia.strumento as Strumento, Object.keys(s.suoni)), tra);
        direttore.current = false;
        return;
      }
      setTimeout(giro, 1500);
    };
    void giro();
    return () => { vivo = false; };
  }, [pronto]);
  const metti = async (via = false) => {
    accendiAudio(); vibra(); direttore.current = via;
    try { await suoniDella(b); await conOra(() => store.telefonoPronto(via)); if (via) visto.current = b.attacco; setPronto(true); } catch (x) { dillo(x instanceof Error ? x.message : 'Serve la rete per attaccare insieme'); }
  };
  return (
    <section class="sezione concerto">
      <h2>{b.chi ? 'Ancora una volta' : 'Tocca alla banda'}</h2>
      <p>Telefoni al centro del tavolo, volume al massimo. Ognuno suona solo il suo strumento e l'attacco è lo stesso per tutti.</p>
      {pronto ? <><p class="pronti" aria-live="polite"><b>{b.telefoni}</b> {b.telefoni === 1 ? 'telefono pronto' : 'telefoni pronti'} su {posti(b)}</p><button class="btn btn-largo" onClick={() => void metti(true)}>Attacca con chi c'è</button></>
        : <button class="btn btn-primario btn-largo" onClick={() => void metti()}>Il mio telefono è sul tavolo</button>}
      <p class="piccolo">Con {inLettere(posti(b))} telefoni pronti si parte da soli. Se date il via prima, chi tocca il tasto suona anche le parti mancanti.</p>
    </section>
  );
}

/** Lo stemma come immagine: gli stessi disegni, con i colori della notte scritti dentro */
async function stemma(b: StatoBanda): Promise<Blob> {
  const el = document.createElement('div'); el.dataset.tema = 'notte'; document.body.append(el);
  const cs = getComputedStyle(el), svg = cassarmonica(PALCO.filter((s) => b.suoni[s]), posti(b)).replace(/var\((--[\w-]+)\)/g, (_, v: string) => cs.getPropertyValue(v).trim()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="810" ');
  el.remove();
  const im = new Image(); im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; await im.decode();
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1440;
  const x = c.getContext('2d')!;
  await document.fonts.load('800 80px Sansita');
  x.fillStyle = '#0A1B3D'; x.fillRect(0, 0, 1080, 1440);
  x.textAlign = 'center'; x.fillStyle = '#FFCB52'; x.font = '700 44px Sansita'; x.fillText('Gran Concerto Bandistico', 540, 108);
  x.fillStyle = '#F3F6FA'; x.font = '800 112px Sansita'; x.fillText(NOME_BANDA, 540, 214);
  x.drawImage(im, 40, 250);
  x.font = '700 38px Sansita';
  const righe = PALCO.filter((s) => b.chi?.[s]);
  righe.forEach((s, i) => { const col = i % 2, y = 1140 + Math.floor(i / 2) * 70; x.textAlign = col ? 'left' : 'right'; x.fillStyle = '#F3F6FA'; x.fillText(`${nomeDi(b.chi![s]!.persona)}, ${nomeS(s).toLowerCase()}`, col ? 570 : 510, y); });
  x.textAlign = 'center'; x.fillStyle = '#B4C5DF'; x.font = '600 34px Sansita'; x.fillText('Puglia, 29-31 dicembre 2026', 540, 1390);
  return new Promise((ok) => c.toBlob((f) => ok(f!), 'image/png'));
}
async function salvaFile(b: Blob, nome: string) {
  const f = new File([b], nome, { type: b.type });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (x) { if ((x as Error).name === 'AbortError') return; } }
  const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000);
}

function Ricordo({ b }: { b: StatoBanda }) {
  const [occ, setOcc] = useState(false);
  const fai = async (f: () => Promise<Blob>, nome: string) => { setOcc(true); try { await salvaFile(await f(), nome); } catch { dillo('Non riuscito, riprova'); } setOcc(false); };
  return (
    <section class="sezione">
      <h2>Chi era chi</h2>
      <ul class="lista">{PALCO.filter((s) => b.chi?.[s]).map((s) => (
        <li class="riga" key={s}><span class="riga-testo"><strong>{nomeDi(b.chi![s]!.persona)}, {nomeS(s).toLowerCase()}</strong><small>{b.chi![s]!.titolo}</small></span>
          <button class="btn" onClick={async () => { accendiAudio(); const x = (await suoniDella(b))[s]; if (x) ascolta(x); }}>Senti</button></li>))}</ul>
      <div class="fila azioni"><button class="btn btn-primario" disabled={occ} onClick={() => void fai(() => stemma(b), 'banda-yeti-e-yaris.png')}><Icona n="scarica" />Lo stemma</button><button class="btn btn-primario" disabled={occ} onClick={() => void fai(async () => marciaWav(await suoniDella(b)), 'marcia-yeti-e-yaris.wav')}><Icona n="scarica" />La marcia</button></div>
    </section>
  );
}

// ------------------------------------------------------------ la pagina

export function Banda() {
  const b = banda.value, palco = useRef<HTMLDivElement>(null), zitto = useRef<(() => void) | undefined>(undefined);
  const [suonando, setSuonando] = useState(false), [occupato, setOccupato] = useState(false), [provato, setProvato] = useState(false), [conto, setConto] = useState(0);
  useEffect(() => {
    void caricaBanda().then(() => setProvato(true));
    const t = setInterval(() => { if (!document.hidden) void caricaBanda(); }, 12_000);
    return () => { clearInterval(t); zitto.current?.(); };
  }, []);
  const n = consegnate(b), presenti = PALCO.filter((s) => b?.suoni[s]);
  const parti = async (solo?: Strumento[], tra = 0.2) => {
    if (!b) return;
    zitto.current?.(); accendiAudio();
    const da = performance.now(), s = await suoniDella(banda.value ?? b), resta = Math.max(0.1, tra - (performance.now() - da) / 1000);
    setSuonando(true);
    if (tra > 1) { const fine = performance.now() + resta * 1000; const g = () => { const m = Math.ceil((fine - performance.now()) / 1000); setConto(Math.max(0, m)); if (m > 0) setTimeout(g, 120); }; g(); }
    zitto.current = suona(s, { tra: resta, solo, supplenti: !!b.pronta && (!solo || solo.length > 1), suNota: (x) => salta(palco.current, x), fine: () => { setSuonando(false); if (tra > 1) { coriandoli(palco.current); void caricaBanda(); } } });
  };
  const strappa = async () => {
    setOccupato(true);
    localStorage.removeItem('puglia-parte-vista');
    try { await conOra(() => store.riscattaParte()); } catch (x) { dillo(x instanceof Error && x.message ? x.message : 'Per l\'estrazione serve la rete'); }
    setOccupato(false);
  };
  void orologio;
  return (
    <>
      <div class="palco" data-tema="notte" ref={palco}>
        <div class="palco-testa"><a class="btn-icona" href="#/oggi" aria-label="Torna a Oggi"><Icona n="indietro" /></a><h1><small>Gran Concerto Bandistico</small>{NOME_BANDA}</h1></div>
        <div class="palco-scena" dangerouslySetInnerHTML={{ __html: cassarmonica(presenti, posti(b)) }} />
        {conto > 0 ? <p class="palco-conto" role="timer">{conto}</p> : (
          <p class="palco-stato">{n === 0 ? 'Il palco è pronto, mancano i musicisti' : n < posti(b) ? `${n} ${n === 1 ? 'strumento' : 'strumenti'} su ${posti(b)}. Chi li suona non si sa` : 'Al completo. I leggii vuoti sono di chi è rimasto a casa'}</p>)}
        {n > 0 && <button class="btn btn-primario" onClick={() => { if (suonando) zitto.current?.(); else void parti(); }}>{suonando ? 'Basta' : b?.chi ? 'Suona la marcia' : 'Senti come suona adesso'}</button>}
      </div>
      {!b ? <section class="sezione"><p>{provato ? 'Per cominciare serve la rete una volta.' : 'Un attimo, si accendono le luci.'}</p></section> : (
        <>
          {b.pronta && !daCasa.value && <Concerto b={b} parti={parti} />}
          {b.chi && <Ricordo b={b} />}
          {daCasa.value ? !b.chi && <section class="sezione"><h2>Da casa</h2><p>Le parti segrete sono di chi è in viaggio. Quando avranno suonato, la marcia e lo stemma compaiono anche qui.</p></section> : b.mia ? <MiaParte m={b.mia} key={b.mia.strumento} /> : !b.chi && <section class="sezione"><h2>La tua parte</h2><Tagliando strappa={() => void strappa()} occupato={occupato} /></section>}
          {!b.chi && !daCasa.value && <section class="sezione"><h2>Come funziona</h2><ol class="passi-banda">
            <li>Strappi il tagliando: ti tocca uno strumento a caso, con una piccola cosa da fare da solo, con calma, lontano dagli altri per qualche minuto.</li>
            <li>Torni con un suono di due secondi e lo consegni. Il tuo musicista sale sul palco e la marcia si arricchisce.</li>
            <li>Quando avete consegnato tutti e {inLettere(posti(b))} si suona tutti insieme, telefoni sul tavolo. Solo allora si scopre chi ha fatto cosa.</li></ol>
            <p class="piccolo">Gli strumenti di chi è rimasto a casa li suona un supplente. Se manca qualcun altro, si può partire comunque dal primo pomeriggio del 31.</p></section>}
        </>
      )}
    </>
  );
}
