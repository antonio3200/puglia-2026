import { useEffect, useRef, useState } from 'preact/hooks';
import type { Casa as TCasa, Documento, InfoUtile, PersonaId, Prenotazione, Rec, VoceStorico } from '../../tipi';
import { formattaEuro } from '../../core';
import { invito, linkInvito } from '../invito';
import { AUTO, apri, chiudi, dillo, equipaggi, impostazioni, io, nomeAuto, nomeDi, nuovoId, numeroAuto, persone, programma, rec, sessione, scenario, statoRete, store, togli, uno, vai, viaggio, type Pagina } from '../stato';
import { carburantePrevisto, vociBudget, budgetPrevisto } from '../budget';
import { giornoLungo, mostraOra } from '../tempo';
import { elencoPrenotazioni } from '../prenotazioni';
import { comprimi, leggiQr, pagine } from '../file';
import { Campo, Esterno, Icona, Persone, Scelta, Testata, tel, useModulo, Vuoto, whatsapp } from '../pezzi';
import { attivaPush, CodicePersonale, GuidaInstalla, pushAttive } from './Avvio';
import { tema, cambiaTema } from '../tema';
import type { NomeIcona } from '../../design/icone';

export function Altro() {
  const docs = rec('documento').filter((d) => !d.dati.perSpesa).length, pren = elencoPrenotazioni().filter((p) => p.d.stato === 'da fare').length;
  const voci: [Pagina, NomeIcona, string, string][] = [
    ['biglietti', 'biglietto', 'Biglietti e documenti', docs ? `${docs} ${docs === 1 ? 'salvato' : 'salvati'}` : 'Foto, screenshot e PDF, anche senza rete'],
    ['prenotazioni', 'prenotazione', 'Prenotazioni', pren ? `${pren} ancora da fare` : 'Tutto sistemato'],
    ['auto', 'auto', 'Auto e bagagli', numeroAuto.value === 2 ? '2 auto, 6 persone' : '1 auto, 5 persone'],
    ['casa', 'casa', 'Casa', 'Indirizzo, Wi-Fi, lista della spesa'],
    ['info', 'info', 'Info utili', 'Numeri, farmacie, parcheggi, ZTL'],
    ['storico', 'storico', 'Chi ha cambiato cosa', 'Ogni modifica si può annullare'],
    ['giochi', 'stella', 'Campanile', 'Pescara contro Bari, da veri signori'],
    ['impostazioni', 'gruppo', 'Impostazioni', 'Fabiana, notifiche, tema, codice'],
  ];
  return <><Testata t="Altro" /><ul class="indice">{voci.map(([p, i, t, s]) => <li key={p}><a href={`#/${p}`}><Icona n={i} m={26} /><span><strong>{t}</strong><small>{s}</small></span><Icona n="avanti" m={18} /></a></li>)}</ul></>;
}

// ---------------- Biglietti
export function Biglietti() {
  const docs = rec('documento').filter((d) => !d.dati.perSpesa);
  const mostrati: [string, Rec<'documento'>[]][] = [['I tuoi, solo per te', docs.filter((d) => d.dati.visibilita === 'privato')], ['Del gruppo', docs.filter((d) => d.dati.visibilita === 'gruppo')]];
  return (
    <>
      <Testata indietro t="Biglietti e documenti" s="Restano sul telefono, si aprono anche senza rete" />
      <button class="btn btn-primario btn-largo" onClick={() => apri('Aggiungi un documento', <ModuloDocumento />)}><Icona n="piu" />Aggiungi</button>
      {!docs.length ? <Vuoto icona="biglietto" t="Nessun documento">Metti qui prenotazioni, biglietti e QR.</Vuoto> : mostrati.filter(([, l]) => l.length).map(([t, l]) => (
        <section class="sezione" key={t}><h2>{t}</h2><ul class="lista">{l.map((d) => (
          <li class="riga" key={d.id}><button class="riga-tutta" onClick={() => apri(d.dati.titolo, <VediDocumento d={d} />)}><Icona n={d.dati.testoQr ? 'qr' : d.dati.mime === 'application/pdf' ? 'file' : 'foto'} m={26} /><span class="riga-testo"><strong>{d.dati.titolo}</strong><small>{d.dati.visibilita === 'privato' ? 'Lo vedi solo tu' : `Di ${nomeDi(d.dati.persona)}`}{d.inAttesa ? ', da inviare' : ''}</small></span></button></li>
        ))}</ul></section>
      ))}
    </>
  );
}
function ModuloDocumento() {
  const [file, setFile] = useState<File>();
  const [titolo, setTitolo] = useState('');
  const [vis, setVis] = useState<Documento['visibilita']>('privato');
  const [attesa, setAttesa] = useState(false);
  const salva = async (e: Event) => {
    e.preventDefault();
    if (!file || attesa) return;
    if (!/^image\/|^application\/pdf$/.test(file.type)) { dillo('Solo foto, screenshot o PDF'); return; }
    if (file.type === 'application/pdf' && file.size > 10e6) { dillo('Il PDF supera i 10 MB'); return; }
    setAttesa(true);
    try {
      const f = await comprimi(file), qr = await leggiQr(f).catch(() => null);
      await store.caricaDocumento(f, { titolo: titolo.trim() || file.name.replace(/\.\w+$/, ''), persona: io.value, visibilita: vis, ...(qr ? { testoQr: qr.testo } : {}) });
      dillo(qr ? 'Salvato, QR riconosciuto' : 'Salvato'); chiudi();
    } catch (x) { dillo(x instanceof Error ? x.message : 'Non salvato, riprova'); setAttesa(false); }
  };
  return (
    <form class="modulo" onSubmit={salva}>
      <Campo e="Foto, screenshot o PDF"><input type="file" required accept="image/*,application/pdf" onChange={(e) => setFile(e.currentTarget.files?.[0])} /></Campo>
      <Campo e="Nome"><input maxLength={80} placeholder={file?.name ?? 'Prenotazione cena'} value={titolo} onInput={(e) => setTitolo(e.currentTarget.value)} /></Campo>
      <Scelta nome="Chi lo vede" valore={vis} cambia={setVis} voci={[['privato', 'Solo io'], ['gruppo', 'Tutto il gruppo']]} />
      <div class="foglio-azioni"><button class="btn btn-primario" disabled={!file || attesa}>{attesa ? 'Salvo' : 'Salva'}</button></div>
    </form>
  );
}
function VediDocumento({ d }: { d: Rec<'documento'> }) {
  const r = useRef<HTMLDivElement>(null);
  const [stato, setStato] = useState<'carico' | 'ok' | 'manca' | 'rotto'>('carico');
  const [pieno, setPieno] = useState(false);
  useEffect(() => {
    let vivo = true;
    void store.apriDocumento(d.id).then(async (b) => {
      if (!vivo) return;
      if (!b) return setStato('manca');
      const p = await pagine(b).catch(() => null);
      if (!p) return void (vivo && setStato('rotto'));
      if (!vivo || !r.current) return;
      r.current.replaceChildren(...p); setStato('ok');
    }).catch(() => vivo && setStato('manca'));
    return () => { vivo = false; };
  }, [d.id]);
  useEffect(() => { // schermo sempre acceso mentre si mostra il biglietto
    if (!pieno) return;
    let w: any; void (navigator as any).wakeLock?.request('screen').then((x: any) => { w = x; }).catch(() => {});
    return () => { void w?.release(); };
  }, [pieno]);
  return (
    <>
      {stato === 'carico' && <p>Apro il documento.</p>}
      {stato === 'manca' && <p class="avviso" data-tono="attenzione"><Icona n="offline" /><span>Non è ancora su questo telefono: serve la rete una volta.</span></p>}
      {stato === 'rotto' && <p class="avviso" data-tono="attenzione"><Icona n="avviso" /><span>Il file non si apre: caricalo di nuovo.</span></p>}
      <div class={`documento ${pieno ? 'documento-pieno' : ''}`} onClick={() => setPieno(!pieno)}><div ref={r} />{pieno && <span class="documento-aiuto">Alza la luminosità del telefono. Tocca per chiudere.</span>}</div>
      <div class="foglio-azioni">
        {(d.dati.persona === io.value) && <button class="btn" onClick={() => { void togli('documento', d.id, 'Documento eliminato'); chiudi(); }}><Icona n="cestino" />Elimina</button>}
        {d.dati.persona === io.value && <button class="btn" onClick={async () => { const v = d.dati.visibilita === 'privato' ? 'gruppo' : 'privato'; await store.scrivi('documento', d.id, { visibilita: v }); dillo(v === 'gruppo' ? 'Ora lo vede tutto il gruppo' : 'Ora lo vedi solo tu'); chiudi(); }}><Icona n="lucchetto" />{d.dati.visibilita === 'privato' ? 'Condividi' : 'Rendi privato'}</button>}
        <button class="btn btn-primario" disabled={stato !== 'ok'} onClick={() => setPieno(true)}><Icona n="qr" />Mostra</button>
      </div>
    </>
  );
}

// ---------------- Prenotazioni
const STATI: [Prenotazione['stato'], string][] = [['da fare', 'Da fare'], ['prenotato', 'Prenotato'], ['pieno', 'Pieno']];
export function Prenotazioni() {
  const l = elencoPrenotazioni();
  return (
    <>
      <Testata indietro t="Prenotazioni" s={`Per ${persone.value.length} persone`} />
      {!l.length && <Vuoto icona="prenotazione" t="Niente da prenotare" />}
      <ul class="prenotazioni">{l.map(({ id, d, voce, nota }) => {
        const luogo = viaggio.luoghi.find((x) => x.id === d.luogo);
        const cambia = (c: Partial<Prenotazione>) => void store.scrivi('prenotazione', id, { titolo: d.titolo, stato: d.stato, ...(d.luogo ? { luogo: d.luogo } : {}), ...(d.attivita ? { attivita: d.attivita } : {}), ...c });
        return (
          <li key={id} data-stato={d.stato}>
            <h2>{d.titolo}</h2>
            <p>{voce ? `${giornoLungo(voce.giorno)} alle ${mostraOra(voce.inizio)}, ` : ''}{d.persone ?? persone.value.length} persone{d.entro && d.stato === 'da fare' ? `. Entro ${giornoLungo(d.entro)}` : ''}</p>
            {nota && <p class="nota">{nota}</p>}
            <Scelta nome={`Stato di ${d.titolo}`} valore={d.stato} voci={STATI} cambia={(stato) => cambia({ stato })} />
            <Campo e="Se ne occupa"><select value={d.chi ?? ''} onChange={(e) => cambia({ chi: (e.currentTarget.value || null) as PersonaId })}><option value="">Nessuno ancora</option>{persone.value.map((p) => <option value={p} key={p}>{nomeDi(p)}</option>)}</select></Campo>
            <div class="fila azioni">{luogo?.telefono && <a class="btn btn-primario" href={tel(luogo.telefono)}><Icona n="telefono" />{luogo.telefono}</a>}{luogo?.sito && <Esterno class="btn" h={luogo.sito}><Icona n="sito" />Sito</Esterno>}{!voce && <button class="btn" onClick={() => void togli('prenotazione', id, 'Eliminata')}><Icona n="cestino" />Elimina</button>}</div>
            {d.stato === 'pieno' && voce && <button class="btn btn-quieto" onClick={() => { vai('itinerario'); }}>Scegli un'alternativa</button>}
          </li>
        );
      })}</ul>
      <button class="btn btn-largo" onClick={() => apri('Nuova prenotazione', <NuovaPrenotazione />)}><Icona n="piu" />Aggiungi</button>
    </>
  );
}
function NuovaPrenotazione() {
  const { v, m } = useModulo({ titolo: '', nota: '' });
  return <form class="modulo" onSubmit={async (e) => { e.preventDefault(); await store.scrivi('prenotazione', nuovoId(), { titolo: v.titolo.trim(), stato: 'da fare', ...(v.nota ? { nota: v.nota } : {}) }); chiudi(); }}><Campo e="Cosa prenotare"><input required pattern=".*\S.*" title="Scrivi un nome" maxLength={80} value={v.titolo} onInput={(e) => m('titolo', e.currentTarget.value)} /></Campo><Campo e="Nota"><input maxLength={200} value={v.nota} onInput={(e) => m('nota', e.currentTarget.value)} /></Campo><div class="foglio-azioni"><button class="btn btn-primario">Aggiungi</button></div></form>;
}

// ---------------- Auto e bagagli
export function Auto() {
  const [di, setDi] = useState<PersonaId | 'comune'>('comune');
  const [nuovo, setNuovo] = useState('');
  const e = equipaggi.value, c = carburantePrevisto();
  const lista = rec('bagaglio').filter((b) => b.dati.di === di);
  const consigli = (di === 'comune' ? viaggio.bagagliConsigliati.comune : viaggio.bagagliConsigliati.personale).filter((t) => !lista.some((b) => b.dati.testo === t));
  const sposta = (p: PersonaId) => {
    const b = e.b.includes(p) ? e.b.filter((x) => x !== p) : [...e.b, p], a = persone.value.filter((x) => !b.includes(x));
    if (a.length > 5 || b.length > 5 || !a.length || !b.length) { dillo('Ogni auto porta da 1 a 5 persone'); return; }
    void store.scrivi('impostazioni', 'impostazioni', { equipaggi: { a, b } });
  };
  return (
    <>
      <Testata indietro t="Auto e bagagli" />
      {(['a', 'b'] as const).slice(0, numeroAuto.value).map((k, i) => {
        const a = impostazioni.value.auto?.[k];
        const salva = (x: object) => void store.scrivi('impostazioni', 'impostazioni', { auto: { ...impostazioni.value.auto, [k]: { ...a, ...x } } });
        return (
          <section class="sezione" key={k}>
            <h2>{nomeAuto(k)}</h2>
            <p>{e[k].map(nomeDi).join(', ')}</p>
            {numeroAuto.value === 2 && <div class="fila" role="group" aria-label="Sposta persone">{e[k].map((p) => <button class="chip" key={p} onClick={() => sposta(p)}>{nomeDi(p)}<Icona n="scambia" m={16} /></button>)}</div>}
            <p>Carburante previsto: <b>{formattaEuro(c[i]!.centesimi)}</b>, circa {Math.round(c[i]!.litri)} litri per {viaggio.carburante.kmTotali} km.</p>
            <details class="altro-modulo"><summary>Modello, consumo e alimentazione</summary>
              <Campo e="Nome"><input maxLength={40} placeholder="Auto di chi" value={nomeAuto(k)} onChange={(x) => salva({ nome: x.currentTarget.value.trim() || undefined })} /></Campo>
              <Campo e="Litri ogni 100 km"><input type="number" inputMode="decimal" min="3" max="15" step="0.1" value={a?.consumo ?? AUTO[k].consumo} onChange={(x) => { const n = Number(x.currentTarget.value); if (n >= 3 && n <= 15) salva({ consumo: n }); }} /></Campo>
              <Campo e="Alimentazione"><select value={a?.alimentazione ?? 'benzina'} onChange={(x) => salva({ alimentazione: x.currentTarget.value })}><option value="benzina">Benzina</option><option value="diesel">Diesel</option><option value="gpl">GPL</option></select></Campo>
            </details>
          </section>
        );
      })}
      {scenario.value === 'cinque' && <p class="avviso" data-tono="attenzione"><Icona n="valigia" /><span>In cinque su un'auto le valigie rigide non entrano tutte: meglio borse morbide o zaini, e due trolley in tutto.</span></p>}
      <section class="sezione">
        <h2>Chi porta cosa</h2>
        <div class="fila" role="group" aria-label="Lista"><button class="chip" aria-pressed={di === 'comune'} onClick={() => setDi('comune')}>In comune</button><button class="chip" aria-pressed={di === io.value} onClick={() => setDi(io.value)}>La mia</button></div>
        <ul class="lista spunte">{lista.map((b) => <li class="riga" key={b.id} data-fatta={('fatto' in b.dati ? b.dati.fatto : (b.dati as any).preso) || undefined}><button class="accendi" role="checkbox" aria-checked={b.dati.fatto} aria-label={b.dati.testo} onClick={() => void store.scrivi('bagaglio', b.id, { fatto: !b.dati.fatto })} /><span class="riga-testo"><strong>{b.dati.testo}</strong></span>{di === 'comune' && <select aria-label={`Chi porta ${b.dati.testo}`} value={b.dati.portaChi ?? ''} onChange={(x) => void store.scrivi('bagaglio', b.id, { portaChi: (x.currentTarget.value || null) as PersonaId })}><option value="">Chi?</option>{persone.value.map((p) => <option value={p} key={p}>{nomeDi(p)}</option>)}</select>}<button class="btn-icona" aria-label={`Togli ${b.dati.testo}`} onClick={() => void togli('bagaglio', b.id, 'Tolto dalla lista')}><Icona n="chiudi" m={18} /></button></li>)}</ul>
        <form class="aggiungi" onSubmit={(x) => { x.preventDefault(); if (nuovo.trim()) void store.scrivi('bagaglio', nuovoId(), { testo: nuovo.trim(), di, fatto: false }); setNuovo(''); }}><input aria-label="Aggiungi alla lista" placeholder="Aggiungi" maxLength={80} value={nuovo} onInput={(x) => setNuovo(x.currentTarget.value)} /><button class="btn-icona" aria-label="Aggiungi"><Icona n="piu" /></button></form>
        {consigli.length > 0 && <><h3>Da non scordare</h3><div class="fila">{consigli.map((t) => <button class="chip" key={t} onClick={() => void store.scrivi('bagaglio', nuovoId(), { testo: t, di, fatto: false })}><Icona n="piu" m={16} />{t}</button>)}</div></>}
      </section>
      <section class="sezione"><h2>Quanto costerà</h2><ul class="lista">{vociBudget().map((v) => <li class="riga" key={v.titolo}><span class="riga-testo"><strong>{v.titolo}</strong>{(v.nota || v.stato === 'da confermare') && <small>{[v.nota?.replace(/\.$/, ''), v.stato === 'da confermare' ? 'stima' : ''].filter(Boolean).join(', ')}</small>}</span><b class="importo">{formattaEuro(v.centesimi)}</b></li>)}<li class="riga"><span class="riga-testo"><strong>In tutto, alloggio escluso</strong><small>{formattaEuro(Math.round(budgetPrevisto() / persone.value.length))} a testa</small></span><b class="importo">{formattaEuro(budgetPrevisto())}</b></li></ul></section>
    </>
  );
}

// ---------------- Casa
export function Casa() {
  const c = uno('casa', 'casa')?.dati ?? {}, [nuovo, setNuovo] = useState('');
  const sp = rec('voceSpesa'), luogo = viaggio.luoghi.find((l) => l.tipo === 'casa');
  const voci: [string, string | undefined][] = [['Indirizzo', c.indirizzo], ['Come si entra', c.accesso], ['Wi-Fi', c.wifiNome], ['Password Wi-Fi', c.wifiPassword], ['Check-in', c.checkin && `dalle ${c.checkin}`], ['Check-out', c.checkout && `entro le ${c.checkout}`], ['Regole', c.regole]];
  const piene = voci.filter(([, v]) => v);
  return (
    <>
      <Testata indietro t={c.nome ?? 'La casa'} s="Vicino a Torre a Mare, due notti" />
      {!c.indirizzo && <p class="avviso" data-tono="attenzione"><Icona n="avviso" /><span>Manca l'indirizzo esatto. Per ora la mappa usa Bari-San Giorgio, posizione approssimativa. Ce l'ha chi ha prenotato.</span></p>}
      {scenario.value === 'sei' && <p class="avviso" data-tono="attenzione"><Icona n="persona" /><span>La prenotazione è per 5: con Fabiana va aggiunto il sesto ospite, prima di partire.</span></p>}
      <section class="sezione"><dl class="fatti">{piene.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}<button class="btn-icona" aria-label={`Copia ${k}`} onClick={() => { void navigator.clipboard?.writeText(v!); dillo('Copiato'); }}><Icona n="copia" m={18} /></button></dd></div>)}</dl>
        <div class="fila azioni"><Esterno class="btn btn-primario" h={c.indirizzo ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(c.indirizzo)}` : luogo?.mappe ?? '#'}><Icona n="naviga" />Portami a casa</Esterno><button class="btn" onClick={() => apri('Dati della casa', <ModuloCasa c={c} />)}><Icona n="modifica" />{piene.length ? 'Modifica' : 'Inserisci i dati'}</button>{c.telefonoHost && <a class="btn" href={tel(c.telefonoHost)}><Icona n="telefono" />Host</a>}{c.link && <Esterno class="btn" h={c.link}><Icona n="sito" />Annuncio</Esterno>}</div>
      </section>
      <section class="sezione"><h2>Lista della spesa</h2>
        <ul class="lista spunte">{[...sp].sort((a, b) => Number(a.dati.preso) - Number(b.dati.preso)).map((b) => <li class="riga" key={b.id} data-fatta={('fatto' in b.dati ? b.dati.fatto : (b.dati as any).preso) || undefined}><button class="accendi" role="checkbox" aria-checked={b.dati.preso} aria-label={b.dati.testo} onClick={() => void store.scrivi('voceSpesa', b.id, { preso: !b.dati.preso, chi: io.value })} /><span class="riga-testo"><strong>{b.dati.testo}</strong></span><button class="btn-icona" aria-label={`Togli ${b.dati.testo}`} onClick={() => void togli('voceSpesa', b.id, 'Tolto dalla lista')}><Icona n="chiudi" m={18} /></button></li>)}</ul>
        <form class="aggiungi" onSubmit={(x) => { x.preventDefault(); if (nuovo.trim()) void store.scrivi('voceSpesa', nuovoId(), { testo: nuovo.trim(), preso: false }); setNuovo(''); }}><input aria-label="Aggiungi alla spesa" placeholder="Taralli, olive, vino" maxLength={80} value={nuovo} onInput={(x) => setNuovo(x.currentTarget.value)} /><button class="btn-icona" aria-label="Aggiungi"><Icona n="piu" /></button></form>
        {viaggio.luoghi.filter((l) => l.tipo === 'spesa').map((l) => <p key={l.id} class="piccolo"><Esterno h={l.mappe}>{l.nome}</Esterno>, {l.indirizzo ?? l.citta}</p>)}
      </section>
      <section class="sezione"><h2>Serate in casa</h2>{viaggio.giorni.slice(0, 2).map((g) => <div key={g.data}><h3>{g.serataInCasa.titolo}</h3><ul class="punti">{g.serataInCasa.idee.map((x) => <li key={x}>{x}</li>)}</ul></div>)}</section>
    </>
  );
}
function ModuloCasa({ c }: { c: TCasa }) {
  const { v, m } = useModulo<TCasa>({ ...c });
  const campi: [keyof TCasa, string, ('time' | 'tel' | 'url')?][] = [['nome', 'Nome'], ['indirizzo', 'Indirizzo'], ['accesso', 'Come si entra, codici'], ['wifiNome', 'Nome Wi-Fi'], ['wifiPassword', 'Password Wi-Fi'], ['checkin', 'Check-in dalle', 'time'], ['checkout', 'Check-out entro', 'time'], ['telefonoHost', 'Telefono host', 'tel'], ['link', 'Link annuncio', 'url'], ['regole', 'Regole']];
  return <form class="modulo" onSubmit={async (e) => { e.preventDefault(); const diff = Object.fromEntries(campi.map(([k]) => [k, v[k]?.trim() || null]).filter(([k, x]) => x !== (c[k as keyof TCasa] ?? null))); if (Object.keys(diff).length) await store.scrivi('casa', 'casa', diff as Partial<TCasa>); dillo('Dati della casa salvati'); chiudi(); }}>
    <p class="piccolo">Questi dati li vede solo il gruppo, non sono nel sito pubblico.</p>
    {campi.map(([k, t, tipo]) => <Campo e={t} key={k}><input {...({ type: tipo ?? 'text' } as { type: 'text' })} maxLength={400} value={v[k] ?? ''} onInput={(e) => m(k, e.currentTarget.value)} /></Campo>)}
    <div class="foglio-azioni"><button class="btn btn-primario">Salva</button></div></form>;
}

// ---------------- Info
const CATINFO: [InfoUtile['categoria'], string][] = [['emergenza', 'Emergenze'], ['sanita', 'Se state male'], ['farmacia', 'Farmacie'], ['ztl', 'ZTL'], ['parcheggio', 'Parcheggi'], ['carburante', 'Distributori'], ['vestiti', 'Cosa mettersi']];
export function Info() {
  return <><Testata indietro t="Info utili" />{CATINFO.map(([k, t]) => { const l = viaggio.info.filter((i) => i.categoria === k); return l.length ? <section class="sezione" key={k}><h2>{t}</h2>{l.map((i) => <div class="info" key={i.id}>{l.length > 1 || !['emergenza', 'vestiti', 'carburante'].includes(k) ? <h3>{i.titolo}</h3> : null}<p>{i.testo}{i.stato === 'da confermare' && <em> Da confermare.</em>}</p><div class="fila azioni">{i.telefono && <a class="btn" href={tel(i.telefono)}><Icona n="telefono" />{i.telefono}</a>}{i.link && <Esterno class="btn btn-quieto" h={i.link}>Apri</Esterno>}</div></div>)}</section> : null; })}</>;
}

// ---------------- Storico
const NOMI: Record<string, string> = { attivita: 'programma', spesa: 'spesa', rimborso: 'rimborso', voto: 'voto', prenotazione: 'prenotazione', bagaglio: 'bagagli', voceSpesa: 'lista della spesa', casa: 'casa', impostazioni: 'impostazioni', profilo: 'profilo', documento: 'documento' };
export function Storico() {
  const [l, setL] = useState<VoceStorico[]>();
  const agg = () => void store.storico().then(setL).catch(() => setL([]));
  useEffect(agg, [statoRete.value.ultimoAggiornamento]);
  const nome = (v: VoceStorico) => { const d: any = store.uno(v.tipo, v.id)?.dati; return v.tipo === 'attivita' ? programma.value.find((x) => x.id === v.id)?.titolo ?? d?.titolo : d?.titolo ?? d?.testo ?? ''; };
  return <><Testata indietro t="Chi ha cambiato cosa" />{!l ? <p>Carico.</p> : !l.length ? <Vuoto icona="storico" t="Ancora nessuna modifica" /> : <ul class="lista">{l.slice(0, 80).map((v) => <li class="riga" key={v.op}><span class="riga-testo"><strong>{nomeDi(v.autore)} ha {v.azione} {nome(v) ? `"${nome(v)}"` : ''}</strong><small>{NOMI[v.tipo]}, {new Date(v.quando).toLocaleString('it-IT', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</small></span>{v.annullata ? <small>annullata</small> : <button class="btn" onClick={async () => { try { await store.annulla(v.op); dillo('Modifica annullata'); agg(); } catch (e) { dillo(e instanceof Error ? e.message : 'Non riesco ad annullare'); } }}>Annulla</button>}</li>)}</ul>}</>;
}

// ---------------- Impostazioni
export function ImpostazioniVista() {
  const sei = scenario.value === 'sei', prof = uno('profilo', io.value)?.dati;
  const [t, setT] = useState(prof?.telefono ?? '');
  const [codW, setCodW] = useState('');
  const [mio, setMio] = useState<string>();
  return (
    <>
      <Testata indietro t="Impostazioni" s={`Sei ${nomeDi(sessione.value?.persona ?? io.value)}`} />
      <section class="sezione"><div class="riga"><span class="riga-testo"><strong>Viene anche Fabiana</strong><small>{sei ? '6 persone, 2 auto' : '5 persone, 1 auto'}</small></span><button role="switch" class="interruttore" aria-checked={sei} aria-label="Viene anche Fabiana" onClick={async () => { await store.scrivi('impostazioni', 'impostazioni', { scenario: sei ? 'cinque' : 'sei' }); dillo(sei ? 'Ora siete in 5' : 'Ora siete in 6, controllate le prenotazioni', () => void store.scrivi('impostazioni', 'impostazioni', { scenario: sei ? 'sei' : 'cinque' })); }} /></div>
        <p class="piccolo">Cambia coperti, auto, stime e persone proposte nelle nuove spese. Le spese già inserite restano come sono.</p></section>
      <section class="sezione"><h2>Notifiche</h2>
        <div class="riga"><span class="riga-testo"><strong>Sul telefono</strong><small>30 minuti prima e quando cambia il programma</small></span><button role="switch" class="interruttore" aria-checked={pushAttive.value} aria-label="Notifiche sul telefono" onClick={async () => { if (pushAttive.value) { await store.disattivaPush(); localStorage.removeItem('puglia-push'); pushAttive.value = false; dillo('Notifiche spente'); } else await attivaPush(); }} /></div>
        {pushAttive.value && <button class="btn btn-quieto" onClick={async () => { try { await (store as any).notificaDiProva(); dillo('Chiudi l\'app: arriva entro un minuto'); } catch { dillo('Prova non inviata, serve la rete'); } }}><Icona n="campanella" />Mandami una prova</button>}
        <p class="piccolo">Calendario: dall'itinerario scarichi il file con i promemoria. WhatsApp: ogni attività ha un messaggio già scritto, lo invii tu.</p></section>
      <section class="sezione"><h2>Aspetto</h2><Scelta nome="Tema" valore={tema.value} voci={[['auto', 'Automatico'], ['giorno', 'Giorno'], ['notte', 'Notte']]} cambia={cambiaTema} /></section>
      <section class="sezione"><h2>Il tuo numero</h2><form class="aggiungi" onSubmit={async (e) => { e.preventDefault(); await store.scrivi('profilo', io.value, { telefono: t.trim() || (null as never) }); dillo('Salvato'); }}><input type="tel" aria-label="Il tuo numero di telefono" placeholder="Per i messaggi WhatsApp" value={t} onInput={(e) => setT(e.currentTarget.value)} /><button class="btn">Salva</button></form><p class="piccolo">Lo vede solo il gruppo.</p></section>
      {store.modalita === 'condivisa' && <section class="sezione"><h2>Altro telefono</h2><p>Per usare il tuo nome anche altrove serve il codice personale.</p><button class="btn" onClick={() => { const c = (store as any).codicePersonale?.(); if (c) apri('Il tuo codice personale', <CodicePersonale c={c} />); else dillo('Codice non disponibile su questo telefono'); }}><Icona n="chiave" />Mostra il codice</button></section>}
      {store.modalita === 'condivisa' && <section class="sezione"><h2>Widget sulla schermata Home</h2><p>Facoltativo, serve un'app gratuita di appoggio.</p><div class="fila azioni"><button class="btn" onClick={async () => { try { setCodW(await store.creaCodiceWidget()); } catch { dillo('Serve la rete'); } }}><Icona n="chiave" />Crea il mio codice</button><button class="btn" onClick={async () => { try { await store.revocaCodiceWidget(); setCodW(''); dillo('Codice revocato'); } catch { dillo('Serve la rete'); } }}>Revoca</button></div>{codW && <IstruzioniWidget c={codW} />}</section>}
      <section class="sezione"><h2>App</h2><div class="fila azioni"><button class="btn" onClick={() => { void navigator.clipboard?.writeText(linkInvito()); dillo('Link copiato: mandalo solo a chi viene'); }}><Icona n="copia" />Copia il link per il gruppo</button><button class="btn" onClick={() => apri('Metti l\'app sul telefono', <GuidaInstalla />)}><Icona n="scarica" />Come si installa</button><button class="btn" onClick={() => apri('Esci', <Esci />)}>Esci</button><button class="btn" onClick={() => apri('Elimina tutti i dati', <EliminaTutto />)}><Icona n="cestino" />Elimina i dati del viaggio</button></div></section>
    </>
  );
}
import { formulaKwgt, scriptWidget } from '../widget-script';
function IstruzioniWidget({ c }: { c: string }) {
  return <div class="istruzioni"><h3>iPhone, con Scriptable</h3><ol><li>Installa Scriptable dall'App Store.</li><li>Copia lo script qui sotto.</li><li>In Scriptable tocca + e incolla.</li><li>Tieni premuta la schermata Home, aggiungi il widget Scriptable.</li><li>Tieni premuto il widget, Modifica, e scegli lo script.</li></ol><button class="btn btn-primario" onClick={() => { void navigator.clipboard?.writeText(scriptWidget(c)); dillo('Script copiato'); }}><Icona n="copia" />Copia lo script</button><h3>Android, con KWGT</h3><ol><li>Installa KWGT, basta la versione gratuita.</li><li>Aggiungi alla schermata Home un widget KWGT vuoto e toccalo.</li><li>Crea da zero, tocca + e scegli Testo.</li><li>Nel campo Testo incolla la formula copiata qui sotto.</li><li>Salva con l'icona in alto.</li></ol><button class="btn" onClick={() => { void navigator.clipboard?.writeText(formulaKwgt(c)); dillo('Formula copiata'); }}><Icona n="copia" />Copia la formula</button><p class="piccolo">Il codice è già dentro script e formula e mostra solo i tuoi dati. Il telefono decide quando aggiornare: può essere in ritardo di vari minuti.</p></div>;
}
function Esci() { return <><p>Su questo telefono spariscono dati e biglietti salvati. Per rientrare con il tuo nome serve il codice personale{store.codicePersonale() ? <>: <strong>{store.codicePersonale()}</strong></> : null}.</p>{statoRete.value.inCoda > 0 && <p class="avviso" data-tono="attenzione"><Icona n="avviso" /><span>Hai {statoRete.value.inCoda} modifiche non ancora inviate: uscendo si perdono.</span></p>}<div class="foglio-azioni"><button class="btn" onClick={chiudi}>Resto</button><button class="btn btn-primario" onClick={async () => { await store.esci({ perdiModifiche: true }); chiudi(); vai('oggi'); }}>Esci</button></div></>; }
function EliminaTutto() {
  const [c, setC] = useState('');
  return <form class="modulo" onSubmit={async (e) => { e.preventDefault(); try { await store.eliminaTutto(invito()); dillo('Dati eliminati per tutti'); chiudi(); } catch (x) { dillo(x instanceof Error ? x.message : 'Non eliminato'); } }}><p>Cancella spese, biglietti, casa e modifiche per tutto il gruppo. Non si può annullare: prima esporta le spese in CSV.</p><Campo e="Scrivi ELIMINA per confermare"><input required autocomplete="off" pattern="\s*[Ee][Ll][Ii][Mm][Ii][Nn][Aa]\s*" title="Scrivi ELIMINA" value={c} onInput={(e) => setC(e.currentTarget.value)} /></Campo><div class="foglio-azioni"><button type="button" class="btn" onClick={chiudi}>Annulla</button><button class="btn btn-primario">Elimina per tutti</button></div></form>;
}
