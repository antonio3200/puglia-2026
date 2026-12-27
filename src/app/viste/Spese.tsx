import { useRef, useState } from 'preact/hooks';
import type { CategoriaSpesa, PersonaId, Rec, Rimborso, Spesa } from '../../tipi';
import { bonifici, csvSpese, dividiInParti, erroreDivisione, formattaEuro, leggiEuro, quote, riepilogo, saldi } from '../../core';
import { apri, chiudi, dillo, equipaggi, giorni, io, nomeAuto, nomeDi, nuovoId, numeroAuto, oggi, persone, rec, scenario, store, togli, viaggio } from '../stato';
import { giornoLungo } from '../tempo';
import { scaricaFile } from '../calendario';
import { budgetPrevisto } from '../budget';
import type { NomeIcona } from '../../design/icone';
import { Campo, Esterno, Euro, Icona, Scelta, Testata, Tondo, useModulo, Vuoto, whatsapp } from '../pezzi';
import { comprimi } from '../file';

export const CATEGORIE: [CategoriaSpesa, string][] = [['cibo', 'Cibo'], ['spesa', 'Market'], ['carburante', 'Carburante'], ['pedaggi', 'Pedaggi'], ['parcheggi', 'Parcheggi'], ['ingressi', 'Ingressi'], ['casa', 'Casa'], ['altro', 'Altro']];
const nomeCat = (c: CategoriaSpesa) => CATEGORIE.find(([k]) => k === c)?.[1] ?? c;
const ICONE: Record<CategoriaSpesa, NomeIcona> = { cibo: 'ristorante', spesa: 'prenotazione', carburante: 'carburante', pedaggi: 'auto', parcheggi: 'parcheggio', ingressi: 'biglietto', casa: 'casa', altro: 'altro' };
/** I motivi più probabili per tipo: un tocco e il perché è scritto */
const motivi = (c: CategoriaSpesa): string[] => ({
  cibo: ['Colazione', 'Pranzo', 'Caffè', 'Panzerotti', 'Focaccia', 'Cena'], spesa: ['Spesa per la casa', 'Acqua e viaggio', 'Colazione in casa'],
  carburante: [`Pieno ${nomeAuto('a')}`, `Pieno ${nomeAuto('b')}`], pedaggi: ['Autostrada andata', 'Autostrada ritorno'], parcheggi: ['Parcheggio Barletta', 'Parcheggio Trani', 'Parcheggio Polignano', 'Parcheggio Bari'],
  ingressi: ['Castello', 'Museo', 'Trullo Sovrano'], casa: ['Saldo della casa', 'Tassa di soggiorno'], altro: ['Regalo', 'Farmacia', 'Mancia'],
}[c]);

/** Le persone come archi: chi è scelto si accende. Sotto, quanto gli tocca. */
function Archi({ tra, scelte, tocca, nome, sotto }: { tra: PersonaId[]; scelte: PersonaId[]; tocca: (p: PersonaId) => void; nome: string; sotto?: (p: PersonaId) => string | undefined }) {
  return <div class="archi" role="group" aria-label={nome}>{tra.map((p) => <button type="button" key={p} aria-pressed={scelte.includes(p)} onClick={() => tocca(p)}><Tondo p={p} /><span>{nomeDi(p)}</span>{sotto && <small>{sotto(p) ?? 'niente'}</small>}</button>)}</div>;
}

/** Il saldo di una persona, spesa per spesa: così nessuno deve fidarsi */
function ComeCiSiArriva({ p }: { p: PersonaId }) {
  const spese = rec('spesa').filter((x) => !erroreDivisione(x.dati) && (x.dati.pagatoDa === p || x.dati.partecipanti.includes(p))), rimborsi = rec('rimborso').filter((x) => x.dati.da === p || x.dati.a === p);
  const sua = (x: Rec<'spesa'>) => quote(x.dati)[p] ?? 0, s = saldi(rec('spesa'), rec('rimborso'))[p];
  const pagato = spese.reduce((t, x) => t + (x.dati.pagatoDa === p ? x.dati.centesimi : 0), 0), parte = spese.reduce((t, x) => t + sua(x), 0), rim = rimborsi.reduce((t, x) => t + (x.dati.da === p ? x.dati.centesimi : -x.dati.centesimi), 0);
  return (
    <>
      <dl class="conto"><div><dt>Ha pagato</dt><dd>{formattaEuro(pagato)}</dd></div><div><dt>La sua parte</dt><dd>-{formattaEuro(parte)}</dd></div>{rim !== 0 && <div><dt>Rimborsi</dt><dd>{rim > 0 ? '' : '-'}{formattaEuro(Math.abs(rim))}</dd></div>}
        <div class="conto-totale"><dt>{s > 0 ? 'Deve ricevere' : s < 0 ? 'Deve dare' : 'In pari'}</dt><dd class={s > 0 ? 'positivo' : s < 0 ? 'negativo' : ''}>{formattaEuro(Math.abs(s))}</dd></div></dl>
      {spese.length > 0 && <ul class="lista">{spese.map((x) => <li class="riga" key={x.id}><span class="riga-testo"><strong>{x.dati.titolo}</strong><small>{x.dati.pagatoDa === p ? `Ha pagato ${formattaEuro(x.dati.centesimi)}` : `Ha pagato ${nomeDi(x.dati.pagatoDa)}`}, diviso in {x.dati.partecipanti.length}</small></span><b class="importo">{formattaEuro(sua(x))}</b></li>)}</ul>}
    </>
  );
}

let ultimoSaldo = 0;
/** Lo stesso debito ha sempre lo stesso id: segnato da due telefoni, o con un doppio tocco, vale una volta sola */
async function salda(b: { da: PersonaId; a: PersonaId; centesimi: number }) {
  if (Date.now() - ultimoSaldo < 700) return;
  ultimoSaldo = Date.now();
  const presenti = new Set(rec('rimborso').map((x) => x.id)); // il primo numero libero: mai quello di un rimborso ancora valido
  let n = 0;
  const nome = () => `saldo-${b.da}-${b.a}-${b.centesimi}-${n}`;
  while (presenti.has(nome())) n++;
  const id = nome();
  await store.ripristina('rimborso', id).catch(() => {}); // esiste già solo se era stato annullato
  await store.scrivi('rimborso', id, { ...b, data: oggi.value.data });
  dillo('Segnato come saldato', () => void store.elimina('rimborso', id));
}

export function Spese() {
  const spese = rec('spesa'), rimborsi = rec('rimborso');
  const s = saldi(spese, rimborsi), da = bonifici(s);
  const r = riepilogo(io.value, spese, rimborsi, persone.value);
  const coinvolti = viaggio.persone.map((p) => p.id).filter((p) => persone.value.includes(p) || (s[p] ?? 0) !== 0);
  const pagato = (p: PersonaId) => spese.reduce((t, x) => t + (x.dati.pagatoDa === p ? x.dati.centesimi : 0), 0);
  const max = Math.max(...coinvolti.map(pagato));
  const sceicco = max > 0 && coinvolti.filter((p) => pagato(p) === max).length === 1 ? coinvolti.find((p) => pagato(p) === max) : undefined;
  const previsto = budgetPrevisto();
  const scala = Math.max(1, ...coinvolti.map((p) => Math.abs(s[p] ?? 0)));
  const perTipo = CATEGORIE.map(([k]) => [k, spese.reduce((t, x) => t + (x.dati.categoria === k ? x.dati.centesimi : 0), 0)] as const).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]);
  const perData = [...new Set(spese.map((x) => x.dati.data))].sort().reverse();
  return (
    <>
      <Testata t="Spese" s={r.totale ? <>In tutto <b><Euro c={r.totale} /></b>, <Euro c={r.media} /> in media a testa</> : 'Chi paga segna qui, i conti si fanno da soli'} />
      <button class="btn btn-primario btn-pollice" onClick={() => apri('Nuova spesa', <ModuloSpesa />)}><Icona n="piu" />Spesa</button>
      {!spese.length ? <Vuoto icona="euro" t="Ancora nessuna spesa">La prima di solito è il caffè in autostrada.</Vuoto> : (
        <>
          <section class="sezione">
            <h2>Come siamo messi</h2>
            <ul class="saldi">
              {coinvolti.map((p) => { const x = s[p] ?? 0; return (
                <li key={p}><button class="saldo" onClick={() => apri(`Il conto di ${nomeDi(p)}`, <ComeCiSiArriva p={p} />)}>
                  <Tondo p={p} />
                  <span class="riga-testo"><strong>{nomeDi(p)}</strong><small>{p === sceicco ? 'Sceicco dell\'Adriatico, ' : pagato(p) === 0 && spese.length >= 4 ? 'Braccino corto, ' : ''}ha pagato {formattaEuro(pagato(p))}</small></span>
                  <span class={`saldo-cifra ${x > 0 ? 'positivo' : x < 0 ? 'negativo' : ''}`}><small>{x > 0 ? 'riceve' : x < 0 ? 'deve' : 'in pari'}</small><Euro c={Math.abs(x)} /></span>
                  <span class="saldo-asta" aria-hidden="true" style={{ '--quota': x / scala } as never} />
                </button></li>); })}
            </ul>
          </section>
          <section class="sezione">
            <h2>{da.length ? `Per pareggiare ${da.length === 1 ? 'basta 1 bonifico' : `bastano ${da.length} bonifici`}` : 'Siete tutti in pari'}</h2>
            <ul class="lista">
              {da.map((b) => (
                <li class="riga" key={b.da + b.a}>
                  <span class="riga-testo"><strong>{nomeDi(b.da)} a {nomeDi(b.a)}</strong><small>{formattaEuro(b.centesimi)}</small></span>
                  <Esterno class="btn-icona" aria-label={`Scrivi a ${nomeDi(b.da)}`} h={whatsapp(`Ciao ${nomeDi(b.da)}, per pareggiare i conti della Puglia mancano ${formattaEuro(b.centesimi)} a ${nomeDi(b.a)}.`, store.uno('profilo', b.da)?.dati.telefono)}><Icona n="whatsapp-messaggio" /></Esterno>
                  <button class="btn" onClick={() => void salda(b)}>Saldato</button>
                </li>
              ))}
            </ul>
          </section>
          {previsto > 0 && <section class="sezione"><h2>Previsto e speso</h2><p>Previsti circa <b>{formattaEuro(previsto)}</b> in {persone.value.length}, spesi <b><Euro c={r.totale} /></b>.</p><div class="avanza"><i style={{ transform: `scaleX(${Math.min(1, r.totale / previsto)})` }} /></div></section>}
          <section class="sezione">
            <h2>Dove sono finiti</h2>
            <ul class="tipi-spesa">{perTipo.map(([k, c]) => <li key={k}><Icona n={ICONE[k]} /><span>{nomeCat(k)}</span><b class="importo">{formattaEuro(c)}</b><i style={{ transform: `scaleX(${c / perTipo[0]![1]})` }} /></li>)}</ul>
          </section>
          <section class="sezione">
            <h2>Tutte le spese</h2>
            {perData.map((d) => (
              <div key={d}>
                <h3>{giornoLungo(d)}</h3>
                <ul class="lista">
                  {spese.filter((x) => x.dati.data === d).map((x) => (
                    <li class="riga" key={x.id}><button class="riga-tutta" onClick={() => apri(x.dati.titolo, <DettaglioSpesa r={x} />)}>
                      <Icona n={ICONE[x.dati.categoria] ?? 'euro'} />
                      <span class="riga-testo"><strong>{x.dati.titolo}</strong><small>Ha pagato {nomeDi(x.dati.pagatoDa)}, {nomeCat(x.dati.categoria).toLowerCase()}{x.dati.partecipanti.length < persone.value.length ? `, diviso in ${x.dati.partecipanti.length}` : ''}{x.inAttesa ? ', da inviare' : ''}</small></span>
                      <b class="importo">{formattaEuro(x.dati.centesimi)}</b></button></li>
                  ))}
                </ul>
              </div>
            ))}
            {rimborsi.length > 0 && <><h3>Rimborsi</h3><ul class="lista">{rimborsi.map((x) => <li class="riga" key={x.id}><span class="riga-testo"><strong>{nomeDi(x.dati.da)} a {nomeDi(x.dati.a)}</strong><small>{formattaEuro(x.dati.centesimi)}</small></span><button class="btn-icona" aria-label="Togli rimborso" onClick={() => void togli('rimborso', x.id, 'Rimborso tolto')}><Icona n="cestino" /></button></li>)}</ul></>}
            <button class="btn btn-quieto" onClick={() => scaricaFile(csvSpese(spese, rimborsi, Object.fromEntries(viaggio.persone.map((p) => [p.id, p.nome])) as Record<PersonaId, string>), 'spese-puglia.csv', 'text/csv')}><Icona n="scarica" />Esporta in CSV</button>
          </section>
        </>
      )}
    </>
  );
}

function DettaglioSpesa({ r }: { r: Rec<'spesa'> }) {
  const s = r.dati, q = quote(s);
  const [foto, setFoto] = useState<string>();
  return (
    <>
      <p class="importo-grande">{formattaEuro(s.centesimi)}</p>
      <p>Ha pagato {nomeDi(s.pagatoDa)}, {giornoLungo(s.data)}. {nomeCat(s.categoria)}.</p>
      <ul class="lista">{(Object.entries(q) as [PersonaId, number][]).map(([p, c]) => <li class="riga" key={p}><span class="riga-testo"><strong>{nomeDi(p)}</strong></span><b class="importo">{formattaEuro(c)}</b></li>)}</ul>
      {s.nota && <p class="nota">{s.nota}</p>}
      {s.scontrino && (foto ? <img class="scontrino" src={foto} alt="Scontrino" /> : <button class="btn" onClick={async () => { const b = await store.apriDocumento(s.scontrino!); if (b) setFoto(URL.createObjectURL(b)); else dillo('Scontrino non ancora scaricato: serve la rete'); }}><Icona n="foto" />Vedi scontrino</button>)}
      <p class="piccolo">Inserita da {nomeDi(r.autore)}</p>
      <div class="foglio-azioni"><button class="btn" onClick={() => { void togli('spesa', r.id, 'Spesa eliminata'); chiudi(); }}><Icona n="cestino" />Elimina</button><button class="btn btn-primario" onClick={() => apri('Modifica spesa', <ModuloSpesa r={r} />)}><Icona n="modifica" />Modifica</button></div>
    </>
  );
}

const testoEuro = (c: number) => (c / 100).toFixed(2).replace('.', ',');

type Modo = 'uguale' | 'parti' | 'importi';
export function ModuloSpesa({ r }: { r?: Rec<'spesa'> }) {
  const d = r?.dati;
  const { v, m, set } = useModulo({
    importo: d ? testoEuro(d.centesimi) : '', titolo: d?.titolo ?? '', categoria: (d?.categoria ?? 'cibo') as CategoriaSpesa,
    pagatoDa: d?.pagatoDa ?? io.value, partecipanti: d?.partecipanti ?? [...persone.value], modo: (d?.divisione === 'personalizzata' ? 'importi' : 'uguale') as Modo,
    quote: Object.fromEntries(Object.entries(d?.quote ?? {}).map(([k, c]) => [k, testoEuro(c!)])) as Record<string, string>, parti: {} as Partial<Record<PersonaId, number>>,
    data: d?.data ?? oggi.value.data, nota: d?.nota ?? '', scontrino: d?.scontrino,
  });
  const inviata = useRef(false);
  const id = useRef(r?.id ?? nuovoId());
  const tra = viaggio.persone.map((p) => p.id).filter((p) => persone.value.includes(p) || p === v.pagatoDa || v.partecipanti.includes(p));
  const cent = leggiEuro(v.importo);
  const parteDi = (p: PersonaId) => v.parti[p] ?? 1;
  /** Quanto tocca a ciascuno, in centesimi, con la divisione scelta */
  const divisa = (): Partial<Record<PersonaId, number>> => {
    if (!v.partecipanti.length) return {};
    if (v.modo === 'importi') return Object.fromEntries(v.partecipanti.map((p) => [p, leggiEuro(v.quote[p] || '0') ?? 0]));
    return cent && cent > 0 ? dividiInParti(cent, Object.fromEntries(v.partecipanti.map((p) => [p, v.modo === 'parti' ? parteDi(p) : 1]))) : {};
  };
  const ora = divisa(), manca = (cent ?? 0) - Object.values(ora).reduce((t, c) => t + c!, 0);
  const errore = v.importo && (cent == null || cent <= 0) ? 'Importo non valido' : !v.partecipanti.length ? 'Scegli almeno una persona' : v.modo === 'importi' && cent && manca !== 0 ? (manca > 0 ? `Mancano ${formattaEuro(manca)} da assegnare` : `${formattaEuro(-manca)} di troppo`) : null;
  const tocca = (p: PersonaId) => m('partecipanti', v.partecipanti.includes(p) ? v.partecipanti.filter((x) => x !== p) : tra.filter((x) => x === p || v.partecipanti.includes(x)));
  const stessi = (a: PersonaId[]) => a.length === v.partecipanti.length && a.every((p) => v.partecipanti.includes(p));
  const gruppi: [string, PersonaId[]][] = [['Tutti', persone.value], ...(numeroAuto.value === 2 ? [[nomeAuto('a'), equipaggi.value.a], [nomeAuto('b'), equipaggi.value.b]] as [string, PersonaId[]][] : [])];
  const importi = Object.values(ora) as number[], pari = importi.length > 0 && Math.max(...importi) - Math.min(...importi) <= 1;
  const suoi = cent ? cent - (ora[v.pagatoDa] ?? 0) : 0;
  const salva = async (e: Event) => {
    e.preventDefault();
    if (errore || !cent || inviata.current) return; // un doppio tocco non crea due spese
    inviata.current = true;
    const s: Spesa = {
      titolo: v.titolo.trim() || nomeCat(v.categoria), centesimi: cent, categoria: v.categoria, pagatoDa: v.pagatoDa, divisione: v.modo === 'uguale' ? 'uguale' : 'personalizzata', partecipanti: v.partecipanti, data: v.data,
      quote: v.modo === 'uguale' ? (null as never) : ora,
      nota: v.nota.trim() || (null as never), scontrino: v.scontrino ?? (null as never),
    };
    try {
      await store.scrivi('spesa', id.current, s);
      dillo(r ? 'Spesa aggiornata' : `Segnati ${formattaEuro(cent)}`, r ? undefined : () => void store.elimina('spesa', id.current));
      chiudi();
    } catch (x) { inviata.current = false; dillo(x instanceof Error ? x.message : 'Non salvata, riprova'); }
  };
  return (
    <form class="modulo modulo-spesa" onSubmit={salva}>
      <label class="campo campo-importo"><span>Importo in euro</span><input inputMode="decimal" placeholder="0,00" autoFocus={!r} required value={v.importo} onInput={(e) => m('importo', e.currentTarget.value)} /></label>
      <fieldset><legend>Che spesa è</legend><div class="tipi" role="group" aria-label="Che spesa è">{CATEGORIE.map(([k, t]) => <button type="button" key={k} aria-pressed={k === v.categoria} onClick={() => m('categoria', k)}><Icona n={ICONE[k]} m={24} /><span>{t}</span></button>)}</div></fieldset>
      <fieldset><legend>Chi ha pagato</legend><Archi nome="Chi ha pagato" tra={tra} scelte={[v.pagatoDa]} tocca={(p) => m('pagatoDa', p)} /></fieldset>
      <Campo e="Perché"><input maxLength={80} placeholder={motivi(v.categoria)[0]} value={v.titolo} onInput={(e) => m('titolo', e.currentTarget.value)} /></Campo>
      <div class="fila-scorre motivi" role="group" aria-label="Motivi pronti">{motivi(v.categoria).map((t) => <button type="button" class="chip" key={t} aria-pressed={v.titolo === t} onClick={() => m('titolo', v.titolo === t ? '' : t)}>{t}</button>)}</div>
      <fieldset><legend>Per chi</legend>
        <div class="fila gruppi">{gruppi.map(([t, g]) => <button type="button" class="chip" key={t} aria-pressed={stessi(g)} onClick={() => m('partecipanti', [...g])}>{t}</button>)}</div>
        <Archi nome="Per chi" tra={tra} scelte={v.partecipanti} tocca={tocca} sotto={(p) => (v.partecipanti.includes(p) ? (cent ? formattaEuro(ora[p] ?? 0) : 'c\'è') : undefined)} />
      </fieldset>
      <Scelta nome="Divisione" valore={v.modo} voci={[['uguale', 'Uguale'], ['parti', 'A parti'], ['importi', 'Importi']]} cambia={(x) => set((p) => ({ ...p, modo: x, quote: x === 'importi' && cent ? Object.fromEntries(Object.entries(ora).map(([k, c]) => [k, testoEuro(c!)])) : p.quote }))} />
      {v.modo === 'parti' && <><p class="piccolo">Chi ha preso il doppio conta due parti. Chi non c'entra, toglilo qui sopra.</p><ul class="lista parti">{v.partecipanti.map((p) => <li class="riga" key={p}><span class="riga-testo"><strong>{nomeDi(p)}</strong>{cent ? <small>{formattaEuro(ora[p] ?? 0)}</small> : null}</span>
        <span class="contatore"><button type="button" class="btn-icona" aria-label={`Una parte in meno per ${nomeDi(p)}`} disabled={parteDi(p) <= 1} onClick={() => m('parti', { ...v.parti, [p]: parteDi(p) - 1 })}><Icona n="meno" /></button><b>{parteDi(p)}</b><button type="button" class="btn-icona" aria-label={`Una parte in più per ${nomeDi(p)}`} disabled={parteDi(p) >= 9} onClick={() => m('parti', { ...v.parti, [p]: parteDi(p) + 1 })}><Icona n="piu" /></button></span></li>)}</ul></>}
      {v.modo === 'importi' && v.partecipanti.map((p) => <Campo e={nomeDi(p)} key={p}><input inputMode="decimal" value={v.quote[p] ?? ''} placeholder="0,00" onInput={(e) => m('quote', { ...v.quote, [p]: e.currentTarget.value })} /></Campo>)}
      <details class="altro-modulo"><summary>Data, nota e scontrino</summary>
        <Campo e="Data"><input type="date" required value={v.data} onInput={(e) => m('data', e.currentTarget.value)} /></Campo>
        <Campo e="Nota"><input maxLength={200} value={v.nota} onInput={(e) => m('nota', e.currentTarget.value)} /></Campo>
        <Campo e={v.scontrino ? 'Scontrino allegato, cambia foto' : 'Foto dello scontrino'}><input type="file" accept="image/*" onChange={async (e) => { const f = e.currentTarget.files?.[0]; if (!f) return; try { m('scontrino', await store.caricaDocumento(await comprimi(f), { titolo: 'Scontrino', persona: io.value, visibilita: 'gruppo', perSpesa: true })); dillo('Scontrino allegato'); } catch (x) { dillo(x instanceof Error ? x.message : 'Foto non allegata'); } }} /></Campo>
      </details>
      {errore ? <p class="avviso" data-tono="attenzione" role="alert"><Icona n="avviso" /><span>{errore}</span></p>
        : !!cent && <p class="in-breve">{pari ? <>{v.partecipanti.length === 1 ? 'Tutto a carico di ' + nomeDi(v.partecipanti[0]!) : <>{importi.every((x) => x === importi[0]) ? '' : 'Circa '}<b>{formattaEuro(importi[0]!)}</b> a testa in {v.partecipanti.length}</>}. </> : null}{suoi > 0 ? <>A {nomeDi(v.pagatoDa)} {suoi === cent ? 'tornano tutti i' : 'tornano'} <b>{formattaEuro(suoi)}</b>.</> : <>Nessuno deve niente a nessuno.</>}</p>}
      <div class="foglio-azioni"><button class="btn btn-primario" disabled={!!errore || !cent}>{r ? 'Salva' : cent ? `Segna ${formattaEuro(cent)}` : 'Segna'}</button></div>
    </form>
  );
}
