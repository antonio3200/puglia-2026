import { useState } from 'preact/hooks';
import type { Luogo } from '../../tipi';
import { apri, giornoAttivo, giorni, orologio, programma } from '../stato';
import { giornoCorto, giornoLungo, mostraOra, numeroGiorno } from '../tempo';
import { Esterno, Icona, Testata, Vuoto } from '../pezzi';
import { FoglioVoce } from './Itinerario';
import { MappaSvg, tappeDi } from './MappaSvg';

export function Mappa() {
  const g = giornoAttivo.value, [citta, setCitta] = useState<string>();
  const tappe = tappeDi(programma.value, g);
  const con = [...new Set(tappe.map((v) => v.luogo!.citta))].filter((c) => tappe.filter((v) => v.luogo!.citta === c).length > 1);
  const t = (x: Luogo) => (x.tipo === 'casa' ? `${x.lat},${x.lon}` : `${x.nome}, ${x.citta}`);
  const percorso = (l: Luogo[]) => { const u = l.slice(0, 10); return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(t(u[0]!))}&destination=${encodeURIComponent(t(u.at(-1)!))}${u.length > 2 ? `&waypoints=${encodeURIComponent(u.slice(1, -1).map(t).join('|'))}` : ''}`; };
  return (
    <>
      <Testata t="Mappa" s={giornoLungo(g)} />
      <div class="giorni" role="tablist" aria-label="Giorni">{giorni.map((d) => <button key={d} role="tab" aria-selected={d === g} onClick={() => { giornoAttivo.value = d; setCitta(undefined); }}><span>{giornoCorto(d)}</span><b>{numeroGiorno(d)}</b></button>)}</div>
      {!tappe.length ? <Vuoto icona="mappa" t="Nessuna tappa in questo giorno" /> : <>
        <MappaSvg tappe={tappe} giorno={g} citta={citta} ora={orologio.value} etichetta={`Percorso di ${giornoLungo(g)}: ${tappe.map((v) => v.luogo!.nome).join(', ')}`} />
        {con.length > 0 && <div class="fila-scorre" role="group" aria-label="Zoom"><button class="chip" aria-pressed={!citta} onClick={() => setCitta(undefined)}>Tutto il giorno</button>{con.map((c) => <button class="chip" key={c} aria-pressed={c === citta} onClick={() => setCitta(c)}>{c}</button>)}</div>}
        <ol class="tappe-mappa">{tappe.map((v, i) => <li key={v.id}><b>{i + 1}</b><button onClick={() => apri(v.titolo, <FoglioVoce id={v.id} />)}><strong>{v.luogo!.nome}</strong><small>{mostraOra(v.inizio)}, {v.luogo!.citta}</small></button><Esterno class="btn-icona" aria-label={`Apri ${v.luogo!.nome} in Google Maps`} h={v.luogo!.mappe}><Icona n="naviga" /></Esterno></li>)}</ol>
        {tappe.length > 1 && <Esterno class="btn btn-largo" h={percorso(tappe.map((v) => v.luogo!))}><Icona n="mappa" />Tutto in Google Maps</Esterno>}
        <p class="piccolo">Mappa schematica, si vede anche senza rete. Costa: Natural Earth. Strade: OpenStreetMap.</p></>}
    </>
  );
}
