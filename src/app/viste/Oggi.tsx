import { useEffect } from 'preact/hooks';
import { signal } from '@preact/signals';
import type { Luogo } from '../../tipi';
import { riepilogo } from '../../core';
import { statoRete, apri, giornoAttivo, giorni, inProva, io, momento, nomeDi, oggi, orologio, persone, programma, rec, vai, viaggio } from '../stato';
import { avviso, fineMs, inizioMs, type Voce } from '../programma';
import { giornoLungo, mostraOra, traQuanto } from '../tempo';
import { aggiornaMeteo, descriviMeteo, leggiMeteo } from '../meteo';
import { Esterno, Euro, Icona, Illustra, naviga, StatoRete } from '../pezzi';
import { luminaria } from '../../design/luminaria';
import { arrivo, FoglioRitardo, FoglioVoce } from './Itinerario';
import { elencoPrenotazioni } from '../prenotazioni';
import { ModuloSpesa } from './Spese';
import { Preparazione } from './Avvio';
import { Galletto } from './Giochi';
import { TreGiorni } from './Guida';
import { InvitoBanda } from './Banda';

const TAPPE_METEO = ['Trani', 'Bari', 'Polignano a Mare', 'Alberobello', 'Locorotondo', 'Barletta'];
export const meteo = signal(leggiMeteo());
export async function caricaMeteo() {
  const citta = TAPPE_METEO.map((c) => viaggio.luoghi.find((l) => l.citta === c)).filter((l): l is Luogo => !!l).map((l) => ({ nome: l.citta, lat: l.lat, lon: l.lon }));
  if (citta.length) meteo.value = await aggiornaMeteo(citta, giorni[0]!, giorni.at(-1)!);
}

/** Il riepilogo personale: prossima attività, spesa, saldo */
export function Widget() {
  const { adesso, dopo, fase } = momento.value;
  const r = riepilogo(io.value, rec('spesa'), rec('rimborso'), persone.value);
  const pros = dopo ?? adesso, st = statoRete.value, n = giorni.includes(oggi.value.data) ? oggi.value.data : giorni[0]!;
  const delGiorno = programma.value.filter((v) => v.giorno === n && !v.saltata && v.tipo !== 'spostamento');
  const fatte = delGiorno.filter((v) => fineMs(v) <= orologio.value).length;
  const mezza = delGiorno.find((v) => inizioMs(v) <= orologio.value && orologio.value < fineMs(v));
  const accese = fatte + (mezza ? (orologio.value - inizioMs(mezza)) / (fineMs(mezza) - inizioMs(mezza)) : 0);
  const dove = pros && arrivo(pros);
  const quando = (v: Voce) => (v.giorno === oggi.value.data ? `Alle ${mostraOra(v.inizio)}` : `${giornoLungo(v.giorno)}, ${mostraOra(v.inizio)}`);
  return (
    <section class="widget" aria-label="Il tuo riepilogo">
      <div class="widget-testa"><span>Ciao {nomeDi(io.value)}</span><StatoRete /></div>
      {fase === 'finito' || !pros ? <><p class="widget-quando">Viaggio finito</p><h1 class="widget-titolo">Restano solo i conti</h1></> : (
        <button class="widget-prossima" onClick={() => { giornoAttivo.value = pros.giorno; apri(pros.titolo, <FoglioVoce id={pros.id} />); }}>
          <span class="widget-quando">{dopo ? <>{quando(dopo)}, <b>{traQuanto(inizioMs(dopo) - orologio.value)}</b></> : <>In corso, <b>fino alle {mostraOra(pros.fine)}</b></>}</span>
          <span class="widget-titolo">{pros.titolo}</span>
          {dove && !pros.titolo.includes(dove.nome) && <span class="widget-dove">{dove.nome}{dove.tipo !== 'casa' && !dove.nome.includes(dove.citta) ? `, ${dove.citta}` : ''}</span>}
        </button>
      )}
      <button class="widget-soldi" onClick={() => vai('spese')} aria-label="Apri le spese">
        {r.totale > 0 && <span class="widget-conti"><span><span class="dt">Hai pagato</span><Euro c={r.pagato} /></span><span><span class="dt">Media a testa</span><Euro c={r.media} /></span></span>}
        <span class="widget-saldo">{!r.totale && !r.saldo ? 'Ancora nessuna spesa' : r.saldo === 0 ? <b>Sei in pari</b> : <>{r.saldo > 0 ? 'Devi ricevere ' : 'Devi dare '}<b class={r.saldo > 0 ? 'positivo' : 'negativo'}><Euro c={Math.abs(r.saldo)} /></b></>}</span>
        {!r.divisioneSemplice && r.totale > 0 && <small>Il saldo conta le divisioni su misura e i rimborsi.</small>}
      </button>
      <small class="widget-ora">{st.ultimoAggiornamento ? `Aggiornato alle ${new Date(st.ultimoAggiornamento).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : 'Dati salvati su questo telefono'}</small>
      <div class="widget-luci" aria-hidden="true" dangerouslySetInnerHTML={{ __html: luminaria({ archi: delGiorno.length || 1, accese: fase === 'finito' ? delGiorno.length : accese }) }} />
      <p class="widget-giornata">{fase === 'prima' ? `${giornoLungo(n)}: ${delGiorno.length} tappe` : `${fatte} ${fatte === 1 ? "tappa" : "tappe"} su ${delGiorno.length}`}</p>
    </section>
  );
}

function Adesso({ v, corso }: { v: Voce; corso: boolean }) {
  const a = avviso(v), meta = arrivo(v);
  return (
    <section class="sezione adesso">
      <button class="adesso-apri" onClick={() => apri(v.titolo, <FoglioVoce id={v.id} />)}>
        <Illustra id={v.illustrazione} classe="scena scena-larga" />
        <span class="adesso-quando">{corso ? `Adesso, fino alle ${mostraOra(v.fine)}` : `Si comincia alle ${mostraOra(v.inizio)}`}</span>
        <span class="titolo titolo-1">{v.titolo}</span>
        <span class="adesso-testo">{v.descrizione}</span>
      </button>
      {a && <p class="avviso" data-tono={a.livello === 'chiuso' ? 'errore' : 'attenzione'}><Icona n="avviso" /><span>{a.testo}</span></p>}
      <div class="fila azioni">
        {meta && <Esterno h={naviga(meta)} class="btn btn-primario"><Icona n="naviga" />Portami lì</Esterno>}
        <button class="btn btn-quieto" onClick={() => apri('Siamo in ritardo', <FoglioRitardo giorno={v.giorno} />)}><Icona n="ritardo" />Siamo in ritardo</button>
      </div>
      {meta?.citta === 'Bari' && meta.tipo !== 'casa' && <Galletto />}
    </section>
  );
}

export function Oggi() {
  useEffect(() => { void caricaMeteo(); }, []);
  const { adesso, dopo, fase } = momento.value;
  const data = giorni.includes(oggi.value.data) ? oggi.value.data : fase === 'finito' ? giorni.at(-1)! : giorni[0]!;
  const g = viaggio.giorni.find((x) => x.data === data)!;
  const mostra = adesso ?? dopo;
  const poi = programma.value.filter((v) => !v.saltata && mostra && inizioMs(v) > inizioMs(mostra)).slice(0, 3);
  const daFare = elencoPrenotazioni().filter((p) => p.d.stato === 'da fare'), urgenti = daFare.length;
  const m = meteo.value;
  const citta = [...new Set(programma.value.filter((v) => v.giorno === data && v.luogo).map((v) => v.luogo!.citta))].filter((c) => m?.dati[c]?.[data]).slice(0, 3);
  return (
    <>
            <Widget />
      <InvitoBanda />
      {fase === 'prima' && <TreGiorni />}
      {fase === 'prima' && urgenti > 0 && <section class="sezione"><h2>Da prenotare subito</h2><ul class="lista">{daFare.slice(0, 3).map(({ id, d, voce }) => <li class="riga" key={id}><span class="riga-testo"><strong>{d.titolo}</strong><small>{voce ? `${giornoLungo(voce.giorno)}, ${mostraOra(voce.inizio)}` : ''}{d.chi ? `, ci pensa ${nomeDi(d.chi)}` : ''}</small></span><button class="btn" onClick={() => vai('prenotazioni')}>Vedi</button></li>)}</ul></section>}
      {fase === 'finito' ? (
        <section class="sezione"><h2>Il viaggio è finito</h2><p>Resta solo da pareggiare i conti.</p><button class="btn btn-primario" onClick={() => vai('spese')}>Vedi chi deve a chi</button></section>
      ) : mostra && <Adesso v={mostra} corso={!!adesso} />}
      {poi.length > 0 && (
        <section class="sezione">
          <h2>E poi</h2>
          <ol class="poi">{poi.map((v) => <li key={v.id}><button onClick={() => apri(v.titolo, <FoglioVoce id={v.id} />)}><b>{mostraOra(v.inizio)}</b><span>{v.titolo}{v.giorno !== mostra?.giorno && <small>{giornoLungo(v.giorno)}</small>}</span></button></li>)}</ol>
          <button class="btn btn-quieto" onClick={() => { giornoAttivo.value = data; vai('itinerario'); }}>Tutta la giornata</button>
        </section>
      )}
      {fase !== 'prima' && <TreGiorni />}
      {fase !== 'finito' && <Preparazione />}
      <section class="sezione">
        <h2>Che tempo fa</h2>
        {citta.length ? <ul class="lista">{citta.map((c) => { const x = m!.dati[c]![data]!, d = descriviMeteo(x.codice); return <li class="riga" key={c}><Icona n={d.icona} m={30} /><span class="riga-testo"><strong>{c}</strong><small>{d.testo}, pioggia {x.pioggia}%, vento {x.vento} km/h</small></span><b class="cifre">{x.min}-{x.max}°</b></li>; })}</ul>
          : <p>Le previsioni arrivano appena c'è rete.</p>}
        <p class="piccolo">Alba {g.alba}, tramonto {g.tramonto}{m ? `. Previsioni Open-Meteo delle ${new Date(m.quando).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
      </section>
      <div class="fila azioni scorciatoie">
        <button class="btn" onClick={() => apri('Nuova spesa', <ModuloSpesa />)}><Icona n="piu" />Spesa</button>
        <button class="btn" onClick={() => vai('prenotazioni')}><Icona n="prenotazione" />{urgenti ? `${urgenti} da prenotare` : 'Prenotazioni'}</button>
      </div>
    </>
  );
}
