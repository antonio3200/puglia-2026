// I controlli sono scritti due volte, in TypeScript (messaggio immediato) e in SQL (protezione vera): qui devono dire la stessa cosa.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { controllaDati, controllaPermesso } from '../../src/core/valida';
import { applica, uguali, type Campi, type Grezzo } from '../../src/core/unione';
import type { TipoRecord } from '../../src/tipi';
import { indietro } from '../copia-condivisi.mjs';
import { avviaServer, chiamate, documento, randomUUID, spesa, type Server } from './aiuti';

let s: Server;
let c: ReturnType<typeof chiamate>;
let token: string;
beforeAll(async () => { s = await avviaServer({ porta: 0, silenzioso: true }); c = chiamate(s); token = (await c.membro('antonio')).token; }, 60_000);
afterAll(() => s.chiudi());

const ID = randomUUID();
const quote = (q: object, altro: object = {}) => spesa({ divisione: 'personalizzata', partecipanti: ['antonio', 'giulio'], quote: q, ...altro });
const CASI: [string, TipoRecord, string, object, boolean][] = [
  ['spesa giusta', 'spesa', 's', spesa(), true],
  ['quote giuste', 'spesa', 's', quote({ antonio: 1000, giulio: 4000 }), true],
  ['quota zero', 'spesa', 's', quote({ antonio: 0, giulio: 5000 }), true],
  ['quota mancante che vale zero', 'spesa', 's', quote({ giulio: 5000 }), true],
  ['un centesimo', 'spesa', 's', spesa({ centesimi: 1 }), true],
  ['importo massimo', 'spesa', 's', spesa({ centesimi: 100_000_000 }), true],
  ['importo oltre il massimo', 'spesa', 's', spesa({ centesimi: 100_000_001 }), false],
  ['importo zero', 'spesa', 's', spesa({ centesimi: 0 }), false],
  ['importo negativo', 'spesa', 's', spesa({ centesimi: -5 }), false],
  ['mezzo centesimo', 'spesa', 's', spesa({ centesimi: 10.5 }), false],
  ['importo come testo', 'spesa', 's', spesa({ centesimi: '5000' }), false],
  ['importo mancante', 'spesa', 's', spesa({ centesimi: undefined }), false],
  ['quote sotto il totale', 'spesa', 's', quote({ antonio: 1000, giulio: 3999 }), false],
  ['quote sopra il totale', 'spesa', 's', quote({ antonio: 1001, giulio: 4000 }), false],
  ['quota negativa che pareggia', 'spesa', 's', quote({ antonio: -1000, giulio: 6000 }), false],
  ['quota di chi non partecipa', 'spesa', 's', quote({ antonio: 1000, filippo: 4000 }), false],
  ['quote mancanti', 'spesa', 's', quote({}, { quote: undefined }), false],
  ['quote come elenco', 'spesa', 's', quote([5000]), false],
  ['nessun partecipante', 'spesa', 's', spesa({ partecipanti: [] }), false],
  ['partecipanti come testo', 'spesa', 's', spesa({ partecipanti: 'antonio' }), false],
  ['partecipante sconosciuto', 'spesa', 's', spesa({ partecipanti: ['antonio', 'pippo'] }), false],
  ['partecipante doppio', 'spesa', 's', spesa({ partecipanti: ['antonio', 'antonio'] }), false],
  ['pagante sconosciuto', 'spesa', 's', spesa({ pagatoDa: 'pippo' }), false],
  ['pagante mancante', 'spesa', 's', spesa({ pagatoDa: undefined }), false],
  ['divisione inventata', 'spesa', 's', spesa({ divisione: 'boh' }), false],
  ['categoria inventata', 'spesa', 's', spesa({ categoria: 'boh' }), false],
  ['titolo di soli spazi', 'spesa', 's', spesa({ titolo: '  ' }), false],
  ['data impossibile', 'spesa', 's', spesa({ data: '2026-02-30' }), false],
  ['data scritta male', 'spesa', 's', spesa({ data: '29/12/2026' }), false],
  ['rimborso giusto', 'rimborso', 'r', { da: 'giulio', a: 'antonio', centesimi: 100, data: '2026-12-30' }, true],
  ['rimborso a se stessi', 'rimborso', 'r', { da: 'giulio', a: 'giulio', centesimi: 100, data: '2026-12-30' }, false],
  ['rimborso senza importo', 'rimborso', 'r', { da: 'giulio', a: 'antonio', data: '2026-12-30' }, false],
  ['voto giusto', 'voto', 'cena:antonio', { attivita: 'cena', persona: 'antonio', luogo: 'x' }, true],
  ['voto senza luogo', 'voto', 'cena:antonio', { attivita: 'cena', persona: 'antonio' }, false],
  ['voto con id di un altro', 'voto', 'cena:giulio', { attivita: 'cena', persona: 'antonio', luogo: 'x' }, false],
  ['profilo mio', 'profilo', 'antonio', { telefono: '0' }, true],
  ['profilo altrui', 'profilo', 'giulio', { telefono: '0' }, false],
  ['casa', 'casa', 'casa', { nome: 'x' }, true],
  ['seconda casa', 'casa', 'casa2', { nome: 'x' }, false],
  ['scenario sei', 'impostazioni', 'impostazioni', { scenario: 'sei' }, true],
  ['scenario sette', 'impostazioni', 'impostazioni', { scenario: 'sette' }, false],
  ['documento giusto', 'documento', ID, documento('antonio', ID), true],
  ['documento con percorso altrui', 'documento', ID, documento('antonio', ID, { percorso: `puglia-2026/giulio/${ID}` }), false],
  ['documento troppo grande', 'documento', ID, documento('antonio', ID, { byte: 10485761 }), false],
  ['documento di tipo vietato', 'documento', ID, documento('antonio', ID, { mime: 'text/html' }), false],
  ['documento di un altro', 'documento', ID, documento('giulio', ID), false],
  ['documento senza visibilità', 'documento', ID, documento('antonio', ID, { visibilita: undefined }), false],
  ['prenotazione', 'prenotazione', 'p', { titolo: 'Fiore', stato: 'da fare' }, true],
  ['nota smisurata', 'prenotazione', 'p', { titolo: 'x', nota: 'x'.repeat(50_000) }, false],
];

it.each(CASI)('%s', async (_nome, tipo, id, dati, atteso) => {
  const campi = JSON.parse(JSON.stringify(dati)) as Campi;
  let telefono = true;
  try { controllaPermesso(tipo, id, campi, 'antonio'); controllaDati(tipo, id, campi); } catch { telefono = false; }
  const r = await c.applica(token, tipo, id, campi);
  expect({ telefono, server: r.stato === 200 }).toEqual({ telefono: atteso, server: atteso });
  if (!atteso) expect(r.corpo.hint).toMatch(/^non_(valido|permesso)$/);
  else await c.applica(token, tipo, id, {}, 'elimina');
});

it('400 sequenze casuali: telefono e database arrivano allo stesso risultato', async () => {
  let seme = 1;
  const a = (n: number) => { seme = (seme * 48271) % 2147483647; return seme % n; };
  const valori = [null, 1, 'x', true, { a: 1, b: [1, 2] }, { b: [1, 2], a: 1 }, [1], ''];
  const telefono = new Map<string, Grezzo>();
  for (let i = 0; i < 400; i++) {
    const id = `v${a(5)}`;
    const azione = (['crea', 'modifica', 'modifica', 'elimina', 'ripristina'] as const)[a(5)]!;
    const campi = azione === 'crea' || azione === 'modifica' ? Object.fromEntries(Array.from({ length: a(3) + 1 }, () => [`k${a(3)}`, valori[a(valori.length)]])) : {};
    const mio = applica(telefono.get(id), { azione, campi }, { tipo: 'prenotazione', id }, 'antonio', '');
    const id_op = randomUUID();
    const suo = await c.applica(token, 'prenotazione', id, campi, azione, id_op);
    if (!mio) { expect(suo.corpo).toMatchObject({ hint: 'non_trovato' }); continue; }
    telefono.set(id, mio.rec);
    expect({ dati: suo.corpo.dati, eliminato: suo.corpo.eliminato }).toEqual({ dati: mio.rec.dati, eliminato: mio.rec.eliminato });
    expect(uguali(suo.corpo.dati, mio.rec.dati)).toBe(true);
    const { rows: [op] } = await s.pg.query<{ azione: string; campi: string[]; effetto: boolean }>('select azione, campi, effetto from public.operazioni where op_id = $1', [id_op]);
    expect(op!.effetto).toBe(!!mio.effetto);
    if (mio.effetto) expect({ azione: op!.azione, campi: [...op!.campi].sort() }).toEqual({ azione: mio.effetto.azione, campi: [...mio.effetto.campi].sort() });
  }
});

it('i conti usati dal widget sono la copia esatta di quelli dell’app', () => { expect(indietro()).toEqual([]); });
