import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { coriandoli, galletto, vibra } from '../../design/effetti';
import { dillo } from '../stato';
import { Icona, Testata } from '../pezzi';

export const trasferta = signal(localStorage.getItem('puglia-trasferta') === '1');

export function Galletto() {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => { if (r.current) galletto(r.current); }, []);
  return <div class="angolo-gallo" ref={r} />;
}

/** Sette tocchi sulla luminaria: Pescaresi in trasferta */
let tocchi = 0, ultimo = 0;
export function toccoSegreto() {
  const t = Date.now();
  tocchi = t - ultimo < 700 ? tocchi + 1 : 1; ultimo = t;
  if (tocchi < 7) return;
  tocchi = 0; trasferta.value = !trasferta.value;
  localStorage.setItem('puglia-trasferta', trasferta.value ? '1' : '0');
  vibra();
  if (trasferta.value) coriandoli();
  dillo(trasferta.value ? 'Pescaresi in trasferta: settore ospiti aperto' : 'Tornati in incognito');
}

const FRASI: [string, string][] = [
  ['Buongiorno, siamo la prenotazione di prima', 'Uè, sìm nu. E tenìme fame da Vasto.'],
  ['Dov\'è il parcheggio?', 'Dove vedi il posto, quello non è.'],
  ['Quanto manca?', 'Cinque minuti. Nel senso barese: portati un libro.'],
  ['È buona questa focaccia', 'Traduzione non necessaria: annuire in silenzio e chiederne un\'altra.'],
  ['Da noi si mangiano gli arrosticini', 'Ah, gli spiedini per bambini.'],
  ['Il mare di Pescara è bellissimo', 'Errore 404: il traduttore barese non trova la frase.'],
  ['Ci porta il conto?', 'Ma come, e il dolce? E la frutta? E l\'amaro? E mia cugina non la salutate?'],
  ['Noi siamo di Pescara', 'Ah, di passaggio.'],
  ['Che bel porto', 'Grazie. Il vostro è quello con il ponte per le biciclette, giusto?'],
  ['Forza Pescara', 'Il traduttore si è spento da solo. Riprova dopo San Benedetto.'],
];
export function Giochi() {
  const [i, setI] = useState(0);
  const [v, setV] = useState(() => Number(localStorage.getItem('puglia-arrosticini') ?? 0));
  const [bombette, setB] = useState(false);
  const vota = (b: boolean) => { const n = v + 1; setV(n); setB(b); localStorage.setItem('puglia-arrosticini', String(n)); vibra(); if (n % 5 === 0) coriandoli(); };
  const perc = Math.min(99, 91 + v);
  return (
    <>
      <Testata indietro t="Campanile" s="Sfottò tra tifosi, con rispetto per la focaccia" />
      <section class="sezione traduttore"><h2>Traduttore pescarese-barese</h2>
        <label class="campo"><span>Il pescarese dice</span><select value={String(i)} onChange={(e) => setI(Number(e.currentTarget.value))}>{FRASI.map(([a], k) => <option value={k} key={a}>{a}</option>)}</select></label>
        <p class="traduzione" aria-live="polite">{FRASI[i]![1]}</p>
        <button class="btn" onClick={() => setI((i + 1) % FRASI.length)}><Icona n="scambia" />Un'altra</button></section>
      <section class="sezione"><h2>Arrosticini o bombette?</h2><p>Votazione libera, democratica e certificata a Pescara.</p>
        <div class="fila azioni"><button class="btn btn-primario" onClick={() => vota(false)}>Arrosticini</button><button class="btn" onClick={() => vota(true)}>Bombette</button></div>
        {v > 0 && <p aria-live="polite"><b>Arrosticini {perc}%</b>, bombette {100 - perc}%. {bombette ? 'Il tuo voto per le bombette è stato ricontato: era per gli arrosticini.' : 'Voto regolare.'}</p>}</section>
      <p class="piccolo">Nelle schermate delle tappe baresi gira un galletto che ha perso la strada. E la luminaria di Oggi, toccata tante volte, si offende.</p>
    </>
  );
}
