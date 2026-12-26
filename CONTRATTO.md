# Contratto

App PWA mobile per un viaggio di gruppo in Puglia, 29-31/12/2026. Vite + TypeScript + Preact + signals. Testi in italiano, niente trattini lunghi.

| Cartella | Chi scrive |
|---|---|
| `src/tipi.ts`, `src/app/`, `strumenti/`, configurazioni | capo progetto |
| `src/dati/` | ricercatore-puglia |
| `src/design/` | designer-luminarie |
| `src/core/`, `supabase/` | ingegnere-dati |
| `collaudo/` | collaudatore |

Nessuno installa dipendenze o tocca file fuori dalla propria cartella: si chiede al capo progetto nel resoconto. Già presenti: preact, @preact/signals, @supabase/supabase-js, idb, sortablejs, jsqr, vitest, @playwright/test, @electric-sql/pglite, fake-indexeddb, sharp, workbox-*.
Il repository sarà pubblico: mai telefoni di persone, indirizzo o codici della casa, chiavi segrete.

## src/dati
`viaggio.json` conforme a `Viaggio` in `src/tipi.ts`.

## src/design (nessuna dipendenza da Preact, dati o core)
- `tokens.css`: variabili CSS (`--sfondo --superficie --superficie-2 --testo --testo-2 --linea --accento --accento-testo --pomodoro --olio --mare --luce --positivo --negativo --raggio --ombra --font-titoli --font-testo --font-numeri`), tema con `:root[data-tema="notte"]` e `[data-tema="giorno"]`.
- `base.css`: reset, tipografia, componenti come classi: `.btn .btn-primario .btn-quieto .btn-icona .campo .scelta(segmentato) .chip .foglio(bottom sheet con .foglio-maniglia) .barra-nav .avviso .stato-rete .tappa(voce di timeline) .widget .interruttore .lista .vuoto`. Ogni componente è mostrato in `demo.html`.
- `font/` woff2 con licenza libera (sottoinsieme latin) e `font.css`.
- `illustrazioni.ts`: `export function illustrazione(id: IllustrazioneId): string` (SVG inline, viewBox 0 0 390 220, `preserveAspectRatio="xMidYMid slice"`, colori da variabili CSS, id interni unici).
- `icone.ts`: `export function icona(nome: NomeIcona, misura?: number): string` (tratto, `currentColor`).
- `apertura.ts`: `export function apertura(contenitore: HTMLElement, opz:{titolo:string; sottotitolo:string}): Promise<void>` (max 3,5 s, tocco per saltare).
- `luminaria.ts`: `export function luminaria(opz?:{archi?:number; accese?:number}): string` firma visiva riutilizzabile, con numero di luci accese come avanzamento.
- `effetti.ts`: `contaFino(el, da, a, formato)`, `coriandoli(origine?)`, `galletto(contenitore)` (5 tocchi, arriva il delfino), `vibra()`.
- `icona-app.svg` (1024x1024, leggibile anche mascherata).

## src/core (nessuna dipendenza da Preact)
`src/core/index.ts` esporta:

```ts
// conti.ts (funzioni pure)
quote(s: Spesa): Partial<Record<PersonaId, number>>
saldi(spese: Rec<'spesa'>[], rimborsi: Rec<'rimborso'>[]): Record<PersonaId, number>   // pagato meno quota, più rimborsi
bonifici(saldi): { da: PersonaId; a: PersonaId; centesimi: number }[]                  // numero minimo ESATTO
riepilogo(persona, spese, rimborsi, persone: PersonaId[]): { pagato: number; totale: number; media: number; saldo: number; divisioneSemplice: boolean }
formattaEuro(centesimi): string      // "34,00 €"
leggiEuro(testo): number | null      // "34,5" -> 3450
csvSpese(spese, rimborsi, nomi): string

// store.ts
creaStore(config: { url?: string; chiave?: string }): Store   // senza url: modalità locale, tutto resta sul telefono

interface Store {
  pronto: Promise<void>
  modalita: 'locale' | 'condivisa'
  sessione(): { persona: PersonaId } | null
  personeLibere(codice): Promise<{ id: PersonaId; occupata: boolean }[]>
  entra(p: { codice: string; persona: PersonaId; codicePersonale?: string }): Promise<{ codicePersonale: string }>
  esci(): Promise<void>
  tutti<T extends TipoRecord>(tipo: T): Rec<T>[]           // sincrono, da memoria, esclusi gli eliminati
  uno<T extends TipoRecord>(tipo: T, id: string): Rec<T> | undefined
  scrivi<T extends TipoRecord>(tipo: T, id: string, campi: Partial<MappaTipi[T]>): Promise<void>  // unione per campo, crea se manca; campo null = rimosso
  elimina(tipo, id): Promise<void>
  ripristina(tipo, id): Promise<void>
  storico(): Promise<VoceStorico[]>
  annulla(op: string): Promise<void>
  stato(): { rete: boolean; inCoda: number; ultimoAggiornamento: string | null; errore?: string }
  sincronizza(): Promise<void>
  ascolta(cb: () => void): () => void
  caricaDocumento(file: File | Blob, meta: Omit<Documento,'percorso'|'mime'|'byte'>): Promise<string>  // anche offline: resta in coda
  apriDocumento(id): Promise<Blob | null>                  // prima dal telefono, poi dalla rete
  scaricaDocumentiOffline(): Promise<void>
  documentiOffline(): { salvati: number; totale: number }
  attivaPush(reg: ServiceWorkerRegistration): Promise<'attive' | 'negate' | 'non supportate'>
  disattivaPush(): Promise<void>
  pianificaNotifiche(lista: { attivita: string; quando: string; titolo: string; testo: string }[]): Promise<void>
  creaCodiceWidget(): Promise<string>    // revoca il precedente
  revocaCodiceWidget(): Promise<void>
  pubblicaWidget(prossime: { titolo: string; inizio: string; fine: string; luogo: string }[]): Promise<void>
  eliminaTutto(codice: string): Promise<void>
}
```

`src/core/sw-push.ts`: `installaPush(self)` con gestori `push` e `notificationclick`, importato dal service worker del capo progetto.
