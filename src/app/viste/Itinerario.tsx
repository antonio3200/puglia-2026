import { useEffect, useRef, useState } from 'preact/hooks';
import Sortable from 'sortablejs';
import type { DataISO, Luogo, ModificaAttivita, TipoAttivita } from '../../tipi';
import { apri, applicaCambi, chiudi, dillo, giornoAttivo, giorni, io, nomeDi, nuovoId, oggi, orologio, persone, programma, rec, store, togli, viaggio } from '../stato';
import { avviso, controllaOrario, fineMs, inizioMs, orariTesto, riordina, ritardo, type Voce } from '../programma';
import { durataCorta, durataTesto, giornoCorto, giornoLungo, minuti, mostraOra, numeroGiorno, oraDa } from '../tempo';
import { creaIcs, scaricaFile } from '../calendario';
import { miniatura } from '../../design/illustrazioni';
import { guidaDi, Percorso, vistiDi } from './Guida';
import { Campo, Esterno, Icona, Illustra, naviga, tel, useModulo, whatsapp } from '../pezzi';

/** Dove porta una voce: il suo luogo, oppure la tappa che segue uno spostamento */
export const arrivo = (v: Voce): Luogo | undefined => v.luogo ?? (v.tipo === 'spostamento' ? programma.value.slice(programma.value.findIndex((x) => x.id === v.id) + 1).find((x) => x.giorno === v.giorno && !x.saltata && x.luogo)?.luogo ?? (v.id.includes('rientro') || v.id.includes('casa') ? viaggio.luoghi.find((l) => l.tipo === 'casa') : undefined) : undefined);
const fatti = (v: Voce) => fineMs(v) <= orologio.value;

/** Le tappe sotto lo schermo entrano quando ci si arriva: la strada si percorre, le porte si aprono */
function entrata(ol: HTMLElement | null) {
  if (!ol || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const occhio = new IntersectionObserver((r) => { for (const x of r) if (x.isIntersecting) { x.target.classList.remove('attesa'); occhio.unobserve(x.target); } }, { rootMargin: '0px 0px -8% 0px' });
  for (const li of ol.children) { li.classList.add('attesa'); occhio.observe(li); }
  return () => { occhio.disconnect(); for (const li of ol.children) li.classList.remove('attesa'); };
}

/** La porticina della tappa cresce fino a diventare l'illustrazione grande della scheda */
function apriTappa(da: HTMLElement, v: Voce) {
  const porta = da.closest('.tappa')?.querySelector<HTMLElement>('.tappa-porta'), su = () => apri(v.titolo, <FoglioVoce id={v.id} />), r = document.documentElement;
  if (!porta || !('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches) return su();
  porta.style.setProperty('view-transition-name', 'eroe');
  r.dataset.vt = 'apri';
  const t = (document as any).startViewTransition(async () => { porta.style.removeProperty('view-transition-name'); su(); await new Promise((ok) => setTimeout(ok)); });
  void t.finished.finally(() => { delete r.dataset.vt; });
}

function Anteprima({ v }: { v: Voce }) {
  const g = guidaDi(v), meta = arrivo(v), n = g ? vistiDi(v.id, g) : 0;
  if (!g?.vedi.length && !meta) return null;
  return (
    <div class="tappa-azioni">
      {g && g.vedi.length > 0 && <p class="tappa-vedi">{g.vedi.map((x) => x.nome).join(', ')}</p>}
      {g && g.vedi.length > 0 && <button class="btn" onClick={(e) => apriTappa(e.currentTarget, v)}>{n ? `Visti ${n} su ${g.vedi.length}` : `${g.vedi.length} da vedere`}</button>}
      {meta && <Esterno h={naviga(meta)} class="btn" aria-label={`Portami: ${v.titolo}`}><Icona n="naviga" m={20} />Portami</Esterno>}
    </div>
  );
}

export function Itinerario() {
  const g = giornoAttivo.value;
  const giorno = viaggio.giorni.find((x) => x.data === g)!;
  const voci = programma.value.filter((v) => v.giorno === g);
  const lista = useRef<HTMLOListElement>(null);
  const [sposta, setSposta] = useState(false);
  useEffect(() => {
    if (!sposta || !lista.current) return;
    const s = Sortable.create(lista.current, {
      handle: '.tappa-presa', animation: 180, ghostClass: 'trascina-posto', chosenClass: 'trascina-presa', dragClass: 'trascina-volo', filter: '[data-stato="saltata"]',
      onEnd: () => {
        const ordine = [...lista.current!.children].map((x) => (x as HTMLElement).dataset.id!);
        const cambi = riordina(programma.peek().filter((v) => v.giorno === giornoAttivo.peek()), ordine);
        void applicaCambi(cambi, 'Nuovo ordine, orari ricalcolati');
      },
    });
    return () => s.destroy();
  }, [sposta, g]);
  useEffect(() => entrata(lista.current), [g, sposta]);
  const dito = useRef<{ x: number; y: number } | null>(null);
  const passa = (verso: number) => { const d = giorni[giorni.indexOf(g) + verso]; if (d) { cambia(d); scrollTo({ top: 0 }); } };
  const cambia = (d: DataISO) => {
    const su = () => { giornoAttivo.value = d; };
    document.documentElement.dataset.verso = d > g ? 'avanti' : 'indietro';
    if ('startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches) (document as any).startViewTransition(su); else su();
  };
  return (
    <>
      <div class="giorni" role="tablist" aria-label="Giorni">
        {giorni.map((d) => <button key={d} role="tab" aria-selected={d === g} onClick={() => d !== g && cambia(d)}><span>{giornoCorto(d)}</span><b>{numeroGiorno(d)}</b></button>)}
      </div>
      <div class="vt-giorno" onTouchStart={(e) => { const t = e.touches[0]!; dito.current = sposta || e.touches.length > 1 ? null : { x: t.clientX, y: t.clientY }; }}
        onTouchEnd={(e) => { const da = dito.current, t = e.changedTouches[0]!; dito.current = null; if (!da) return; const x = t.clientX - da.x, y = t.clientY - da.y; if (Math.abs(x) > 70 && Math.abs(x) > Math.abs(y) * 2) passa(x < 0 ? 1 : -1); }}>
      <header class="testata-giorno">
        <h1>{giorno.titolo}</h1>
        <p class="tenue">{giorno.sottotitolo}</p>
      </header>
      {sposta && <button class="btn btn-primario btn-largo" onClick={() => setSposta(false)}><Icona n="spunta" />Ho finito di riordinare</button>}
      <ol class="giornata" ref={lista} key={`${g}-${sposta ? voci.map((v) => v.id).join() : ''}`}>
        {voci.map((v) => {
          const a = avviso(v), corso = !v.saltata && inizioMs(v) <= orologio.value && orologio.value < fineMs(v), strada = v.tipo === 'spostamento';
          const dettaglio = v.saltata ? 'Saltata' : v.luogo && !v.titolo.includes(v.luogo.nome) ? v.luogo.nome : v.base?.spostamento && !v.modificata ? `${v.base.spostamento.km} km` : '';
          return (
            <li class={`tappa ${strada ? 'tappa-strada' : ''}`} key={v.id} data-id={v.id} data-stato={v.saltata ? 'saltata' : fatti(v) ? 'fatta' : undefined} aria-current={corso ? 'step' : undefined}>
              <time class="tappa-ora">{mostraOra(v.inizio)}{!strada && <small>{durataCorta(v.durata)}</small>}</time>
              <span class="tappa-luce" aria-hidden="true" />
              <button class="tappa-corpo tappa-tocca" disabled={sposta} onClick={(e) => apriTappa(e.currentTarget, v)}>
                {strada ? <><span>{v.titolo}{v.base?.spostamento && !v.modificata ? `, ${v.base.spostamento.km} km` : ''}</span>{!sposta && <i class="strada" aria-hidden="true"><Icona n="auto" m={20} /></i>}</> : <>
                  <h3 class="tappa-titolo">{v.titolo}</h3>
                  {dettaglio && <p class="tappa-dove">{dettaglio}</p>}
                </>}
                {a && <span class={`tappa-avviso ${a.livello}`}><Icona n="avviso" m={18} />{a.testo}</span>}
                {v.modificata && v.autore && !strada && <small class="tappa-autore">Cambiata da {nomeDi(v.autore)}</small>}
              </button>
              {sposta && !v.saltata ? <span class="tappa-frecce"><button class="btn-icona su" aria-label={`Sposta prima ${v.titolo}`} onClick={() => muovi(voci, v.id, -1)}><Icona n="indietro" m={20} /></button><button class="btn-icona giu" aria-label={`Sposta dopo ${v.titolo}`} onClick={() => muovi(voci, v.id, 1)}><Icona n="indietro" m={20} /></button><span class="btn-icona tappa-presa" aria-hidden="true"><Icona n="trascina" /></span></span>
                : !strada && !sposta ? <button class="tappa-porta" tabIndex={-1} aria-hidden="true" onClick={(e) => apriTappa(e.currentTarget, v)} dangerouslySetInnerHTML={{ __html: miniatura(v.illustrazione) }} /> : null}
              {!strada && !sposta && !v.saltata && <Anteprima v={v} />}
            </li>
          );
        })}
      </ol>
      </div>
      <section class="sezione">
        <h2>Cambia il programma</h2>
        <p>Le modifiche arrivano a tutti e si possono annullare.</p>
      <div class="azioni-giorno">
        <button class="btn" aria-pressed={sposta} onClick={() => { setSposta(!sposta); if (!sposta) scrollTo({ top: 0, behavior: 'smooth' }); }}><Icona n={sposta ? 'spunta' : 'trascina'} />{sposta ? 'Fatto' : 'Riordina'}</button>
        <button class="btn" onClick={() => apri('Siamo in ritardo', <FoglioRitardo giorno={g} />)}><Icona n="ritardo" />Ritardo</button>
        <button class="btn" onClick={() => apri('Aggiungi attività', <ModuloVoce giorno={g} />)}><Icona n="piu" />Aggiungi</button>
      </div>
      </section>
      <section class="sezione">
        <h2>Se restate in casa</h2>
        <strong>{giorno.serataInCasa.titolo}</strong>
        <ul class="punti">{giorno.serataInCasa.idee.map((x) => <li key={x}>{x}</li>)}</ul>
        <button class="btn btn-quieto" onClick={async () => { for (const t of giorno.serataInCasa.spesa) if (!rec('voceSpesa').some((r) => r.dati.testo === t)) await store.scrivi('voceSpesa', nuovoId(), { testo: t, preso: false }); dillo('Aggiunto alla lista della spesa'); }}><Icona n="piu" />Metti gli ingredienti in lista</button>
      </section>
      <button class="btn btn-largo" onClick={() => scaricaFile(creaIcs(programma.value, viaggio.titolo), 'vacanza-bari-2026.ics', 'text/calendar')}><Icona n="calendario" />Tutto il viaggio nel calendario</button>
    </>
  );
}

function muovi(voci: Voce[], id: string, verso: number) {
  const o = voci.filter((v) => !v.saltata).map((v) => v.id), i = o.indexOf(id), j = i + verso;
  if (j < 0 || j >= o.length) return;
  [o[i], o[j]] = [o[j]!, o[i]!];
  void applicaCambi(riordina(voci, o), 'Nuovo ordine, orari ricalcolati');
}

export function FoglioRitardo({ giorno }: { giorno: DataISO }) {
  const oggiQui = oggi.value.data === giorno;
  const [min, setMin] = useState(30);
  const daMin = oggiQui ? oggi.value.min : 0;
  const voci = programma.value;
  const cambi = ritardo(voci, giorno, daMin, min);
  const mappa = new Map(cambi.map((c) => [c.id, c.campi]));
  const problemi = voci.filter((v) => mappa.has(v.id)).map((v) => { const c = mappa.get(v.id)!; return controllaOrario(v.luogo, v.giorno, c.inizio ?? v.inizio, c.durata ?? v.durata); }).filter((x) => !!x);
  return (
    <>
      <p>{oggiQui ? 'Sposto tutto quello che manca da qui a stasera.' : `Sposto tutta la giornata di ${giornoLungo(giorno)}.`}</p>
      <div class="fila" role="group" aria-label="Minuti di ritardo">{[15, 30, 45, 60, 90].map((m) => <button class="chip" key={m} aria-pressed={m === min} onClick={() => setMin(m)}>{durataTesto(m)}</button>)}</div>
      {problemi.length > 0 ? <ul class="problemi">{problemi.map((p) => <li class="avviso" data-tono={p.livello === 'chiuso' ? 'errore' : 'attenzione'} key={p.testo}><Icona n="avviso" /><span>{p.testo}</span></li>)}</ul> : cambi.length > 0 && <p class="ok"><Icona n="spunta" />Resta tutto aperto.</p>}
      {voci.filter((v) => mappa.has(v.id) && viaggio.attivita.some((x) => x.id === v.id && x.fissa)).map((v) => <p class="avviso" data-tono="attenzione" key={v.id}><Icona n="avviso" /><span>{v.titolo} aveva un orario preciso, le {mostraOra(v.inizio)}: controllate che vada bene anche dopo.</span></p>)}
      <div class="foglio-azioni"><button class="btn btn-primario" disabled={!cambi.length} onClick={() => { void applicaCambi(cambi, `Spostate ${cambi.length} attività di ${durataTesto(min)}`); chiudi(); }}>Sposta di {durataTesto(min)}</button></div>
    </>
  );
}

const PREN: Record<Luogo['prenotazione'], string> = { obbligatoria: 'Prenotazione obbligatoria', consigliata: 'Meglio prenotare', 'non serve': 'Senza prenotazione', 'da confermare': 'Prenotazione da confermare' };

export function SchedaLuogo({ l, giorno, senzaMeta }: { l: Luogo; giorno: DataISO; senzaMeta?: boolean }) {
  return (
    <div class="scheda-luogo">
      {l.descrizione && <p>{l.descrizione}</p>}
      <dl class="fatti">
        <div><dt>Orari {giornoCorto(giorno)} {numeroGiorno(giorno)}</dt><dd>{orariTesto(l, giorno)}{l.orari[giorno]?.stato === 'da confermare' && <em> da confermare</em>}{l.orari[giorno]?.nota && <small>{l.orari[giorno]!.nota}</small>}</dd></div>
        {l.prezzo && <div><dt>Prezzo</dt><dd>{l.prezzo}</dd></div>}
        {l.piatti?.length ? <div><dt>Da prendere</dt><dd>{l.piatti.join(', ')}</dd></div> : null}
        {!['borgo', 'casa'].includes(l.tipo) && <div><dt>Prenotare</dt><dd>{PREN[l.prenotazione]}</dd></div>}
        {l.indirizzo && <div><dt>Dove</dt><dd>{l.indirizzo}, {l.citta}</dd></div>}
      </dl>
      {l.attenzione && <p class="avviso" data-tono="attenzione"><Icona n="avviso" /><span>{l.attenzione}</span></p>}
      <p class="piccolo">{l.stato === 'verificato' ? 'Verificato' : 'Da confermare'}, controllo del {new Date(l.verificatoIl).toLocaleDateString('it-IT')}. {l.fonte.startsWith('http') && <Esterno h={l.fonte}>Fonte</Esterno>}</p>
      <div class="fila azioni">
        {!senzaMeta && <Esterno h={naviga(l)} class="btn btn-primario"><Icona n="naviga" />Portami lì</Esterno>}
        {l.telefono && <a class="btn" href={tel(l.telefono)}><Icona n="telefono" />Chiama</a>}
        {l.sito && <Esterno h={l.sito} class="btn"><Icona n="sito" />Sito</Esterno>}
      </div>
    </div>
  );
}

export function FoglioVoce({ id }: { id: string }) {
  const v = programma.value.find((x) => x.id === id);
  const [vista, setVista] = useState<'dettagli' | 'cambia' | 'modifica'>('dettagli');
  if (!v) return <p>Questa attività non c'è più.</p>;
  const voti = rec('voto').filter((r) => r.dati.attivita === id && persone.value.includes(r.dati.persona));
  const mio = voti.find((r) => r.dati.persona === io.value)?.dati.luogo;
  const opzioni = [...(v.luogo ? [v.luogo] : []), ...v.alternative];
  const pianiB = viaggio.pianiB.filter((p) => p.sostituisce === id);
  const contati = (l: string) => voti.filter((r) => r.dati.luogo === l);
  const a = avviso(v);
  if (vista === 'modifica') return <ModuloVoce giorno={v.giorno} voce={v} fine={() => setVista('dettagli')} />;
  if (vista === 'cambia') return (
    <>
      <p>Scegli dove andare. Il voto è un consiglio al gruppo, la scelta cambia il programma per tutti.</p>
      <ul class="opzioni">
        {opzioni.map((l) => {
          const c = controllaOrario(l, v.giorno, v.inizio, v.durata), scelto = l.id === v.luogo?.id, q = contati(l.id);
          return (
            <li key={l.id} class="opzione" data-scelta={scelto}>
              <details><summary><span><strong>{l.nome}</strong><small>{[l.citta, l.prezzo, orariTesto(l, v.giorno)].filter(Boolean).join(', ')}</small></span></summary><SchedaLuogo l={l} giorno={v.giorno} /></details>
              {c && <p class={`tappa-avviso ${c.livello}`}><Icona n="avviso" m={18} />{c.testo}</p>}
              <div class="fila azioni">
                <button class="chip" aria-pressed={mio === l.id} onClick={() => mio === l.id ? store.elimina('voto', `${id}:${io.value}`) : store.scrivi('voto', `${id}:${io.value}`, { attivita: id, persona: io.value, luogo: l.id })}><Icona n="voto" m={18} />{q.length ? `${q.length} ${q.length === 1 ? 'voto' : 'voti'}` : 'Vota'}</button>
                {scelto ? <span class="scelto"><Icona n="spunta" m={18} />In programma</span> : <button class="btn" disabled={c?.livello === 'chiuso'} onClick={() => { void applicaCambi([{ id, campi: { luogo: l.id === v.base?.luogo ? null as never : l.id } }], `Si va da ${l.nome}`); setVista('dettagli'); }}>Scegli</button>}
              </div>
              {q.length > 0 && <small class="chi-vota">{q.map((r) => nomeDi(r.dati.persona)).join(', ')}</small>}
            </li>
          );
        })}
        {pianiB.map((p) => (
          <li key={p.id} class="opzione">
            <strong>{p.titolo}</strong><p>{p.descrizione}</p><small>{p.perche}</small>
            <button class="btn" onClick={() => { void applicaCambi([{ id, campi: { titolo: p.titolo, luogo: p.luogo ?? null as never, descrizione: p.descrizione, durata: p.durata, illustrazione: p.illustrazione } }], `Si cambia: ${p.titolo}`); setVista('dettagli'); }}>Fallo al posto di questa</button>
          </li>
        ))}
      </ul>
      <button class="btn btn-quieto" onClick={() => setVista('dettagli')}><Icona n="indietro" />Indietro</button>
    </>
  );
  const s = v.base?.spostamento, meta = arrivo(v), g = guidaDi(v);
  return (
    <>
      <Illustra id={v.illustrazione} classe="scena scena-eroe" />
      <p class="quando"><Icona n="orologio" />{giornoLungo(v.giorno)}, {mostraOra(v.inizio)}-{mostraOra(v.fine)}</p>
      {v.saltata && <p class="avviso">Questa attività è saltata.</p>}
      {a && <p class="avviso" data-tono={a.livello === 'chiuso' ? 'errore' : 'attenzione'}><Icona n="avviso" /><span>{a.testo}</span></p>}
      {meta && <Esterno h={naviga(meta)} class="btn btn-primario btn-largo"><Icona n="naviga" />{meta.tipo === 'casa' ? 'Portami a casa' : 'Portami lì'}</Esterno>}
      {(!g || v.descrizione !== v.base?.descrizione) && <p class="scheda-testo">{v.descrizione}</p>}
      {g && <Percorso v={v} g={g} />}
      {v.nota && <p class="nota">{v.nota}</p>}
      {v.base?.consigli?.length ? <ul class="punti">{v.base.consigli.map((c) => <li key={c}>{c}</li>)}</ul> : null}
      {s && <p class="piccolo">{s.da} - {s.a}: {s.km} km, {durataTesto(s.minuti)}{s.pedaggio ? `, pedaggio circa ${s.pedaggio.toFixed(2).replace('.', ',')} € ad auto` : ''}{s.stato === 'da confermare' ? ' (stima)' : ''}.</p>}
      {v.luogo && v.luogo.tipo !== 'casa' && <><h3>{v.luogo.nome}</h3><SchedaLuogo l={v.luogo} giorno={v.giorno} senzaMeta /></>}
      <div class="fila azioni">
        {(v.alternative.length > 0 || pianiB.length > 0) && <button class="btn" onClick={() => setVista('cambia')}><Icona n="scambia" />Alternative e voti</button>}
        <button class="btn" onClick={() => setVista('modifica')}><Icona n="modifica" />Modifica</button>
        <button class="btn" onClick={() => void applicaCambi([{ id, campi: { saltata: v.saltata ? null as never : true } }], v.saltata ? 'Rimessa in programma' : 'Attività saltata')}><Icona n={v.saltata ? 'annulla' : 'salta'} />{v.saltata ? 'Rimetti' : 'Salta'}</button>
        <button class="btn" onClick={() => scaricaFile(creaIcs([{ ...v, saltata: false }], v.titolo), `${v.id}.ics`, 'text/calendar')}><Icona n="calendario" />Calendario</button>
        <Esterno class="btn" h={whatsapp(`${v.titolo}: ${giornoLungo(v.giorno)} alle ${mostraOra(v.inizio)}${v.luogo && v.luogo.tipo !== 'casa' ? `, ${v.luogo.nome}. ${v.luogo.mappe}` : ''}`)}><Icona n="whatsapp-messaggio" />Scrivi al gruppo</Esterno>
        {v.aggiunta && <button class="btn" onClick={() => { void togli('attivita', id, 'Attività eliminata'); chiudi(); }}><Icona n="cestino" />Elimina</button>}
        {v.modificata && <button class="btn" onClick={() => void applicaCambi([{ id, campi: { titolo: null, luogo: null, descrizione: null, durata: null, inizio: null, giorno: null, illustrazione: null, tipo: null } as never }], 'Tornata alla versione iniziale')}><Icona n="annulla" />Versione iniziale</button>}
      </div>
    </>
  );
}

export function ModuloVoce({ giorno, voce, fine }: { giorno: DataISO; voce?: Voce; fine?: () => void }) {
  const { v, m } = useModulo({ titolo: voce?.titolo ?? '', giorno: voce?.giorno ?? giorno, inizio: voce ? mostraOra(voce.inizio) : '16:00', durata: voce?.durata ?? 60, nota: voce?.nota ?? '', tipo: (voce?.tipo ?? 'visita') as TipoAttivita });
  const salva = async (e: Event) => {
    e.preventDefault();
    const notte = minuti(v.inizio) < 300; // dopo mezzanotte appartiene alla sera prima
    const inizio = notte ? oraDa(minuti(v.inizio) + 1440) : v.inizio;
    if (voce) {
      const campi: Partial<ModificaAttivita> = {};
      if (v.titolo.trim() !== voce.titolo) campi.titolo = v.titolo.trim();
      if (v.giorno !== voce.giorno) campi.giorno = v.giorno;
      if (inizio !== voce.inizio) campi.inizio = inizio;
      if (v.durata !== voce.durata) campi.durata = v.durata;
      if (v.nota !== (voce.nota ?? '')) campi.nota = v.nota || (null as never);
      await applicaCambi([{ id: voce.id, campi }].filter((c) => Object.keys(c.campi).length), 'Programma aggiornato');
      fine?.();
    } else {
      const id = nuovoId();
      await store.scrivi('attivita', id, { aggiunta: true, titolo: v.titolo.trim(), giorno: v.giorno, inizio, durata: v.durata, tipo: v.tipo, illustrazione: v.tipo === 'pasto' ? 'tavola' : 'torre-a-mare', descrizione: '', ...(v.nota ? { nota: v.nota } : {}) });
      dillo('Attività aggiunta', () => void store.elimina('attivita', id));
      chiudi();
    }
  };
  return (
    <form onSubmit={salva} class="modulo">
      <Campo e="Cosa si fa"><input required pattern=".*\S.*" title="Scrivi un nome" maxLength={80} value={v.titolo} onInput={(e) => m('titolo', e.currentTarget.value)} /></Campo>
      <Campo e="Giorno"><select value={v.giorno} onChange={(e) => m('giorno', e.currentTarget.value)}>{giorni.map((d) => <option value={d} key={d}>{giornoLungo(d)}</option>)}</select></Campo>
      <div class="due-colonne">
        <Campo e="Inizio"><input type="time" required value={v.inizio} onInput={(e) => m('inizio', e.currentTarget.value)} /></Campo>
        <Campo e="Durata"><select value={String(v.durata)} onChange={(e) => m('durata', Number(e.currentTarget.value))}>{[...new Set([15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, v.durata])].sort((a, b) => a - b).map((x) => <option value={x} key={x}>{durataTesto(x)}</option>)}</select></Campo>
      </div>
      {!voce && <Campo e="Tipo"><select value={v.tipo} onChange={(e) => m('tipo', e.currentTarget.value as TipoAttivita)}><option value="visita">Visita</option><option value="pasto">Pasto</option><option value="evento">Evento</option><option value="serata">Serata</option><option value="spostamento">Spostamento</option></select></Campo>}
      <Campo e="Nota"><textarea rows={2} maxLength={300} value={v.nota} onInput={(e) => m('nota', e.currentTarget.value)} /></Campo>
      <div class="foglio-azioni">{fine && <button type="button" class="btn" onClick={fine}>Annulla</button>}<button class="btn btn-primario">Salva</button></div>
    </form>
  );
}
