// L'attività segreta: sorteggio, riserbo fino al concerto, attacco comune.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { avviaServer, chiamate, type Server } from './aiuti';

let s: Server;
let c: ReturnType<typeof chiamate>;
beforeAll(async () => { s = await avviaServer({ porta: 0, silenzioso: true }); c = chiamate(s); }, 60_000);
afterAll(() => s.chiudi());
beforeEach(() => s.azzera());

const IN_VIAGGIO = ['filippo', 'giulio', 'raffaella', 'fabiana'];
const SUONO = 'QUJD'.repeat(700);
const tutti = async () => Promise.all(IN_VIAGGIO.map(async (p) => ({ p, token: (await c.membro(p)).token })));

describe('la banda', () => {
  it('quattro tagliandi, quattro strumenti diversi, e ripetere non ripesca', async () => {
    const g = await tutti(), presi: string[] = [];
    for (const { token } of g) {
      const a = (await c.rpc(token, 'riscatta_parte')).corpo;
      const b = (await c.rpc(token, 'riscatta_parte')).corpo;
      expect(b.mia).toEqual(a.mia);
      expect(a.mia.testo.length).toBeGreaterThan(5);
      presi.push(a.mia.strumento);
    }
    expect(new Set(presi).size).toBe(4);
  });

  it('gli altri vedono quanti hanno consegnato, mai chi né cosa', async () => {
    const g = await tutti();
    const mio = (await c.rpc(g[0]!.token, 'riscatta_parte')).corpo.mia;
    const r = await c.rpc(g[0]!.token, 'consegna_parte', { p_suono: SUONO });
    expect(r.stato).toBe(200);
    const visto = (await c.rpc(g[1]!.token, 'banda')).corpo;
    expect(Object.keys(visto.suoni)).toEqual([mio.strumento]);
    expect(visto.chi).toBeNull();
    expect(JSON.stringify(visto)).not.toContain('filippo');
    expect(JSON.stringify(visto)).not.toContain(mio.titolo);
    for (const t of ['banda', 'missioni', 'concerti']) expect((await c.leggi(g[1]!.token, t)).stato).toBeGreaterThanOrEqual(400);
  });

  it('chi segue da casa vede il palco ma non ha una parte', async () => {
    const { token } = await c.membro('antonio');
    expect((await c.rpc(token, 'banda')).corpo).toMatchObject({ posti: 4, mia: null, pronta: false });
    for (const [f, d] of [['riscatta_parte', {}], ['telefono_pronto', { p_via: true }]] as const) expect((await c.rpc(token, f, d)).stato).toBeGreaterThanOrEqual(400);
  });

  it('senza tagliando non si consegna, e i file enormi restano fuori', async () => {
    const [a] = await tutti();
    expect((await c.rpc(a!.token, 'consegna_parte', { p_suono: SUONO })).stato).toBeGreaterThanOrEqual(400);
    await c.rpc(a!.token, 'riscatta_parte');
    for (const x of ['', 'corto', 'A'.repeat(300_000)]) expect((await c.rpc(a!.token, 'consegna_parte', { p_suono: x })).stato).toBeGreaterThanOrEqual(400);
  });

  it('al quarto telefono pronto parte un attacco uguale per tutti, poi si scopre chi era chi', async () => {
    const g = await tutti();
    for (const { token } of g) { await c.rpc(token, 'riscatta_parte'); await c.rpc(token, 'consegna_parte', { p_suono: SUONO }); }
    for (const { token } of g.slice(0, 3)) expect((await c.rpc(token, 'telefono_pronto', { p_via: false })).corpo.attacco).toBeNull();
    const ultimo = (await c.rpc(g[3]!.token, 'telefono_pronto', { p_via: false })).corpo;
    const primo = (await c.rpc(g[0]!.token, 'banda')).corpo;
    expect(ultimo.attacco).toBeTruthy();
    expect(primo.attacco).toBe(ultimo.attacco);
    expect(Date.parse(ultimo.attacco) - Date.parse(ultimo.adesso)).toBeGreaterThan(5000);
    await s.pg.query(`update privato.concerti set attacco = now() - interval '5 minutes'`);
    const dopo = (await c.rpc(g[0]!.token, 'banda')).corpo;
    expect(Object.values(dopo.chi as Record<string, { persona: string }>).map((x) => x.persona).sort()).toEqual([...IN_VIAGGIO].sort());
  }, 20_000);

  it('eliminare tutto porta via anche la banda', async () => {
    const [a] = await tutti();
    await c.rpc(a!.token, 'riscatta_parte');
    await s.pg.query(`select privato.prima_di_eliminare('puglia-2026')`);
    expect((await s.pg.query('select 1 from privato.banda')).rows).toEqual([]);
  });
});
