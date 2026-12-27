import { useState } from 'preact/hooks';
import { formattaEuro, riepilogo } from '../../core';
import { luminaria } from '../../design/luminaria';
import { Esterno, Icona, Scelta } from '../pezzi';
import { fineMs, inizioMs } from '../programma';
import { dillo, io, momento, orologio, persone, programma, rec, store } from '../stato';
import { giornoLungo, mostraOra, traQuanto } from '../tempo';
import { formulaKwgt, scriptWidget } from '../widget-script';

/** Come verrà il widget, con i dati veri di chi guarda */
export function AnteprimaWidget() {
  const { adesso, dopo } = momento.value, t = dopo ?? adesso, saldo = riepilogo(io.value, rec('spesa'), rec('rimborso'), persone.value).saldo;
  const g = programma.value.filter((v) => t && v.giorno === (adesso ?? t).giorno && !v.saltata && v.tipo !== 'spostamento');
  const manca = t ? inizioMs(t) - orologio.value : 0;
  return (
    <figure class="anteprima-widget" aria-label="Come verrà il tuo widget">
      <div>
        <small>{!t ? 'Viaggio finito' : t === adesso && !dopo ? `Fino alle ${mostraOra(t.fine)}` : manca < 86_400_000 ? `${mostraOra(t.inizio)}, ${traQuanto(manca)}` : `${giornoLungo(t.giorno)}, ${mostraOra(t.inizio)}`}</small>
        <strong>{t?.titolo ?? 'Restano i conti'}</strong>
        <b data-segno={Math.sign(saldo)}>{saldo > 0 ? `Ricevi ${formattaEuro(saldo)}` : saldo < 0 ? `Devi ${formattaEuro(-saldo)}` : 'Sei in pari'}</b>
        <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: luminaria({ archi: g.length || 1, accese: g.filter((v) => fineMs(v) <= orologio.value).length }) }} />
      </div>
    </figure>
  );
}

const copia = (t: string, detto: string) => { navigator.clipboard?.writeText(t).then(() => dillo(detto), () => dillo('Copia non riuscita: tieni premuto sul testo')); };

export function PreparaWidget() {
  const [tel, setTel] = useState<'iphone' | 'android'>(/android/i.test(navigator.userAgent) ? 'android' : 'iphone'), [c, setC] = useState(''), [att, setAtt] = useState(false);
  const crea = async () => { setAtt(true); try { setC(await store.creaCodiceWidget()); } catch { dillo('Serve la rete'); } setAtt(false); };
  const ip = tel === 'iphone', testo = c && (ip ? scriptWidget(c) : formulaKwgt(c));
  return (
    <div class="istruzioni">
      <Scelta nome="Telefono" valore={tel} voci={[['iphone', 'iPhone'], ['android', 'Android']]} cambia={setTel} />
      <ol class="passi-banda">
        <li><div><p>{ip ? 'Installa Scriptable, gratuita. È lei a disegnare il riquadro.' : 'Installa KWGT, basta la versione gratuita. È lei a disegnare il riquadro.'}</p>
          {ip ? <Esterno class="btn" h="https://apps.apple.com/it/app/scriptable/id1405459188"><Icona n="scarica" />Scriptable</Esterno> : <Esterno class="btn" h="https://play.google.com/store/apps/details?id=org.kustom.widget"><Icona n="scarica" />KWGT</Esterno>}</div></li>
        <li><div><p>{ip ? 'Prepara il tuo script e copialo.' : 'Prepara la tua formula e copiala.'} Se ne avevi già uno, quello vecchio smette di funzionare.</p>
          {!c ? <button class="btn btn-primario" disabled={att} onClick={() => void crea()}>{att ? 'Un attimo' : 'Prepara il mio'}</button> : <button class="btn btn-primario" onClick={() => copia(testo, 'Copiato')}><Icona n="copia" />Copia</button>}</div></li>
        <li><p>{ip ? 'Apri Scriptable, tocca il + in alto a destra, incolla e tocca Fine. Premi play: deve comparire il riquadro.' : 'Tieni premuta la schermata Home, Widget, KWGT. Tocca il riquadro vuoto, crea da zero, + e poi Testo.'}</p></li>
        <li><p>{ip ? 'Tieni premuta la schermata Home, Modifica, Aggiungi widget, Scriptable. Poi tieni premuto il riquadro, Modifica widget, e in Script scegli quello appena creato.' : 'Nel campo Testo incolla la formula, poi salva con il dischetto in alto.'}</p></li>
      </ol>
      <p class="piccolo">{ip ? 'C\'è anche per la schermata di blocco. Senza rete il programma va avanti lo stesso, restano fermi solo i conti.' : 'Mostra prossima tappa, luogo e saldo.'} Lo decide il telefono quando aggiornare, può passare un quarto d'ora.</p>
      <button class="link" onClick={async () => { try { await store.revocaCodiceWidget(); setC(''); dillo('Widget scollegato'); } catch { dillo('Serve la rete'); } }}>Scollega il mio widget</button>
    </div>
  );
}
