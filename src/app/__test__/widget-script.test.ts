// Lo script gira dentro Scriptable: qui un suo sostituto minimo, per ogni formato e situazione.
import { describe, expect, it } from 'vitest';
import { scriptWidget } from '../widget-script';

const t = (titolo: string, inizio: string, fine: string) => ({ titolo, inizio, fine, luogo: 'Qui' });
const DATI = {
  tappe: [t('Trani', '2026-12-29T14:00:00Z', '2026-12-29T17:00:00Z'), t('Da Trani a Bari, 45 km', '2026-12-29T17:00:00Z', '2026-12-29T18:00:00Z'), t('Panzerotto', '2026-12-29T18:45:00Z', '2026-12-29T20:00:00Z'), t('Polignano', '2026-12-30T08:00:00Z', '2026-12-30T11:00:00Z')],
  saldo: 3400, mossa: 'Valentina ti deve 14,00 €', banda: { consegnate: 3, mia: null }, aggiornato: '2026-12-29T15:00:00Z',
};

async function gira(famiglia: string, quando: string, rete: 'ok' | 'giu' | 401 = 'ok', memoria: string | null = null) {
  const scritte: string[] = [], archivio = new Map<string, string>(memoria ? [['/puglia-widget.json', memoria]] : []);
  let archi = 0, accesi = 0, widget: Record<string, unknown> | null = null;
  const pila = (): Record<string, unknown> => ({
    addText: (x: string) => { if (typeof x !== 'string' || /undefined|NaN|null/.test(x)) throw new Error(`testo sbagliato: ${x}`); scritte.push(x); return { centerAlignText() {} }; },
    addDate: () => { scritte.push('[conto alla rovescia]'); return { applyRelativeStyle() {} }; },
    addStack: pila, addSpacer() {}, layoutVertically() {}, topAlignContent() {}, centerAlignContent() {}, setPadding() {}, addImage: () => ({ centerAlignImage() {} }), async presentMedium() {},
  });
  class Finta extends Date { constructor(...a: [] | [string | number]) { super(...((a.length ? a : [Date.parse(quando)]) as [number])); } static override now() { return Date.parse(quando); } }
  const quandoForma = (d: Date, f: string) => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', ...(f === 'HH:mm' ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'long', day: 'numeric' }) }).format(d);
  const globali = {
    Date: Finta, config: { widgetFamily: famiglia, runsInWidget: true },
    FileManager: { local: () => ({ documentsDirectory: () => '', joinPath: (a: string, b: string) => `${a}/${b}`, fileExists: (f: string) => archivio.has(f), readString: (f: string) => archivio.get(f), writeString: (f: string, x: string) => archivio.set(f, x), remove: (f: string) => archivio.delete(f) }) },
    Request: class { response = { statusCode: rete === 401 ? 401 : 200 }; async loadJSON() { if (rete === 'giu') throw new Error('rete'); return structuredClone(DATI); } },
    ListWidget: class { constructor() { Object.assign(this, pila()); } }, LinearGradient: class {}, Color: class {}, Size: class {}, Point: class {}, Rect: class {},
    Font: new Proxy({}, { get: () => () => ({}) }), DateFormatter: class { dateFormat = ''; string(d: Date) { return quandoForma(d, this.dateFormat); } },
    Path: class { move() {} addLine() {} addCurve() {} },
    DrawContext: class { setStrokeColor() {} setFillColor() {} setLineWidth() {} addPath() {} strokePath() { archi++; } fillEllipse() { accesi++; } getImage() { return {}; } },
    Script: { setWidget: (w: Record<string, unknown>) => { widget = w; }, complete() {} },
  };
  const Asincrona = Object.getPrototypeOf(async () => {}).constructor as new (...a: string[]) => (...a: unknown[]) => Promise<void>;
  await new Asincrona(...Object.keys(globali), scriptWidget('prova'))(...Object.values(globali));
  return { scritte, testo: scritte.join(' | '), archi, accesi: accesi / 9, widget: widget as unknown as { url: string; refreshAfterDate?: Date }, archivio };
}

describe('script per iPhone', () => {
  for (const f of ['small', 'medium', 'large', 'accessoryInline', 'accessoryCircular', 'accessoryRectangular', 'extraLarge'])
    for (const q of ['2026-12-27T10:00:00Z', '2026-12-29T15:00:00Z', '2026-12-30T09:00:00Z', '2027-01-02T10:00:00Z'])
      it(`${f}, ${q.slice(5, 16)}`, async () => { const r = await gira(f, q); expect(r.scritte.length).toBeGreaterThan(0); expect(r.widget.url).toMatch(/^https:/); });

  it('mostra la prossima tappa, il saldo, la mossa e gli archi del giorno', async () => {
    const r = await gira('medium', '2026-12-29T18:00:00Z');
    expect(r.testo).toContain('Panzerotto'); expect(r.testo).toContain('Ricevi 34,00 €'); expect(r.testo).toContain('Valentina ti deve'); expect(r.testo).toContain('Banda: 3 su 6');
    expect([r.archi, r.accesi]).toEqual([2, 1]);
  });
  it('senza rete va avanti da solo con i dati salvati e lo dice', async () => {
    const r = await gira('medium', '2026-12-29T20:30:00Z', 'giu', JSON.stringify(DATI));
    expect(r.testo).toContain('Polignano'); expect(r.testo).toContain('Conti delle 16:00');
  });
  it('senza rete e senza dati, o con il codice scollegato, dice cosa fare', async () => {
    expect((await gira('small', '2026-12-29T15:00:00Z', 'giu')).testo).toContain('con la rete');
    const r = await gira('small', '2026-12-29T15:00:00Z', 401, JSON.stringify(DATI));
    expect(r.testo).toContain('Codice cambiato'); expect(r.archivio.size).toBe(0);
  });
});
