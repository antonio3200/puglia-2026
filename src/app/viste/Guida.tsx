import { useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { apri, dillo, giornoAttivo, giorni, momento, programma, store, vai, viaggio } from '../stato';
import type { Voce } from '../programma';
import { durataTesto, giornoLungo, mostraOra } from '../tempo';
import { Esterno, Icona, Illustra, Luci, Testata } from '../pezzi';
import { FOTO } from '../../dati/foto';
import { GUIDE, type Guida, type Vedi } from '../../dati/guide';
import { coriandoli, vibra } from '../../design/effetti';
import { GuidaInstalla } from './Avvio';
import { AnteprimaWidget, PreparaWidget } from './PreparaWidget';

/** Il racconto vale solo se la tappa porta ancora nel posto per cui è stato scritto */
export const guidaDi = (v: Voce): Guida | undefined => { const g = GUIDE[v.id]; return g && g.luogo === v.luogo?.id && v.titolo === (v.base?.titolo ?? v.titolo) ? g : undefined; };

const CHIAVE = 'puglia-visti';
const letti = () => { try { return new Set<string>(JSON.parse(localStorage.getItem(CHIAVE) ?? '[]')); } catch { return new Set<string>(); } };
export const visti = signal(letti());
const segna = (k: string, si: boolean) => { const s = new Set(visti.value); if (si) s.add(k); else s.delete(k); visti.value = s; try { localStorage.setItem(CHIAVE, JSON.stringify([...s])); } catch { /* memoria piena: resta fino alla chiusura */ } };
export const vistiDi = (id: string, g: Guida) => g.vedi.filter((x) => visti.value.has(`${id}:${x.id}`)).length;

const portami = (x: Vedi) => `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${encodeURIComponent(x.cerca)}`;

/** La foto vera del posto, con chi l'ha scattata: serve a riconoscerlo da lontano */
function Foto({ k, nome }: { k: string; nome: string }) {
  const f = FOTO[k], [rotta, setRotta] = useState(false);
  if (!f || rotta) return null;
  return (
    <figure class="sosta-foto" data-alta={!!f.alta}>
      <img src={`${import.meta.env.BASE_URL}foto/${k.replace(':', '-')}.webp`} alt={f.cosa ?? nome} width={f.alta ? 640 : 720} height={f.alta ? 800 : 480} loading="lazy" decoding="async" style={{ backgroundColor: f.fondo }} onError={() => setRotta(true)} />
      <figcaption>{f.cosa ? `${f.cosa}. ` : ''}Foto di <Esterno h={f.pagina}>{f.autore}</Esterno>, {f.lurl ? <Esterno h={f.lurl}>{f.licenza}</Esterno> : f.licenza}, ritagliata</figcaption>
    </figure>
  );
}

/** Cosa vedere, in ordine di cammino. Ogni "Visto" accende un arco della luminaria */
export function Percorso({ v, g }: { v: Voce; g: Guida }) {
  const n = vistiDi(v.id, g);
  return (
    <section class="percorso">
      <p class="percorso-intro">{g.intro}</p>
      {g.auto && <p class="percorso-auto"><Icona n="parcheggio" /><span>{g.auto}</span></p>}
      {g.vedi.length > 0 && <>
        <div class="percorso-testa"><h3>Cosa vedere</h3><span>{n ? `${n} su ${g.vedi.length}` : `${g.vedi.length} soste, circa ${durataTesto(g.vedi.reduce((t, x) => t + x.min, 0))}`}</span></div>
        <Luci archi={g.vedi.length} accese={n} />
        <ol class="soste">
          {g.vedi.map((x, i) => {
            const k = `${v.id}:${x.id}`, si = visti.value.has(k);
            return (
              <li key={x.id} class="sosta" data-visto={si}>
                <span class="sosta-numero" aria-hidden="true">{si ? <Icona n="spunta" m={20} /> : i + 1}</span>
                <div class="sosta-corpo">
                  <h4>{x.nome}</h4><small>{x.min} minuti</small>
                  <Foto k={k} nome={x.nome} />
                  <p>{x.testo}</p>
                  {x.storia && <p class="sosta-storia">{x.storia}</p>}
                  {x.pratico && <p class="sosta-pratico"><Icona n="info" m={18} /><span>{x.pratico}</span></p>}
                  <div class="fila sosta-azioni">
                    <Esterno h={portami(x)} class="btn" aria-label={`Portami: ${x.nome}`}><Icona n="naviga" m={20} />Portami</Esterno>
                    <button class="btn" aria-pressed={si} onClick={(e) => { segna(k, !si); vibra(); if (!si && n + 1 === g.vedi.length) { coriandoli(e.currentTarget); dillo('Visto tutto'); } }}><Icona n="spunta" m={20} />Visto</button>
                    <Esterno h={x.fonte} class="sosta-fonte" aria-label={`Fonte: ${x.nome}`}>Fonte</Esterno>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </>}
      {g.assaggi && <ul class="assaggi">{g.assaggi.map((x) => <li key={x.nome}><strong>{x.nome}</strong><p>{x.testo}</p></li>)}</ul>}
    </section>
  );
}

/** I tre giorni in grande: si scorrono col dito, un tocco apre la giornata */
export function TreGiorni() {
  const { fase } = momento.value;
  return (
    <section class="sezione viaggio" aria-label="Il programma">
      <div class="viaggio-testa"><h2>I tre giorni</h2><button class="btn btn-quieto" onClick={() => vai('guida')}><Icona n="info" m={20} />Come funziona</button></div>
      <ul class="viaggio-schede">
        {giorni.map((d) => {
          const g = viaggio.giorni.find((x) => x.data === d)!, voci = programma.value.filter((v) => v.giorno === d && !v.saltata && v.tipo !== 'spostamento');
          const ricche = voci.filter((v) => guidaDi(v)?.vedi.length), soste = ricche.reduce((t, v) => t + guidaDi(v)!.vedi.length, 0);
          const copertina = [...ricche].sort((a, b) => guidaDi(b)!.vedi.length - guidaDi(a)!.vedi.length)[0] ?? voci[0];
          return (
            <li key={d}>
              <button class="viaggio-scheda" onClick={() => { giornoAttivo.value = d; vai('itinerario'); }}>
                {copertina && <Illustra id={copertina.illustrazione} classe="viaggio-scena" />}
                <span class="viaggio-data">{giornoLungo(d)}</span>
                <strong>{g.titolo}</strong>
                <span class="viaggio-tappe">{(ricche.length ? ricche : voci).slice(0, 4).map((v) => <span key={v.id}><b>{mostraOra(v.inizio)}</b>{v.titolo}</span>)}</span>
                <span class="viaggio-apri">{soste ? `${soste} cose da vedere` : `${voci.length} tappe`}<Icona n="avanti" m={20} /></span>
              </button>
            </li>
          );
        })}
      </ul>
      {fase === 'prima' && <p class="piccolo">Scorri per gli altri giorni, tocca per aprire.</p>}
    </section>
  );
}

const SCHERMI = [
  ['Apri il link', 'È un sito: si apre dal browser, senza App Store e senza registrarsi. Tocchi il tuo nome e sei dentro.'],
  ['Mettilo tra le app', 'Dal menu del browser scegli "Aggiungi alla schermata Home". Da lì in poi ha la sua icona e si apre a schermo intero, come le altre app.'],
  ['Usalo anche senza rete', 'Programma, spese e biglietti restano sul telefono. Quello che scrivi senza rete parte da solo appena torna.'],
  ['Lo vedono tutti', 'Se Giulio segna la benzina, compare anche a te. Se qualcuno sposta una tappa, cambia per tutto il gruppo e si può annullare.'],
] as const;

function Telefonino({ p }: { p: number }) {
  return (
    <svg class="telefonino" data-passo={p} viewBox="0 0 200 250" aria-hidden="true">
      <rect class="tf-bordo" x="38" y="6" width="124" height="238" rx="20" />
      <g class="tf-schermo">
        <g class="tf-s0"><rect class="tf-barra" x="50" y="22" width="100" height="18" rx="9" /><text x="100" y="35" text-anchor="middle">vacanza-bari</text>{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} class={i ? 'tf-riga' : 'tf-oro'} x="52" y={56 + i * 28} width="96" height="20" rx="6" />)}</g>
        <g class="tf-s1">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} class="tf-riga" x={52 + (i % 3) * 34} y={34 + Math.floor(i / 3) * 40} width="28" height="28" rx="8" />)}<g class="tf-icona"><rect class="tf-oro" x="120" y="114" width="28" height="28" rx="8" /><path d="M126 136v-8a8 8 0 0 1 16 0v8" /></g></g>
        <g class="tf-s2"><path class="tf-onda" d="M74 92a37 37 0 0 1 52 0M84 104a22 22 0 0 1 32 0M94 116a8 8 0 0 1 12 0M70 78l60 50" /><rect class="tf-oro" x="60" y="150" width="80" height="20" rx="6" /><rect class="tf-riga" x="60" y="178" width="80" height="20" rx="6" /></g>
        <g class="tf-s3">{[[66, 70], [134, 70], [66, 130], [134, 130], [66, 190], [134, 190]].map(([x, y], i) => <g key={i}><path class="tf-filo" d={`M100 130L${x} ${y}`} /><circle class={i ? 'tf-riga' : 'tf-oro'} cx={x} cy={y} r="14" /></g>)}</g>
      </g>
    </svg>
  );
}

export function ComeFunziona() {
  const [p, setP] = useState(0);
  return (
    <>
      <Testata indietro t="Come funziona" s="L'app in quattro passi, e il widget per chi lo vuole" />
      <section class="spiega">
        <Telefonino p={p} />
        <div class="spiega-passi" role="tablist" aria-label="Passi">{SCHERMI.map(([t], i) => <button key={t} role="tab" aria-selected={p === i} aria-label={`Passo ${i + 1}: ${t}`} onClick={() => setP(i)}>{i + 1}</button>)}</div>
        <div class="spiega-testo" key={p}><h2>{SCHERMI[p]![0]}</h2><p>{SCHERMI[p]![1]}</p></div>
        <div class="fila azioni">
          <button class="btn" onClick={() => apri('Metti l\'app sul telefono', <GuidaInstalla />)}><Icona n="scarica" />Mettila tra le app</button>
          <button class="btn btn-primario" onClick={() => setP((p + 1) % SCHERMI.length)}>{p === SCHERMI.length - 1 ? 'Ricomincia' : 'Avanti'}</button>
        </div>
      </section>
      <section class="sezione">
        <h2>Dove trovi le cose</h2>
        <ul class="indice">
          {([['oggi', 'oggi', 'Oggi', 'Cosa c\'è adesso, cosa viene dopo e il meteo'], ['itinerario', 'itinerario', 'Programma', 'I tre giorni con orari, storie e cosa vedere'], ['spese', 'spese', 'Spese', 'Chi ha pagato e chi deve a chi'], ['mappa', 'mappa', 'Mappa', 'Le tappe del giorno in Google Maps'], ['altro', 'altro', 'Altro', 'Biglietti, prenotazioni, auto, casa']] as const).map(([h, i, t, s]) => <li key={h}><a href={`#/${h}`}><Icona n={i} m={26} /><span><strong>{t}</strong><small>{s}</small></span><Icona n="avanti" m={18} /></a></li>)}
        </ul>
      </section>
      <section class="sezione">
        <h2>Il widget</h2>
        <AnteprimaWidget />
        <p>Un riquadro sulla schermata Home, come quello del meteo: prossima tappa, saldo e gli archi della giornata che si accendono. Qui sopra c'è il tuo, con i dati di adesso.</p>
        <p>Si può anche farne a meno: l'app fa già tutto. Serve un'app gratuita di appoggio e cinque minuti.</p>
        {store.modalita === 'condivisa' && <button class="btn btn-primario btn-largo" onClick={() => apri('Prepara il widget', <PreparaWidget />)}>Metti il mio sulla Home</button>}
      </section>
    </>
  );
}
