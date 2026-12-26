import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { Spesa } from '../../tipi';
import { ErroreStore, creaStore, type Store } from '..';

const cena: Spesa = { titolo: 'Cena', centesimi: 5000, categoria: 'cibo', pagatoDa: 'antonio', divisione: 'uguale', partecipanti: ['antonio', 'valentina', 'filippo', 'giulio', 'raffaella'], data: '2026-12-29' };
const PDF = new Blob(['%PDF-1.4 biglietto finto'], { type: 'application/pdf' });

let aperti: Store[] = [];
let n = 0;
async function nuovo(nomeDb = `locale-${++n}`, persona: 'antonio' | 'valentina' | null = 'antonio') {
  const s = creaStore({ nomeDb });
  aperti.push(s);
  await s.pronto;
  if (persona) await s.entra({ codice: 'qualsiasi', persona });
  return s;
}
const codice = async (p: Promise<unknown>) => { try { await p; return 'nessun errore'; } catch (e) { return e instanceof ErroreStore ? e.codice : String(e); } };
afterEach(async () => { await Promise.all(aperti.map((s) => s.chiudi())); aperti = []; });

describe('modalità locale', () => {
  it('si entra con qualsiasi codice, tutti i nomi sono liberi', async () => {
    const s = await nuovo(undefined, null);
    expect(s.modalita).toBe('locale');
    expect(s.sessione()).toBeNull();
    expect(await codice(s.scrivi('spesa', 'x', cena))).toBe('non_entrato');
    expect((await s.personeLibere('boh')).every((p) => !p.occupata)).toBe(true);
    await s.entra({ codice: '', persona: 'giulio' });
    expect(s.sessione()).toEqual({ persona: 'giulio' });
    expect(s.codicePersonale()).toBeNull();
    expect(s.stato()).toMatchObject({ inCoda: 0, rete: true });
  });

  it('scrive, unisce per campo, rimuove con null, avvisa', async () => {
    const s = await nuovo();
    let avvisi = 0;
    const basta = s.ascolta(() => { avvisi++; });
    await s.scrivi('spesa', 's1', { ...cena, nota: 'mancia' });
    await s.scrivi('spesa', 's1', { titolo: 'Cena da Fiore', nota: null });
    expect(s.uno('spesa', 's1')!.dati).toEqual({ ...cena, titolo: 'Cena da Fiore' });
    expect(s.tutti('spesa')).toHaveLength(1);
    expect(s.tutti('spesa')).toBe(s.tutti('spesa'));
    expect(avvisi).toBe(2);
    basta();
    await s.elimina('spesa', 's1');
    expect(avvisi).toBe(2);
    expect(s.tutti('spesa')).toEqual([]);
    expect(s.uno('spesa', 's1')).toBeUndefined();
    await s.ripristina('spesa', 's1');
    expect(s.uno('spesa', 's1')!.dati.titolo).toBe('Cena da Fiore');
  });

  it('resta tutto dopo la chiusura', async () => {
    const s = await nuovo('riapertura');
    await s.scrivi('spesa', 's1', cena);
    await s.scrivi('impostazioni', 'impostazioni', { scenario: 'sei' });
    await s.chiudi();
    const t = await nuovo('riapertura', null);
    expect(t.sessione()).toEqual({ persona: 'antonio' });
    expect(t.uno('spesa', 's1')!.dati).toEqual(cena);
    expect(t.uno('impostazioni', 'impostazioni')!.dati.scenario).toBe('sei');
  });

  it('rifiuta una spesa che non torna, senza salvarla', async () => {
    const s = await nuovo();
    expect(await codice(s.scrivi('spesa', 's1', { ...cena, centesimi: 10.5 }))).toBe('non_valido');
    expect(await codice(s.scrivi('spesa', 's1', { ...cena, partecipanti: [] }))).toBe('non_valido');
    expect(await codice(s.scrivi('spesa', 's1', { ...cena, divisione: 'personalizzata', quote: { antonio: 1 } }))).toBe('non_valido');
    expect(s.tutti('spesa')).toEqual([]);
    expect(await s.storico()).toEqual([]);
  });

  it('storico e annulla: modifica, eliminazione, creazione, annullamento di un annullamento', async () => {
    const s = await nuovo();
    await s.scrivi('spesa', 's1', cena);
    await s.scrivi('spesa', 's1', { centesimi: 6000, titolo: 'Cena' });
    let v = await s.storico();
    expect(v.map((x) => x.azione)).toEqual(['modificato', 'creato']);
    expect(v[0]!.campi).toEqual(['centesimi']);
    await s.annulla(v[0]!.op);
    expect(s.uno('spesa', 's1')!.dati.centesimi).toBe(5000);
    v = await s.storico();
    expect(v.find((x) => x.op === v[1]!.op)!.annullata).toBe(true);
    expect(await codice(s.annulla(v[1]!.op))).toBe('gia_annullata');
    await s.annulla(v[0]!.op);
    expect(s.uno('spesa', 's1')!.dati.centesimi).toBe(6000);
    expect((await s.storico()).filter((x) => x.annullata)).toHaveLength(1);
    await s.elimina('spesa', 's1');
    await s.annulla((await s.storico())[0]!.op);
    expect(s.uno('spesa', 's1')).toBeDefined();
    await s.annulla((await s.storico()).at(-1)!.op);
    expect(s.uno('spesa', 's1')).toBeUndefined();
  });

  it('non annulla una modifica se quel campo è cambiato di nuovo', async () => {
    const s = await nuovo();
    await s.scrivi('spesa', 's1', cena);
    await s.scrivi('spesa', 's1', { titolo: 'A' });
    const op = (await s.storico())[0]!.op;
    await s.scrivi('spesa', 's1', { titolo: 'B' });
    expect(await codice(s.annulla(op))).toBe('modificata_dopo');
    expect(s.uno('spesa', 's1')!.dati.titolo).toBe('B');
  });

  it('voti e profili solo a proprio nome; rivotare dopo aver tolto il voto', async () => {
    const s = await nuovo();
    await s.scrivi('voto', 'cena29:antonio', { attivita: 'cena29', persona: 'antonio', luogo: 'fiore' });
    expect(await codice(s.scrivi('voto', 'cena29:giulio', { attivita: 'cena29', persona: 'giulio', luogo: 'fiore' }))).toBe('non_permesso');
    expect(await codice(s.scrivi('profilo', 'giulio', { telefono: '000' }))).toBe('non_permesso');
    await s.elimina('voto', 'cena29:antonio');
    await s.scrivi('voto', 'cena29:antonio', { attivita: 'cena29', persona: 'antonio', luogo: 'cosimo' });
    expect(s.uno('voto', 'cena29:antonio')!.dati.luogo).toBe('cosimo');
  });

  it("rimettere mano a un'attività riportata all'originale riparte da zero", async () => {
    const s = await nuovo();
    await s.scrivi('attivita', 'trani', { saltata: true, inizio: '10:00' });
    await s.elimina('attivita', 'trani');
    await s.scrivi('attivita', 'trani', { inizio: '11:00' });
    expect(s.uno('attivita', 'trani')!.dati).toEqual({ inizio: '11:00' });
  });

  it('documenti: si riaprono, i privati spariscono uscendo, gli altri no', async () => {
    const s = await nuovo('documenti');
    const mio = await s.caricaDocumento(PDF, { titolo: 'Biglietto', persona: 'antonio', visibilita: 'privato' });
    const nostro = await s.caricaDocumento(PDF, { titolo: 'Prenotazione', persona: 'antonio', visibilita: 'gruppo', testoQr: 'QR' });
    expect(s.documentiOffline()).toEqual({ salvati: 2, totale: 2 });
    expect(await (await s.apriDocumento(mio))!.text()).toContain('biglietto finto');
    expect(await codice(s.caricaDocumento(new Blob(['ciao']), { titolo: 'x', persona: 'antonio', visibilita: 'gruppo' }))).toBe('file_non_ammesso');
    expect(await codice(s.caricaDocumento(PDF, { titolo: 'x', persona: 'giulio', visibilita: 'gruppo' }))).toBe('non_permesso');
    await s.esci();
    expect(s.sessione()).toBeNull();
    expect(s.tutti('documento')).toEqual([]);
    await s.entra({ codice: 'x', persona: 'valentina' });
    expect(s.tutti('documento').map((d) => d.id)).toEqual([nostro]);
    expect(await s.apriDocumento(mio)).toBeNull();
    expect((await s.storico()).map((v) => v.id)).toEqual([nostro]);
    await s.esci();
    await s.entra({ codice: 'x', persona: 'antonio' });
    expect(s.tutti('documento').map((d) => d.id)).toEqual([nostro]);
  });

  it('due schede dello stesso telefono vedono le stesse cose', async () => {
    const a = await nuovo('schede'), b = await nuovo('schede', null);
    await a.scrivi('voceSpesa', 'pane', { testo: 'Pane', preso: false });
    await expect.poll(() => b.tutti('voceSpesa').length).toBe(1);
    await Promise.all([a.scrivi('voceSpesa', 'pane', { preso: true }), b.scrivi('voceSpesa', 'pane', { chi: 'giulio' })]);
    await expect.poll(() => [a, b].map((s) => s.uno('voceSpesa', 'pane')!.dati)).toEqual(Array(2).fill({ testo: 'Pane', preso: true, chi: 'giulio' }));
  });

  it('elimina tutto', async () => {
    const s = await nuovo();
    await s.scrivi('spesa', 's1', cena);
    await s.eliminaTutto('qualsiasi');
    expect(s.sessione()).toBeNull();
    await s.entra({ codice: 'x', persona: 'antonio' });
    expect(s.tutti('spesa')).toEqual([]);
  });

  it('ciò che serve il server lo dice in italiano', async () => {
    const s = await nuovo();
    await expect(s.notificaDiProva()).rejects.toThrow('Funzione disponibile solo con i dati condivisi');
    await expect(s.creaCodiceWidget()).rejects.toThrow('Funzione disponibile');
    await s.pianificaNotifiche([]);
    await s.pubblicaWidget([]);
    expect(await s.attivaPush({} as ServiceWorkerRegistration)).toBe('non supportate');
  });
});
