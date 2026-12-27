import { describe, expect, it } from 'vitest';
import type { PersonaId, Rec, Rimborso, Spesa } from '../../tipi';
import {
  PERSONE, bonifici, csvSpese, dividiInParti, formattaEuro, leggiEuro, quote, riepilogo, saldi, testoSaldo,
} from '../conti';

const CINQUE: PersonaId[] = ['antonio', 'valentina', 'filippo', 'giulio', 'raffaella'];
const SEI: PersonaId[] = [...CINQUE, 'fabiana'];

let contatore = 0;
function spesa(campi: Partial<Spesa>, eliminato = false): Rec<'spesa'> {
  return {
    id: `s${++contatore}`, tipo: 'spesa', eliminato, autore: 'antonio', aggiornatoIl: '2026-12-29T10:00:00.000Z',
    dati: {
      titolo: 'Prova', centesimi: 1000, categoria: 'cibo', pagatoDa: 'antonio', divisione: 'uguale',
      partecipanti: CINQUE, data: '2026-12-29', ...campi,
    },
  };
}
function rimborso(campi: Partial<Rimborso>, eliminato = false): Rec<'rimborso'> {
  return {
    id: `r${++contatore}`, tipo: 'rimborso', eliminato, autore: 'antonio', aggiornatoIl: '2026-12-29T10:00:00.000Z',
    dati: { da: 'filippo', a: 'antonio', centesimi: 100, data: '2026-12-30', ...campi },
  };
}
const somma = (v: Iterable<number>) => [...v].reduce((a, b) => a + b, 0);
const treSpese = (partecipanti: PersonaId[]) => [
  spesa({ centesimi: 5000, pagatoDa: 'antonio', partecipanti }),
  spesa({ centesimi: 2000, pagatoDa: 'valentina', partecipanti }),
  spesa({ centesimi: 1000, pagatoDa: 'filippo', partecipanti }),
];

/** Generatore riproducibile (mulberry32): stesso seme, stessi casi. */
function casuale(seme: number) {
  let s = seme >>> 0;
  const n = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const intero = (min: number, max: number) => min + Math.floor(n() * (max - min + 1));
  const mescola = <T,>(a: readonly T[]) => {
    const c = [...a];
    for (let i = c.length - 1; i > 0; i--) { const j = intero(0, i); [c[i], c[j]] = [c[j]!, c[i]!]; }
    return c;
  };
  return { n, intero, mescola };
}

describe('esempio a cinque persone', () => {
  const spese = treSpese(CINQUE);
  it('ognuno deve 16,00 €', () => {
    const totale: Partial<Record<PersonaId, number>> = {};
    for (const s of spese) for (const [p, c] of Object.entries(quote(s.dati))) totale[p as PersonaId] = (totale[p as PersonaId] ?? 0) + c!;
    expect(totale).toEqual({ antonio: 1600, valentina: 1600, filippo: 1600, giulio: 1600, raffaella: 1600 });
  });
  it('saldi +34, +4, -6, -16, -16', () => {
    expect(saldi(spese, [])).toEqual({ antonio: 3400, valentina: 400, filippo: -600, giulio: -1600, raffaella: -1600, fabiana: 0 });
  });
  it('bastano quattro bonifici e chiudono tutto', () => {
    const s = saldi(spese, []);
    const b = bonifici(s);
    expect(b).toHaveLength(4);
    const dopo = saldi(spese, b.map((x) => rimborso(x)));
    expect(Object.values(dopo).every((v) => v === 0)).toBe(true);
  });
  it('riepilogo di Antonio', () => {
    expect(riepilogo('antonio', spese, [], CINQUE)).toEqual({ pagato: 5000, totale: 8000, media: 1600, saldo: 3400, divisioneSemplice: true });
  });
});

describe('le stesse spese a sei persone', () => {
  const spese = treSpese(SEI);
  it('la somma delle quote è esattamente 8000', () => {
    expect(somma(spese.flatMap((s) => Object.values(quote(s.dati)) as number[]))).toBe(8000);
  });
  it('la somma dei saldi è zero', () => {
    expect(somma(Object.values(saldi(spese, [])))).toBe(0);
  });
});

describe('passaggio da cinque a sei', () => {
  it('non altera spese, quote e saldi già registrati', () => {
    const spese = treSpese(CINQUE);
    const prima = structuredClone(spese);
    const s5 = saldi(spese, []);
    const r5 = riepilogo('antonio', spese, [], CINQUE);
    const r6 = riepilogo('antonio', spese, [], SEI);
    expect(spese).toEqual(prima);
    expect(saldi(spese, [])).toEqual(s5);
    expect(s5.fabiana).toBe(0);
    expect(r6.saldo).toBe(r5.saldo);
    // la spesa resta divisa per cinque: la media a sei non spiega più il saldo
    expect(r6.divisioneSemplice).toBe(false);
  });
  it('spese miste: ognuna mantiene i propri partecipanti', () => {
    const spese = [spesa({ centesimi: 5000, partecipanti: CINQUE }), spesa({ centesimi: 6000, partecipanti: SEI, pagatoDa: 'fabiana' })];
    expect(saldi(spese, [])).toEqual({ antonio: 3000, valentina: -2000, filippo: -2000, giulio: -2000, raffaella: -2000, fabiana: 5000 });
  });
});

describe('resti', () => {
  it('10,00 € in tre: 3,34 a uno, 3,33 agli altri', () => {
    const q = quote(spesa({ centesimi: 1000, partecipanti: ['antonio', 'valentina', 'filippo'] }).dati);
    expect(Object.values(q).sort()).toEqual([333, 333, 334]);
  });
  it("non dipende dall'ordine dei partecipanti, dal titolo o da chi paga", () => {
    const { mescola, intero } = casuale(7);
    for (let i = 0; i < 500; i++) {
      const centesimi = intero(1, 99999);
      const a = quote(spesa({ centesimi, partecipanti: SEI, titolo: 'A', pagatoDa: 'giulio' }).dati);
      const b = quote(spesa({ centesimi, partecipanti: mescola(SEI), titolo: 'B', pagatoDa: 'antonio' }).dati);
      expect(b).toEqual(a);
    }
  });
  it('il centesimo in più non tocca sempre alla stessa persona', () => {
    const extra = new Set<string>();
    for (let c = 1000; c < 1100; c++) {
      const q = quote(spesa({ centesimi: c, partecipanti: CINQUE }).dati);
      const min = Math.min(...(Object.values(q) as number[]));
      for (const [p, v] of Object.entries(q)) if (v! > min) extra.add(p);
    }
    expect(extra.size).toBe(5);
  });
  it('meno centesimi che persone', () => {
    const q = quote(spesa({ centesimi: 2, partecipanti: CINQUE }).dati);
    expect(somma(Object.values(q) as number[])).toBe(2);
    expect(Math.max(...(Object.values(q) as number[]))).toBe(1);
  });
});

describe('divisioni personalizzate, rimborsi, eliminazioni', () => {
  it('quote personalizzate rispettate alla lettera', () => {
    const s = spesa({ centesimi: 4500, divisione: 'personalizzata', partecipanti: ['antonio', 'valentina', 'filippo'], quote: { antonio: 500, valentina: 1500, filippo: 2500 } });
    expect(quote(s.dati)).toEqual({ antonio: 500, valentina: 1500, filippo: 2500 });
    expect(saldi([s], [])).toMatchObject({ antonio: 4000, valentina: -1500, filippo: -2500 });
    expect(riepilogo('antonio', [s], [], CINQUE).divisioneSemplice).toBe(false);
  });
  it('quote che non fanno il totale: errore, e la spesa non sporca i saldi', () => {
    const s = spesa({ centesimi: 4500, divisione: 'personalizzata', partecipanti: ['antonio', 'valentina'], quote: { antonio: 500, valentina: 1500 } });
    expect(() => quote(s.dati)).toThrow();
    expect(Object.values(saldi([s], [])).every((v) => v === 0)).toBe(true);
  });
  it('chi paga può non partecipare', () => {
    const s = spesa({ centesimi: 3000, pagatoDa: 'antonio', partecipanti: ['valentina', 'filippo'] });
    expect(saldi([s], [])).toMatchObject({ antonio: 3000, valentina: -1500, filippo: -1500 });
  });
  it('un rimborso riduce il debito', () => {
    const spese = treSpese(CINQUE);
    const s = saldi(spese, [rimborso({ da: 'giulio', a: 'antonio', centesimi: 1600 })]);
    expect(s).toMatchObject({ antonio: 1800, giulio: 0 });
    expect(somma(Object.values(s))).toBe(0);
    expect(riepilogo('giulio', spese, [rimborso({ da: 'giulio', a: 'antonio', centesimi: 1600 })], CINQUE)).toMatchObject({ pagato: 0, saldo: 0, divisioneSemplice: false });
  });
  it('spese e rimborsi eliminati non contano', () => {
    const spese = [...treSpese(CINQUE), spesa({ centesimi: 99999 }, true)];
    expect(saldi(spese, [rimborso({}, true)])).toMatchObject({ antonio: 3400 });
    expect(riepilogo('antonio', spese, [rimborso({}, true)], CINQUE).totale).toBe(8000);
  });
});

describe('prove casuali', () => {
  const { intero, mescola, n } = casuale(2026);
  function spesaCasuale(persone: PersonaId[]): Rec<'spesa'> {
    const partecipanti = mescola(persone).slice(0, intero(1, persone.length));
    const centesimi = intero(1, 50000);
    if (n() < 0.35) {
      const q: Partial<Record<PersonaId, number>> = {};
      let resto = centesimi;
      partecipanti.forEach((p, i) => { const v = i === partecipanti.length - 1 ? resto : intero(0, resto); q[p] = v; resto -= v; });
      return spesa({ centesimi, partecipanti, divisione: 'personalizzata', quote: q, pagatoDa: persone[intero(0, persone.length - 1)]! });
    }
    return spesa({ centesimi, partecipanti, pagatoDa: persone[intero(0, persone.length - 1)]! });
  }

  it('5000 spese: quote intere, mai negative, somma uguale al totale, differenza massima 1 centesimo', () => {
    for (let i = 0; i < 5000; i++) {
      const s = spesaCasuale(n() < 0.5 ? CINQUE : SEI);
      const v = Object.values(quote(s.dati)) as number[];
      if (v.some((x) => !Number.isInteger(x) || x < 0) || somma(v) !== s.dati.centesimi) throw new Error(JSON.stringify(s));
      if (s.dati.divisione === 'uguale' && Math.max(...v) - Math.min(...v) > 1) throw new Error(JSON.stringify(s));
    }
  });

  it('3000 viaggi: saldi a somma zero, bonifici che azzerano tutto, al massimo n-1', () => {
    for (let i = 0; i < 3000; i++) {
      const persone = n() < 0.5 ? CINQUE : SEI;
      const spese = Array.from({ length: intero(0, 12) }, () => spesaCasuale(persone));
      const rimborsi = Array.from({ length: intero(0, 3) }, () => {
        const [da, a] = mescola(persone); return rimborso({ da: da!, a: a!, centesimi: intero(1, 9000) });
      });
      const s = saldi(spese, rimborsi);
      expect(somma(Object.values(s))).toBe(0);
      const b = bonifici(s);
      const attivi = Object.values(s).filter((v) => v !== 0).length;
      expect(b.length).toBeLessThanOrEqual(Math.max(0, attivi - 1));
      const dopo = saldi(spese, [...rimborsi, ...b.map((x) => rimborso(x))]);
      expect(Object.values(dopo).every((v) => v === 0)).toBe(true);
      expect(b.every((x) => x.centesimi > 0 && Number.isInteger(x.centesimi) && x.da !== x.a)).toBe(true);
    }
  });

  it('il numero di bonifici è il minimo: confronto con una ricerca esaustiva', () => {
    /** Forza bruta indipendente: ogni debitore a turno salda con ogni creditore, si tiene il minimo. */
    function minimo(v: number[]): number {
      const i = v.findIndex((x) => x !== 0);
      if (i < 0) return 0;
      let m = Infinity;
      for (let j = i + 1; j < v.length; j++) {
        if (v[j]! * v[i]! < 0) { const c = [...v]; c[j]! += c[i]!; c[i] = 0; m = Math.min(m, 1 + minimo(c)); }
      }
      return m;
    }
    for (let i = 0; i < 1500; i++) {
      // importi piccoli apposta: così capitano spesso gruppi che si chiudono tra loro
      const v = Array.from({ length: 5 }, () => intero(-4, 4));
      v.push(-somma(v));
      const s = Object.fromEntries(PERSONE.map((p, k) => [p, v[k]!])) as Record<PersonaId, number>;
      expect(bonifici(s).length).toBe(minimo(v));
    }
  });
});

describe('bonifici', () => {
  it('trova le coppie che si chiudono tra loro, dove il metodo goloso sbaglia', () => {
    const b = bonifici({ antonio: 500, valentina: 400, filippo: 300, giulio: -700, raffaella: -500, fabiana: 0 });
    expect(b).toHaveLength(3);
    expect(b).toContainEqual({ da: 'raffaella', a: 'antonio', centesimi: 500 });
  });
  it('nessun debito, nessun bonifico', () => {
    expect(bonifici(saldi([], []))).toEqual([]);
  });
  it('rifiuta saldi che non fanno zero', () => {
    expect(() => bonifici({ antonio: 100, valentina: 0, filippo: 0, giulio: 0, raffaella: 0, fabiana: 0 })).toThrow();
  });
});

describe('euro', () => {
  it('scrive', () => {
    expect(formattaEuro(3400)).toBe('34,00 €');
    expect(formattaEuro(5)).toBe('0,05 €');
    expect(formattaEuro(0)).toBe('0,00 €');
    expect(formattaEuro(-1250)).toBe('-12,50 €');
    expect(formattaEuro(123456789)).toBe('1.234.567,89 €');
  });
  it.each([
    ['34,5', 3450], ['34', 3400], ['34.50', 3450], ['34,50 €', 3450], ['€ 12', 1200], ['1.234,56', 123456], ['1.234', 123400],
    ['1234,5', 123450], [' 7 ', 700], [',50', 50], ['0,05', 5], ['34,', 3400], ['0', 0], ['12.5', 1250], ['19,99', 1999], ['1,15', 115],
  ])('legge %s', (testo, atteso) => { expect(leggiEuro(testo)).toBe(atteso); });
  it.each(['', 'abc', '3,456', '-5', '1,2,3', '1.23,4', '12.34.56', '€', ',', '9999999999999'])('rifiuta %s', (testo) => {
    expect(leggiEuro(testo)).toBeNull();
  });
  it('andata e ritorno', () => {
    for (let c = 0; c < 20000; c += 7) expect(leggiEuro(formattaEuro(c))).toBe(c);
  });
  it('testo del saldo', () => {
    expect(testoSaldo(3400)).toBe('Devi ricevere 34,00 €');
    expect(testoSaldo(-1600)).toBe('Devi dare 16,00 €');
    expect(testoSaldo(0)).toBe('Sei in pari');
  });
});

describe('divisione in parti', () => {
  const uno = (chi: PersonaId[]) => Object.fromEntries(chi.map((p) => [p, 1]));
  it('una parte a testa è identica alle parti uguali', () => {
    for (let c = 1; c < 3000; c++) for (const chi of [SEI, CINQUE, SEI.slice(1, 4), SEI.slice(2, 4)]) expect(dividiInParti(c, uno(chi))).toEqual(quote(spesa({ centesimi: c, partecipanti: chi }).dati));
  });
  it('due parti pagano il doppio e la somma torna sempre', () => {
    expect(dividiInParti(9000, { antonio: 2, filippo: 1 })).toEqual({ antonio: 6000, filippo: 3000 });
    for (let c = 1; c < 4000; c += 3) { const q = dividiInParti(c, { antonio: 2, valentina: 1, giulio: 3, fabiana: 1 }); expect(Object.values(q).reduce((a, b) => a + b!, 0)).toBe(c); for (const [p, n] of [['antonio', 2], ['valentina', 1], ['giulio', 3]] as const) expect(Math.abs(q[p]! - (c * n) / 7)).toBeLessThan(1); }
  });
  it('rifiuta divisioni senza senso', () => { for (const x of [{}, { antonio: 0 }, { antonio: 1.5 }]) expect(() => dividiInParti(100, x)).toThrow(RangeError); });
});

describe('csv', () => {
  const nomi = { antonio: 'Antonio', valentina: 'Valentina', filippo: 'Filippo', giulio: 'Giulio', raffaella: 'Raffaella', fabiana: 'Fabiana' };
  it('si apre in un foglio di calcolo italiano', () => {
    const csv = csvSpese([spesa({ titolo: 'Cena; "da Fiore"', centesimi: 5000 }), spesa({ titolo: 'via' }, true)], [rimborso({ centesimi: 250 })], nomi);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('\r\n');
    expect(csv).toContain('"Cena; ""da Fiore"""');
    expect(csv).toContain('50,00');
    expect(csv).toContain('2,50');
    expect(csv).not.toContain('via');
    const righe = csv.trim().split('\r\n');
    expect(new Set(righe.slice(0, 1).map((r) => r.split(';').length)).size).toBe(1);
  });
  it('un titolo non diventa mai una formula', () => {
    for (const t of ['=1+1', '+39', '-2', '@x', '\t=1']) {
      const titolo = csvSpese([spesa({ titolo: t })], [], nomi).split('\r\n')[1]!.split(';')[2]!;
      expect(titolo).toBe(`'${t}`);
    }
  });
});
