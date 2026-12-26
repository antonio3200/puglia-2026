import { useRef, useState } from 'preact/hooks';
import type { CategoriaSpesa, PersonaId, Rec, Rimborso, Spesa } from '../../tipi';
import { bonifici, csvSpese, formattaEuro, leggiEuro, quote, riepilogo, saldi } from '../../core';
import { apri, chiudi, dillo, equipaggi, giorni, io, nomeAuto, nomeDi, nuovoId, numeroAuto, oggi, persone, rec, scenario, store, togli, viaggio } from '../stato';
import { giornoLungo } from '../tempo';
import { scaricaFile } from '../calendario';
import { budgetPrevisto } from '../budget';
import { Campo, Esterno, Euro, Icona, Persone, Scelta, Testata, Tondo, useModulo, Vuoto, whatsapp } from '../pezzi';
import { comprimi } from '../file';

export const CATEGORIE: [CategoriaSpesa, string][] = [['cibo', 'Cibo'], ['spesa', 'Supermercato'], ['carburante', 'Carburante'], ['pedaggi', 'Pedaggi'], ['parcheggi', 'Parcheggi'], ['ingressi', 'Ingressi'], ['casa', 'Casa'], ['altro', 'Altro']];
const nomeCat = (c: CategoriaSpesa) => CATEGORIE.find(([k]) => k === c)?.[1] ?? c;
const DI_AUTO: CategoriaSpesa[] = ['carburante', 'pedaggi', 'parcheggi'];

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
                <li key={p} class="saldo">
                  <Tondo p={p} />
                  <span class="riga-testo"><strong>{nomeDi(p)}</strong><small>{p === sceicco ? 'Sceicco dell\'Adriatico, ' : pagato(p) === 0 && spese.length >= 4 ? 'Braccino corto, ' : ''}ha pagato {formattaEuro(pagato(p))}</small></span>
                  <span class={`saldo-cifra ${x > 0 ? 'positivo' : x < 0 ? 'negativo' : ''}`}><small>{x > 0 ? 'riceve' : x < 0 ? 'deve' : 'in pari'}</small><Euro c={Math.abs(x)} /></span>
                  <span class="saldo-asta" aria-hidden="true" style={{ '--quota': x / scala } as never} />
                </li>); })}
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
            <h2>Tutte le spese</h2>
            {perData.map((d) => (
              <div key={d}>
                <h3>{giornoLungo(d)}</h3>
                <ul class="lista">
                  {spese.filter((x) => x.dati.data === d).map((x) => (
                    <li class="riga" key={x.id}><button class="riga-tutta" onClick={() => apri(x.dati.titolo, <DettaglioSpesa r={x} />)}>
                      <span class="riga-testo"><strong>{x.dati.titolo}</strong><small>{nomeDi(x.dati.pagatoDa)}, {nomeCat(x.dati.categoria).toLowerCase()}{x.dati.partecipanti.length < persone.value.length ? `, diviso in ${x.dati.partecipanti.length}` : ''}{x.inAttesa ? ', da inviare' : ''}</small></span>
                      <b class="importo">{formattaEuro(x.dati.centesimi)}</b></button></li>
                  ))}
                </ul>
              </div>
            ))}
            {rimborsi.length > 0 && <><h3>Rimborsi</h3><ul class="lista">{rimborsi.map((x) => <li class="riga" key={x.id}><span class="riga-testo"><strong>{nomeDi(x.dati.da)} a {nomeDi(x.dati.a)}</strong><small>{formattaEuro(x.dati.centesimi)}</small></span><button class="btn-icona" aria-label="Togli rimborso" onClick={() => void togli('rimborso', x.id, 'Rimborso tolto')}><Icona n="cestino" /></button></li>)}</ul></>}
            <button class="btn btn-quieto" onClick={() => scaricaFile('\ufeff' + csvSpese(spese, rimborsi, Object.fromEntries(viaggio.persone.map((p) => [p.id, p.nome])) as Record<PersonaId, string>), 'spese-puglia.csv', 'text/csv')}><Icona n="scarica" />Esporta in CSV</button>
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

export function ModuloSpesa({ r }: { r?: Rec<'spesa'> }) {
  const d = r?.dati;
  const { v, m, set } = useModulo({
    importo: d ? testoEuro(d.centesimi) : '', titolo: d?.titolo ?? '', categoria: (d?.categoria ?? 'cibo') as CategoriaSpesa,
    pagatoDa: d?.pagatoDa ?? io.value, partecipanti: d?.partecipanti ?? [...persone.value], divisione: (d?.divisione ?? 'uguale') as Spesa['divisione'],
    quote: Object.fromEntries(Object.entries(d?.quote ?? {}).map(([k, c]) => [k, testoEuro(c!)])) as Record<string, string>,
    data: d?.data ?? oggi.value.data, nota: d?.nota ?? '', scontrino: d?.scontrino,
  });
  const inviata = useRef(false);
  const id = useRef(r?.id ?? nuovoId());
  const tra = viaggio.persone.map((p) => p.id).filter((p) => persone.value.includes(p) || p === v.pagatoDa || v.partecipanti.includes(p));
  const cent = leggiEuro(v.importo);
  const sommaQuote = v.partecipanti.reduce((t, p) => t + (leggiEuro(v.quote[p] || '0') ?? 0), 0);
  const manca = (cent ?? 0) - sommaQuote;
  const errore = v.importo && (cent == null || cent <= 0) ? 'Importo non valido' : !v.partecipanti.length ? 'Scegli almeno una persona' : v.divisione === 'personalizzata' && cent && manca !== 0 ? (manca > 0 ? `Mancano ${formattaEuro(manca)} da assegnare` : `${formattaEuro(-manca)} di troppo`) : null;
  const aAuto = numeroAuto.value === 2 && DI_AUTO.includes(v.categoria);
  const salva = async (e: Event) => {
    e.preventDefault();
    if (errore || !cent || inviata.current) return; // un doppio tocco non crea due spese
    inviata.current = true;
    const s: Spesa = {
      titolo: v.titolo.trim() || nomeCat(v.categoria), centesimi: cent, categoria: v.categoria, pagatoDa: v.pagatoDa, divisione: v.divisione, partecipanti: v.partecipanti, data: v.data,
      quote: v.divisione === 'personalizzata' ? Object.fromEntries(v.partecipanti.map((p) => [p, leggiEuro(v.quote[p] || '0') ?? 0])) : (null as never),
      nota: v.nota.trim() || (null as never), scontrino: v.scontrino ?? (null as never),
    };
    try {
      await store.scrivi('spesa', id.current, s);
      dillo(r ? 'Spesa aggiornata' : `Segnati ${formattaEuro(cent)}`, r ? undefined : () => void store.elimina('spesa', id.current));
      chiudi();
    } catch (x) { inviata.current = false; dillo(x instanceof Error ? x.message : 'Non salvata, riprova'); }
  };
  return (
    <form class="modulo" onSubmit={salva}>
      <label class="campo campo-importo"><span>Importo in euro</span><input inputMode="decimal" placeholder="0,00" autoFocus={!r} required value={v.importo} onInput={(e) => m('importo', e.currentTarget.value)} /></label>
      <Campo e="Per cosa"><input maxLength={80} placeholder={nomeCat(v.categoria)} value={v.titolo} onInput={(e) => m('titolo', e.currentTarget.value)} /></Campo>
      <div class="fila" role="group" aria-label="Categoria">{CATEGORIE.map(([k, t]) => <button type="button" class="chip" key={k} aria-pressed={k === v.categoria} onClick={() => m('categoria', k)}>{t}</button>)}</div>
      <fieldset><legend>Ha pagato</legend><Persone nome="Ha pagato" una tra={tra} scelte={[v.pagatoDa]} cambia={([p]) => p && m('pagatoDa', p)} /></fieldset>
      <fieldset><legend>Diviso tra {v.partecipanti.length}</legend><Persone nome="Diviso tra" tra={tra} scelte={v.partecipanti} cambia={(p) => m('partecipanti', p)} />
        {aAuto && <div class="fila"><button type="button" class="chip" onClick={() => m('partecipanti', [...persone.value])}>Tutti</button><button type="button" class="chip" onClick={() => m('partecipanti', equipaggi.value.a)}>Solo {nomeAuto('a')}</button><button type="button" class="chip" onClick={() => m('partecipanti', equipaggi.value.b)}>Solo {nomeAuto('b')}</button></div>}
      </fieldset>
      <Scelta nome="Divisione" valore={v.divisione} voci={[['uguale', 'Parti uguali'], ['personalizzata', 'Su misura']]} cambia={(x) => set((p) => ({ ...p, divisione: x, quote: x === 'personalizzata' && cent ? Object.fromEntries(Object.entries(quote({ ...(p as unknown as Spesa), centesimi: cent, divisione: 'uguale' })).map(([k, c]) => [k, testoEuro(c!)])) : p.quote }))} />
      {v.divisione === 'personalizzata' && v.partecipanti.map((p) => <Campo e={nomeDi(p)} key={p}><input inputMode="decimal" value={v.quote[p] ?? ''} placeholder="0,00" onInput={(e) => m('quote', { ...v.quote, [p]: e.currentTarget.value })} /></Campo>)}
      <details class="altro-modulo"><summary>Data, nota e scontrino</summary>
        <Campo e="Data"><input type="date" required value={v.data} onInput={(e) => m('data', e.currentTarget.value)} /></Campo>
        <Campo e="Nota"><input maxLength={200} value={v.nota} onInput={(e) => m('nota', e.currentTarget.value)} /></Campo>
        <Campo e={v.scontrino ? 'Scontrino allegato, cambia foto' : 'Foto dello scontrino'}><input type="file" accept="image/*" onChange={async (e) => { const f = e.currentTarget.files?.[0]; if (!f) return; try { m('scontrino', await store.caricaDocumento(await comprimi(f), { titolo: 'Scontrino', persona: io.value, visibilita: 'gruppo', perSpesa: true })); dillo('Scontrino allegato'); } catch (x) { dillo(x instanceof Error ? x.message : 'Foto non allegata'); } }} /></Campo>
      </details>
      {errore && <p class="avviso" data-tono="attenzione" role="alert"><Icona n="avviso" /><span>{errore}</span></p>}
      <div class="foglio-azioni"><button class="btn btn-primario" disabled={!!errore || !cent}>{r ? 'Salva' : cent ? `Segna ${formattaEuro(cent)}` : 'Segna'}</button></div>
    </form>
  );
}
