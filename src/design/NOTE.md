# Design: come si usa

Importa una volta `src/design/base.css` (carica da sé `tokens.css` e `font/font.css`). Tema: `<html data-tema="notte|giorno">`.
Cifre: lo zero di Atkinson è stato ripulito dalla barra dentro il woff2, vale ovunque; larghezza tabellare a tutti i pesi. Dentro `.widget` i colori cambiano: per testo sul fondo della pagina usa `var(--pagina-testo)`.
Regola unica: **una lampadina accesa vuol dire fatto / attivo**. Vale per luminaria, tappe, interruttori e spunte.
Le funzioni che restituiscono SVG danno una stringa: in Preact `dangerouslySetInnerHTML={{ __html: icona('naviga') }}`.
Esempi vivi di tutto in `/src/design/demo.html`.

## Pagina e barra
```html
<main class="pagina">
  <header class="testata"><h1>Spese</h1><button class="btn-icona" aria-label="Storico">…</button></header>
  <section class="sezione"><h2>Saldi</h2>…</section>
</main>
<nav class="barra-nav"><a href="#oggi" aria-current="page">{icona}<span>Oggi</span></a> …5 voci…</nav>
```
Utili: `.sezione-testa` (titolo + azione), `.fila`, `.fila-scorre`, `.btn-pollice` (aggiungi, fisso sopra la barra), `.importo`, `.importo-grande`, `.positivo`, `.negativo`, `.tenue`, `.solo-lettore`, `.titolo-1/2/3`.

## Widget (primo figlio di `.pagina`, va da bordo a bordo)
```html
<section class="widget">
  <div class="widget-testa"><span>Ciao Filippo</span><span class="stato-rete" data-stato="ok|coda|offline">Aggiornato</span></div>
  <p class="widget-quando">Alle 11:30, <b>tra 25 minuti</b></p>
  <h1 class="widget-titolo">Cattedrale di Trani</h1>
  <p class="widget-dove">Piazza Duomo, 8 minuti a piedi</p>
  <div class="widget-azioni"><a class="btn btn-primario">{naviga} Naviga</a><a class="btn">Biglietti</a></div>
  <dl class="widget-conti"><div><dt>Hai pagato</dt><dd class="importo">84,50 €</dd></div><div><dt>Media a testa</dt><dd class="importo">72,00 €</dd></div></dl>
  <p class="widget-saldo">Devi ricevere <b class="importo positivo">12,50 €</b></p>
  <div class="widget-luci">{luminaria({ archi: 7, accese: 3 })}</div>
  <p class="widget-giornata">3 tappe su 7</p>
</section>
```
`luminaria({archi, accese})`: un arco per tappa, `accese` nella stessa unità; i decimali accendono l'arco a metà (2.5 = due archi e mezzo).

## Tappa
```html
<ol class="giornata">
  <li class="tappa" data-stato="fatta">            <!-- fatta | saltata | assente. In corso: aria-current="step" -->
    <time class="tappa-ora">10:30<small>90 min</small></time>
    <span class="tappa-luce" aria-hidden="true"></span>
    <div class="tappa-corpo">
      <h3 class="tappa-titolo">Castello di Barletta</h3>
      <p class="tappa-dove">Piazza Castello</p>
      <div class="tappa-note"><span class="chip">Prenotato</span></div>
    </div>
    <div class="tappa-porta">{miniatura(id)}</div> <!-- oppure <button class="btn-icona tappa-presa">{trascina}</button> -->
    <!-- facoltativi, a tutta larghezza sotto: --> <div class="scena tappa-scena">{illustrazione}</div><div class="tappa-azioni">…</div>
  </li>
  <li class="tappa tappa-strada">…stessi primi tre figli, corpo di testo: {auto} 13 km, 18 min…</li>
</ol>
```
SortableJS: `{ handle: '.tappa-presa', ghostClass: 'trascina-posto', chosenClass: 'trascina-presa', dragClass: 'trascina-volo' }`.
Giorni: `<div class="giorni" role="tablist"><button role="tab" aria-selected="true"><span>mar</span><b>29</b></button>…`.
Cambio giorno: contenitore `.vt-giorno`, `document.documentElement.dataset.verso = 'avanti' | 'indietro'`, poi `document.startViewTransition(aggiorna)`.

## Foglio
```html
<div class="velo"><div role="dialog" aria-modal="true" aria-labelledby="t" class="foglio">
  <button class="foglio-maniglia" aria-label="Chiudi"></button>
  <div class="foglio-corpo"><h2 id="t">Nuova spesa</h2>…</div>
  <div class="foglio-azioni"><button class="btn btn-primario">Salva</button></div>
</div></div>
```
Entra da solo quando viene montato. Per uscire: `await chiudiFoglio(velo)` e poi smonta. `trascinaFoglio(foglio, suChiudi)` abilita il trascinamento dalla maniglia (`effetti.ts`).

## Altri componenti
- Pulsanti: `.btn`, più `.btn-primario`, `.btn-quieto`, `.btn-pericolo`, `.btn-largo`; `.btn-icona`.
- `.chip` (`<button aria-pressed>`; `<span class="chip">` = etichetta piccola non toccabile). `.scelta` con figli `aria-selected`, `aria-pressed` o `aria-checked`.
- `<label class="campo"><span>Titolo</span><input></label>`, `.campo-importo`, `.campo-codice`, `aria-invalid="true"` + `<em class="campo-errore">`.
- `<button class="interruttore" role="switch" aria-checked="true" aria-label="…"></button>` e `<button class="accendi" role="checkbox" aria-checked="false" aria-label="…"></button>`.
- `<ul class="lista"><li class="riga" data-fatta>{icona}<div class="riga-testo"><strong>…</strong><small>…</small></div>azioni</li></ul>`.
- `<span class="persona" data-n="1">A</span>` (1-6, colore per persona).
- `<li class="saldo"><span class="persona">…</span><strong>Nome</strong><span class="importo">…</span><span class="saldo-asta" style="--quota:.6"></span></li>` (`--quota` da -1 a 1).
- `.bonifico` (testo + `.importo`), `.biglietto` (corpo + tagliando 92 px), `.qr` (sempre su bianco).
- `<ol class="meteo"><li data-meteo="sole" aria-current="true"><time>11</time>{icona}<b>12°</b><small>10%</small></li></ol>`.
- `<div class="avviso" data-tono="attenzione|errore|bene">{icona}<p>…</p></div>`, `.stato-rete`, `<div class="brindisi" role="status"><span>…</span><button>Annulla</button></div>`, `.vuoto` (luminaria spenta + h3 + p + btn).
- `miniatura(id)` (in `illustrazioni.ts`): ritaglio verticale centrato sul soggetto, per `.tappa-porta`. Con `illustrazione(id)` il ritaglio è al centro e taglia, per esempio, il campanile di Trani.
- `.scena` e `.scena-larga` contengono un'illustrazione 390x220.
