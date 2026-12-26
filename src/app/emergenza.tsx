// Copia d'emergenza: un solo file, sola lettura, nessun dato privato.
import { render } from 'preact';
import { useState } from 'preact/hooks';
import '../design/base.css';
import './app.css';
import viaggioJson from '../dati/viaggio.json';
import type { Luogo, Viaggio } from '../tipi';
import { miniatura } from '../design/illustrazioni';
import { luminaria } from '../design/luminaria';
import { icona } from '../design/icone';
import { avviso, calcolaProgramma, orariTesto, type Voce } from './programma';
import { durataTesto, giornoCorto, giornoLungo, mostraOra, numeroGiorno } from './tempo';
import { GUIDE } from '../dati/guide';
import { MappaSvg, tappeDi } from './viste/MappaSvg';

const v = viaggioJson as unknown as Viaggio, voci = calcolaProgramma(v, []);
const H = ({ h, c }: { h: string; c?: string }) => <span class={c} aria-hidden="true" dangerouslySetInnerHTML={{ __html: h }} />;
document.documentElement.dataset.tema = matchMedia('(prefers-color-scheme: light)').matches ? 'giorno' : 'notte';

const Scheda = ({ l, g }: { l: Luogo; g: string }) => (
  <div><h3>{l.nome}</h3>{l.descrizione && <p>{l.descrizione}</p>}
    <dl class="fatti"><div><dt>Orari</dt><dd>{orariTesto(l, g)}{l.orari[g]?.stato === 'da confermare' && <em> da confermare</em>}</dd></div>{l.prezzo && <div><dt>Prezzo</dt><dd>{l.prezzo}</dd></div>}{l.piatti?.length ? <div><dt>Da prendere</dt><dd>{l.piatti.join(', ')}</dd></div> : null}{l.indirizzo && <div><dt>Dove</dt><dd>{l.indirizzo}, {l.citta}</dd></div>}</dl>
    {l.attenzione && <p class="nota">{l.attenzione}</p>}
    <div class="fila azioni"><a class="btn" href={l.mappe}><H c="ico" h={icona('naviga')} />Mappa</a>{l.telefono && <a class="btn" href={`tel:${l.telefono.replace(/[^\d+]/g, '')}`}><H c="ico" h={icona('telefono')} />{l.telefono}</a>}</div></div>
);
function Tappa({ x }: { x: Voce }) {
  const strada = x.tipo === 'spostamento', a = avviso(x);
  return <li class={`tappa ${strada ? 'tappa-strada' : ''}`}><time class="tappa-ora">{mostraOra(x.inizio)}{!strada && <small>{durataTesto(x.durata)}</small>}</time><span class="tappa-luce" />
    <div class="tappa-corpo">{strada ? <><H c="ico" h={icona('auto', 20)} /><span>{x.titolo}</span></> : <details><summary><h3 class="tappa-titolo">{x.titolo}</h3>{x.luogo && <p class="tappa-dove">{x.luogo.nome}</p>}</summary><p>{x.descrizione}</p>{GUIDE[x.id] && <ol class="punti">{GUIDE[x.id]!.vedi.map((q) => <li key={q.id}><strong>{q.nome}.</strong> {q.testo}{q.storia ? ` ${q.storia}` : ''}{q.pratico ? ` ${q.pratico}` : ''}</li>)}</ol>}{a && <p class="nota">{a.testo}</p>}{x.luogo && x.luogo.tipo !== 'casa' && <Scheda l={x.luogo} g={x.giorno} />}{x.alternative.length > 0 && <><h3>In alternativa</h3>{x.alternative.filter((l) => l.tipo !== 'casa').map((l) => <Scheda key={l.id} l={l} g={x.giorno} />)}</>}</details>}</div>
    {!strada && <H c="tappa-porta" h={miniatura(x.illustrazione)} />}</li>;
}
function App() {
  const [g, setG] = useState(v.giorni[0]!.data), d = v.giorni.find((x) => x.data === g)!, tappe = tappeDi(voci, g);
  return (
    <main class="pagina emergenza">
      <H c="luci" h={luminaria({ archi: 5, accese: 5 })} />
      <h1>{v.titolo}</h1>
      <p class="avviso" style={{ marginTop: '14px' }}><H c="ico" h={icona('info')} /><span><b>Copia d'emergenza.</b> Fotografia in sola lettura del programma iniziale: niente spese, biglietti, modifiche del gruppo né notifiche. Per quelle usate l'app.</span></p>
      <div class="giorni" role="tablist" style={{ marginTop: '18px' }}>{v.giorni.map((x) => <button key={x.data} role="tab" aria-selected={x.data === g} onClick={() => setG(x.data)}><span>{giornoCorto(x.data)}</span><b>{numeroGiorno(x.data)}</b></button>)}</div>
      <header class="testata-giorno"><h2>{d.titolo}</h2><p class="tenue">{giornoLungo(g)}. {d.sottotitolo}</p></header>
      <ol class="giornata" key={g}>{voci.filter((x) => x.giorno === g).map((x) => <Tappa key={x.id} x={x} />)}</ol>
      <MappaSvg tappe={tappe} giorno={g} ora={0} etichetta={`Percorso di ${giornoLungo(g)}`} />
      <ol class="tappe-mappa">{tappe.map((x, i) => <li key={x.id}><b>{i + 1}</b><span class="testo"><strong>{x.luogo!.nome}</strong><small>{mostraOra(x.inizio)}, {x.luogo!.citta}</small></span></li>)}</ol>
      <section class="sezione"><h2>Info utili</h2>{v.info.map((i) => <div class="info" key={i.id}><h3>{i.titolo}</h3><p>{i.testo}{i.stato === 'da confermare' && <em> Da confermare.</em>}</p>{i.telefono && <a class="btn" href={`tel:${i.telefono.replace(/[^\d+]/g, '')}`}>{i.telefono}</a>}</div>)}</section>
    </main>
  );
}
render(<App />, document.getElementById('app')!);
