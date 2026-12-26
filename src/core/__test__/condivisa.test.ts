// Due o più telefoni veri (store completi, IndexedDB finto) contro il database vero (migrazioni in PGlite).
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { avviaServer } from '../../../supabase/dev-server.mjs';
import type { PersonaId, Spesa } from '../../tipi';
import { ErroreStore, creaStore, type Configurazione, type Store } from '..';

const CINQUE: PersonaId[] = ['antonio', 'valentina', 'filippo', 'giulio', 'raffaella'];
const spesa = (campi: Partial<Spesa> = {}): Spesa => ({ titolo: 'Cena', centesimi: 5000, categoria: 'cibo', pagatoDa: 'antonio', divisione: 'uguale', partecipanti: CINQUE, data: '2026-12-29', ...campi });
const pdf = (t = 'finto') => new Blob([`%PDF-1.4 ${t}`], { type: 'application/pdf' });

let server: Awaited<ReturnType<typeof avviaServer>>;
beforeAll(async () => { server = await avviaServer({ porta: 0, silenzioso: true }); }, 60_000);
afterAll(() => server.chiudi());

/** Una rete che si può staccare, anche a metà: "taglia" fa arrivare la richiesta ma perde la risposta. */
function rete() {
  const r = {
    giu: false,
    taglia: null as null | ((url: string) => boolean),
    chiamate: [] as string[],
    fetch: (async (u: RequestInfo | URL, i?: RequestInit) => {
      const url = String(u instanceof Request ? u.url : u);
      if (r.giu) throw new TypeError('fetch failed');
      r.chiamate.push(url.replace(server.url, ''));
      const risposta = await fetch(u, i);
      if (r.taglia?.(url)) { await risposta.arrayBuffer(); throw new TypeError('fetch failed'); }
      return risposta;
    }) as typeof fetch,
  };
  return r;
}
let aperti: Store[] = [];
let n = 0;
function telefono(opz: Configurazione = {}) {
  const r = rete();
  const s = creaStore({ url: server.url, chiave: server.chiave, tempoReale: false, intervallo: 3_600_000, nomeDb: `tel-${++n}`, fetch: r.fetch, ...opz });
  aperti.push(s);
  return Object.assign(s, { r });
}
async function dentro(persona: PersonaId, opz: Configurazione = {}, codicePersonale?: string) {
  const t = telefono(opz);
  await t.entra({ codice: 'prova 2026', persona, codicePersonale });
  return t;
}
/** La rete torna solo quando i tentativi partiti da soli sono già falliti: così l'ordine lo decide il test. */
async function riattacca(...t: ReturnType<typeof telefono>[]) {
  await Promise.all(t.map((x) => x.sincronizza()));
  for (const x of t) x.r.giu = false;
}
const codice = async (p: Promise<unknown>) => { try { await p; return 'nessun errore'; } catch (e) { return e instanceof ErroreStore ? e.codice : String(e); } };
beforeEach(() => server.azzera());
afterEach(async () => { await Promise.all(aperti.map((s) => s.chiudi())); aperti = []; });

describe('ingresso', () => {
  it('codice sbagliato, giusto, nome occupato, secondo dispositivo', async () => {
    const a = telefono();
    expect(await codice(a.personeLibere('SBAGLIATO'))).toBe('codice_errato');
    expect(await codice(a.entra({ codice: 'SBAGLIATO', persona: 'antonio' }))).toBe('codice_errato');
    expect(a.sessione()).toBeNull();
    const { codicePersonale } = await a.entra({ codice: 'PROVA-2026', persona: 'antonio' });
    expect(codicePersonale).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(a.codicePersonale()).toBe(codicePersonale);
    expect(a.sessione()).toEqual({ persona: 'antonio' });

    const pc = telefono();
    expect((await pc.personeLibere('PROVA-2026')).filter((p) => p.occupata).map((p) => p.id)).toEqual(['antonio']);
    expect(await codice(pc.entra({ codice: 'PROVA-2026', persona: 'antonio' }))).toBe('nome_occupato');
    expect(await codice(pc.entra({ codice: 'PROVA-2026', persona: 'antonio', codicePersonale: 'AAAA-AAAA' }))).toBe('codice_personale_errato');
    expect(pc.sessione()).toBeNull();
    await pc.entra({ codice: 'PROVA-2026', persona: 'antonio', codicePersonale: codicePersonale.toLowerCase().replace('-', ' ') });
    await a.scrivi('spesa', 's1', spesa());
    await a.sincronizza();
    await pc.sincronizza();
    expect(pc.uno('spesa', 's1')!.dati).toEqual(spesa());
  });

  it('risposta persa al primo ingresso: lo stesso telefono riprova e non resta chiuso fuori', async () => {
    const a = telefono();
    a.r.taglia = (u) => u.endsWith('/rpc/entra');
    expect(await codice(a.entra({ codice: 'PROVA-2026', persona: 'giulio' }))).toBe('rete');
    a.r.taglia = null;
    const { codicePersonale } = await a.entra({ codice: 'PROVA-2026', persona: 'giulio' });
    await dentro('giulio', {}, codicePersonale);
  });

  it("accesso anonimo cancellato dal server prima di entrare: se ne prende uno nuovo da solo", async () => {
    const a = telefono(), b = telefono();
    await a.personeLibere('PROVA-2026');
    await b.personeLibere('PROVA-2026');
    await server.pg.exec('delete from auth.users');
    expect(await a.personeLibere('PROVA-2026')).toHaveLength(6);
    await b.entra({ codice: 'PROVA-2026', persona: 'raffaella' });
    expect(b.sessione()).toEqual({ persona: 'raffaella' });
  });

  it('troppi tentativi', async () => {
    const a = telefono();
    for (let i = 0; i < 8; i++) expect(await codice(a.personeLibere(`NO-${i}`))).toBe('codice_errato');
    expect(await codice(a.personeLibere('PROVA-2026'))).toBe('troppi_tentativi');
  });

  it('senza rete non si entra, e lo si dice', async () => {
    const a = telefono();
    a.r.giu = true;
    await expect(a.entra({ codice: 'PROVA-2026', persona: 'antonio' })).rejects.toThrow('Serve la connessione');
  });

  it('nome liberato dal gestore: il telefono esce, tiene la coda e la manda al rientro', async () => {
    const a = await dentro('filippo');
    a.r.giu = true;
    await a.scrivi('spesa', 's1', spesa({ pagatoDa: 'filippo' }));
    await server.pg.query("select privato.libera_nome('filippo')");
    await riattacca(a);
    await a.sincronizza();
    expect(a.sessione()).toBeNull();
    expect(a.stato().errore).toMatch(/entra di nuovo/);
    await a.entra({ codice: 'PROVA-2026', persona: 'filippo' });
    expect(a.stato()).toMatchObject({ inCoda: 0 });
    expect(a.uno('spesa', 's1')).toBeDefined();
  });
});

describe('offline e coda', () => {
  it('due telefoni senza rete aggiungono una spesa ciascuno: entrambe ovunque, una sola volta', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    a.r.giu = b.r.giu = true;
    await a.scrivi('spesa', 'a1', spesa({ titolo: 'Benzina' }));
    await b.scrivi('spesa', 'b1', spesa({ titolo: 'Pane', pagatoDa: 'valentina' }));
    await a.sincronizza();
    expect(a.stato()).toMatchObject({ rete: false, inCoda: 1 });
    expect(a.uno('spesa', 'a1')!.inAttesa).toBe(true);
    await riattacca(a, b);
    await a.sincronizza(); await b.sincronizza(); await a.sincronizza();
    for (const t of [a, b]) {
      expect(t.tutti('spesa').map((s) => s.dati.titolo).sort()).toEqual(['Benzina', 'Pane']);
      expect(t.tutti('spesa').some((s) => s.inAttesa)).toBe(false);
      expect(t.stato()).toMatchObject({ rete: true, inCoda: 0 });
    }
    expect((await server.pg.query('select 1 from public.record')).rows).toHaveLength(2);
  });

  it('rete caduta dopo la scrittura sul server: nessun doppione, nemmeno nello storico', async () => {
    const a = await dentro('antonio');
    a.r.taglia = (u) => u.endsWith('/rpc/applica');
    await a.scrivi('spesa', 's1', spesa());
    await a.sincronizza();
    expect(a.stato()).toMatchObject({ rete: false, inCoda: 1 });
    expect((await server.pg.query('select 1 from public.record')).rows).toHaveLength(1);
    a.r.taglia = null;
    await a.sincronizza();
    expect(a.stato()).toMatchObject({ rete: true, inCoda: 0 });
    expect(a.tutti('spesa')).toHaveLength(1);
    expect(await a.storico()).toHaveLength(1);
    expect((await server.pg.query<{ versione: number }>('select versione from public.record')).rows).toHaveLength(1);
  });

  it('un reinvio in ritardo non riporta indietro ciò che altri hanno cambiato dopo', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    await a.scrivi('voceSpesa', 'pane', { testo: 'Pane', preso: false });
    await a.sincronizza();
    a.r.taglia = (u) => u.endsWith('/rpc/applica');
    await a.scrivi('voceSpesa', 'pane', { testo: 'Pane di Altamura' });
    await a.sincronizza();
    await b.sincronizza();
    await b.scrivi('voceSpesa', 'pane', { testo: 'Focaccia' });
    await b.sincronizza();
    a.r.taglia = null;
    await a.sincronizza();
    expect(a.uno('voceSpesa', 'pane')!.dati.testo).toBe('Focaccia');
  });

  it("la coda sopravvive alla chiusura dell'app", async () => {
    const a = await dentro('antonio', { nomeDb: 'chiusura' });
    a.r.giu = true;
    await a.scrivi('spesa', 's1', spesa());
    await a.scrivi('spesa', 's1', { titolo: 'Pranzo' });
    await a.chiudi();
    const a2 = telefono({ nomeDb: 'chiusura' });
    await a2.pronto;
    expect(a2.sessione()).toEqual({ persona: 'antonio' });
    expect(a2.uno('spesa', 's1')!.dati.titolo).toBe('Pranzo');
    expect(a2.stato().inCoda).toBe(2);
    await a2.sincronizza();
    expect(a2.stato().inCoda).toBe(0);
    expect((await server.pg.query<{ dati: Spesa }>('select dati from public.record')).rows[0]!.dati.titolo).toBe('Pranzo');
  });

  it('due schede dello stesso telefono: ogni modifica parte una volta sola', async () => {
    const a = await dentro('antonio', { nomeDb: 'schede-condivise' });
    const b = telefono({ nomeDb: 'schede-condivise' });
    await b.pronto;
    a.r.giu = b.r.giu = true;
    for (let i = 0; i < 5; i++) await a.scrivi('spesa', `s${i}`, spesa());
    await expect.poll(() => b.stato().inCoda).toBe(5);
    await riattacca(a, b);
    a.r.chiamate = []; b.r.chiamate = [];
    await Promise.all([a.sincronizza(), b.sincronizza()]);
    await expect.poll(() => [a.stato().inCoda, b.stato().inCoda]).toEqual([0, 0]);
    expect([...a.r.chiamate, ...b.r.chiamate].filter((u) => u.endsWith('/applica'))).toHaveLength(5);
    expect(b.tutti('spesa')).toHaveLength(5);
  });

  it('una modifica rifiutata non blocca le altre e si vede nello stato', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    await a.scrivi('spesa', 's1', spesa({ divisione: 'personalizzata', partecipanti: ['antonio', 'valentina'], quote: { antonio: 2500, valentina: 2500 } }));
    await a.sincronizza(); await b.sincronizza();
    a.r.giu = b.r.giu = true;
    // ciascuna da sola è giusta, insieme no: importo di uno, quote dell'altra
    await a.scrivi('spesa', 's1', { centesimi: 6000, quote: { antonio: 3000, valentina: 3000 } });
    await b.scrivi('spesa', 's1', { quote: { antonio: 1000, valentina: 4000 } });
    await b.scrivi('voceSpesa', 'pane', { testo: 'Pane', preso: false });
    await riattacca(a, b);
    await a.sincronizza(); await b.sincronizza();
    expect(b.stato()).toMatchObject({ inCoda: 0, errore: expect.stringContaining('Le quote non fanno il totale') });
    expect(b.rifiutate()).toMatchObject([{ tipo: 'spesa', id: 's1', campi: ['quote'] }]);
    expect(b.uno('spesa', 's1')!.dati).toMatchObject({ centesimi: 6000, quote: { antonio: 3000, valentina: 3000 } });
    expect(b.uno('voceSpesa', 'pane')).toBeDefined();
    await b.scartaRifiutate();
    expect(b.stato().errore).toBeUndefined();
  });

  it('un guasto del database su una sola operazione, sempre uguale, dopo qualche prova la mette da parte', async () => {
    const a = await dentro('antonio');
    await server.pg.exec("alter table public.record add constraint guasto check (id <> 'maledetta')");
    await a.scrivi('spesa', 'maledetta', spesa());
    await a.scrivi('spesa', 'buona', spesa());
    for (let i = 0; i < 6; i++) await a.sincronizza();
    await server.pg.exec('alter table public.record drop constraint guasto');
    expect(a.stato().inCoda).toBe(0);
    expect(a.uno('spesa', 'buona')).toBeDefined();
    expect(a.rifiutate()).toHaveLength(1);
    await a.riprovaRifiutate();
    expect(a.uno('spesa', 'maledetta')).toBeDefined();
    expect(a.rifiutate()).toEqual([]);
  });

  it('accesso scaduto mentre era spento: si rinnova da solo', async () => {
    const breve = await avviaServer({ porta: 0, silenzioso: true, durataToken: 1 });
    const t = creaStore({ url: breve.url, chiave: 'prova', tempoReale: false, intervallo: 3_600_000, nomeDb: 'scaduto' });
    await t.entra({ codice: 'PROVA-2026', persona: 'antonio' });
    await new Promise((ok) => { setTimeout(ok, 1100); });
    await t.scrivi('spesa', 's1', spesa());
    await t.sincronizza();
    expect(t.stato()).toMatchObject({ rete: true, inCoda: 0 });
    await t.chiudi();
    await breve.chiudi();
  });
});

describe('due persone sulla stessa voce', () => {
  it('campi diversi si sommano, elimina vince, ripristina ritrova tutto', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    await a.scrivi('attivita', 'trani', { inizio: '10:00', durata: 60 });
    await a.sincronizza(); await b.sincronizza();
    a.r.giu = b.r.giu = true;
    await a.scrivi('attivita', 'trani', { inizio: '11:00' });
    await b.scrivi('attivita', 'trani', { nota: 'portare i guanti' });
    await riattacca(a, b);
    await a.sincronizza(); await b.sincronizza(); await a.sincronizza();
    for (const t of [a, b]) expect(t.uno('attivita', 'trani')!.dati).toEqual({ inizio: '11:00', durata: 60, nota: 'portare i guanti' });

    b.r.giu = true;
    await b.scrivi('attivita', 'trani', { durata: 90 });
    await a.elimina('attivita', 'trani');
    await a.sincronizza();
    await riattacca(b);
    await b.sincronizza(); await a.sincronizza();
    for (const t of [a, b]) expect(t.uno('attivita', 'trani')).toBeUndefined();
    await b.ripristina('attivita', 'trani');
    await b.sincronizza(); await a.sincronizza();
    expect(a.uno('attivita', 'trani')!.dati).toMatchObject({ inizio: '11:00', durata: 90 });
  });

  it('chi salva un modulo intero manda solo ciò che ha cambiato', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    await a.scrivi('spesa', 's1', spesa());
    await a.sincronizza(); await b.sincronizza();
    await a.scrivi('spesa', 's1', spesa({ titolo: 'Cena da Fiore' }));
    await b.scrivi('spesa', 's1', spesa({ categoria: 'altro' }));
    await a.sincronizza(); await b.sincronizza(); await a.sincronizza();
    expect(a.uno('spesa', 's1')!.dati).toMatchObject({ titolo: 'Cena da Fiore', categoria: 'altro' });
  });

  it('annulla: modifica di un altro, creazione, e no se il campo è cambiato ancora', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    await a.scrivi('spesa', 's1', spesa());
    await a.sincronizza(); await b.sincronizza();
    await b.scrivi('spesa', 's1', { centesimi: 9000 });
    await b.sincronizza(); await a.sincronizza();
    let v = await a.storico();
    expect(v.map((x) => [x.autore, x.azione, x.campi])).toEqual([['valentina', 'modificato', ['centesimi']], ['antonio', 'creato', expect.any(Array)]]);
    await a.annulla(v[0]!.op);
    expect(a.uno('spesa', 's1')!.dati.centesimi).toBe(5000);
    expect((await a.storico()).find((x) => x.op === v[0]!.op)!.annullata).toBe(true);
    await a.sincronizza(); await b.sincronizza();
    expect(b.uno('spesa', 's1')!.dati.centesimi).toBe(5000);
    v = await b.storico();
    expect(v[1]).toMatchObject({ annullata: true, autore: 'valentina' });
    expect(await codice(b.annulla(v[1]!.op))).toBe('gia_annullata');

    await a.scrivi('spesa', 's1', { titolo: 'A' });
    await a.scrivi('spesa', 's1', { titolo: 'B' });
    await a.sincronizza();
    expect(await codice(a.annulla((await a.storico())[1]!.op))).toBe('modificata_dopo');
    await a.annulla((await a.storico()).at(-1)!.op);
    await a.sincronizza(); await b.sincronizza();
    expect(b.uno('spesa', 's1')).toBeUndefined();
  });

  it('annulla senza rete una modifica non ancora inviata', async () => {
    const a = await dentro('antonio');
    await a.scrivi('spesa', 's1', spesa());
    await a.sincronizza();
    a.r.giu = true;
    await a.scrivi('spesa', 's1', { titolo: 'Errore' });
    await a.annulla((await a.storico())[0]!.op);
    expect(a.uno('spesa', 's1')!.dati.titolo).toBe('Cena');
    await riattacca(a);
    await a.sincronizza();
    expect(a.stato()).toMatchObject({ inCoda: 0 });
    expect(a.rifiutate()).toEqual([]);
    expect((await server.pg.query<{ dati: Spesa }>('select dati from public.record')).rows[0]!.dati.titolo).toBe('Cena');
    expect((await a.storico()).map((v) => !!v.annullata)).toEqual([false, true, false]);
  });
});

describe('documenti', () => {
  const caricati = async () => (await server.pg.query<{ name: string }>('select name from storage.objects')).rows.map((r) => r.name);

  it('caricato senza rete, resta in coda e poi arriva agli altri; quello privato no', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    a.r.giu = true;
    const mio = await a.caricaDocumento(pdf('segreto'), { titolo: 'Carta', persona: 'antonio', visibilita: 'privato', testoQr: 'QR-SEGRETO' });
    const nostro = await a.caricaDocumento(pdf('grotte'), { titolo: 'Grotte', persona: 'antonio', visibilita: 'gruppo' });
    expect(await (await a.apriDocumento(mio))!.text()).toContain('segreto');
    expect(a.stato().inCoda).toBe(2);
    await riattacca(a);
    await a.sincronizza(); await b.sincronizza();
    expect(a.stato().inCoda).toBe(0);
    expect((await caricati()).sort()).toEqual([`puglia-2026/antonio/${mio}`, `puglia-2026/antonio/${nostro}`].sort());
    expect(b.tutti('documento').map((d) => d.id)).toEqual([nostro]);
    expect(JSON.stringify([...b.tutti('documento'), ...(await b.storico())])).not.toContain('SEGRETO');
    expect(await b.apriDocumento(mio)).toBeNull();
    expect(b.documentiOffline()).toEqual({ salvati: 0, totale: 1 });
    await b.scaricaDocumentiOffline();
    expect(b.documentiOffline()).toEqual({ salvati: 1, totale: 1 });
    b.r.giu = true;
    expect(await (await b.apriDocumento(nostro))!.text()).toContain('grotte');
  });

  it('rete caduta a metà del caricamento: un solo file, una sola scheda', async () => {
    const a = await dentro('antonio');
    a.r.taglia = (u) => u.includes('/storage/');
    const id = await a.caricaDocumento(pdf(), { titolo: 'Biglietto', persona: 'antonio', visibilita: 'gruppo' });
    await a.scrivi('spesa', 's1', spesa({ scontrino: id }));
    await a.sincronizza();
    expect(await caricati()).toHaveLength(1);
    // la spesa è partita lo stesso, aspetta solo il documento
    expect(a.stato().inCoda).toBe(1);
    expect(a.uno('spesa', 's1')!.inAttesa).toBeUndefined();
    a.r.taglia = null;
    await a.sincronizza();
    expect(a.stato().inCoda).toBe(0);
    expect(await caricati()).toHaveLength(1);
    expect(a.tutti('documento')).toHaveLength(1);
  });

  it('tornato privato: sparisce dagli altri telefoni, file compreso', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    const id = await a.caricaDocumento(pdf(), { titolo: 'Biglietto', persona: 'antonio', visibilita: 'gruppo' });
    await a.sincronizza(); await b.sincronizza();
    expect(await b.apriDocumento(id)).not.toBeNull();
    expect((await b.storico()).length).toBe(1);
    await a.scrivi('documento', id, { visibilita: 'privato' });
    await a.sincronizza(); await b.sincronizza();
    expect(b.uno('documento', id)).toBeUndefined();
    expect(b.documentiOffline()).toEqual({ salvati: 0, totale: 0 });
    expect(await b.storico()).toEqual([]);
    expect(a.uno('documento', id)!.dati.visibilita).toBe('privato');
  });

  it('uscendo si svuota il telefono, rientrando si ritrova tutto; con modifiche in attesa avvisa', async () => {
    const a = await dentro('antonio', { nomeDb: 'uscita' });
    const mio = a.codicePersonale()!;
    const id = await a.caricaDocumento(pdf('segreto'), { titolo: 'Carta', persona: 'antonio', visibilita: 'privato' });
    a.r.giu = true;
    expect(await codice(a.esci())).toBe('modifiche_in_attesa');
    await riattacca(a);
    await a.sincronizza();
    await a.esci();
    expect(a.sessione()).toBeNull();
    expect(a.tutti('documento')).toEqual([]);
    const db = await new Promise<IDBDatabase>((ok, no) => { const q = indexedDB.open('uscita'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
    for (const s of db.objectStoreNames) {
      const quanti = await new Promise((ok) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => ok(q.result); });
      expect([s, quanti]).toEqual([s, 0]);
    }
    db.close();
    await a.entra({ codice: 'PROVA-2026', persona: 'antonio', codicePersonale: mio });
    expect(await (await a.apriDocumento(id))!.text()).toContain('segreto');
  });
});

describe('fine del viaggio', () => {
  it('elimina tutto: serve il codice, spariscono dati e file, gli altri telefoni si svuotano', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    await a.scrivi('spesa', 's1', spesa());
    await b.caricaDocumento(pdf(), { titolo: 'Suo', persona: 'valentina', visibilita: 'privato' });
    await a.sincronizza(); await b.sincronizza();
    expect(await codice(a.eliminaTutto('SBAGLIATO'))).toBe('codice_errato');
    expect(a.tutti('spesa')).toHaveLength(1);
    b.r.giu = true;
    await b.scrivi('spesa', 'tardiva', spesa());
    await a.eliminaTutto('PROVA-2026');
    await server.quiete();
    expect(a.sessione()).toBeNull();
    await riattacca(b);
    await b.sincronizza();
    expect(b.sessione()).toBeNull();
    expect(b.stato()).toMatchObject({ inCoda: 0, errore: 'I dati del viaggio sono stati cancellati' });
    for (const t of ['public.record', 'public.operazioni', 'storage.objects', 'privato.membri', 'privato.file_da_cancellare', 'auth.users']) {
      expect([t, (await server.pg.query(`select 1 from ${t}`)).rows.length]).toEqual([t, 0]);
    }
    // si può ricominciare
    await b.entra({ codice: 'PROVA-2026', persona: 'valentina' });
    expect(b.tutti('spesa')).toEqual([]);
  });
});

describe('elenchi per notifiche e widget', () => {
  const lista = (t: string) => [{ attivita: 'trani', quando: '2099-12-29T10:00:00+01:00', titolo: t, testo: 'x' }];
  const pianificate = async () => (await server.pg.query<{ titolo: string }>("select titolo from privato.notifiche where genere = 'programma'")).rows.map((r) => r.titolo);

  it('parte solo se cambia; un elenco calcolato su un programma vecchio non vince', async () => {
    const a = await dentro('antonio'), b = await dentro('valentina');
    await a.pianificaNotifiche(lista('uno'));
    await a.sincronizza();
    expect(await pianificate()).toEqual(['uno']);
    a.r.chiamate = [];
    await a.pianificaNotifiche(lista('uno'));
    await a.sincronizza();
    expect(a.r.chiamate.filter((u) => u.includes('pianifica'))).toEqual([]);

    await b.sincronizza();
    b.r.giu = true;
    await b.pianificaNotifiche(lista('vecchio'));
    await a.scrivi('attivita', 'trani', { inizio: '12:00' });
    await a.pianificaNotifiche(lista('due'));
    await a.sincronizza();
    expect(await pianificate()).toEqual(['due']);
    await riattacca(b);
    await b.sincronizza();
    expect(await pianificate()).toEqual(['due']);
    await b.pianificaNotifiche(lista('due'));
    await b.sincronizza();
    expect(await pianificate()).toEqual(['due']);
  });
});
