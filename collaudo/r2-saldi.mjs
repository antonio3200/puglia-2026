// Secondo giro, I3 e I4: "Saldato" con doppio tocco, annulla e risalda, due telefoni
import { A1, SCATTI, lancia, telefono, entra, spesa, vai, saldiUI, ok, info, reset, cinque, chiudi } from './comune.mjs';
const quale = process.argv[2];
await reset(A1);
const b = await lancia();
const w = (t, ms) => t.p.waitForTimeout(ms);
const quanti = async (t) => { await vai(t, 'spese', 500); return t.p.getByRole('button', { name: 'Togli rimborso' }).count(); };
const rifiuti = async (t) => (await t.p.locator('.stato-rete').allInnerTexts()).join(' ').trim();
const bt = (t, riga) => (riga ? t.p.locator('.riga', { hasText: riga }) : t.p).getByRole('button', { name: 'Saldato' }).first();
const salda = async (t, riga) => { await vai(t, 'spese', 400); await bt(t, riga).click(); await w(t, 1600); };
const togliTutti = async (t) => { await vai(t, 'spese'); while (await t.p.getByRole('button', { name: 'Togli rimborso' }).count()) { await t.p.getByRole('button', { name: 'Togli rimborso' }).first().click(); await w(t, 700); } await w(t, 1500); };
const giulio = async (t) => { await vai(t, 'spese', 500); return ((await saldiUI(t)).find((x) => x.includes('Giulio')) ?? '?').replace(/\s+/g, ' '); };
const nuovo = async (chi, nome) => { const t = await telefono(b, nome); await entra(t, chi); return t; };
const aDue = async (t) => { await vai(t, 'spese'); await t.p.locator('.btn-pollice').click(); await t.p.getByLabel('Importo in euro').fill('32'); for (const n of ['Valentina', 'Filippo', 'Raffaella']) await t.p.locator('.foglio').getByRole('button', { name: n, exact: true }).last().click(); await t.p.locator('.foglio-azioni .btn-primario').click(); await w(t, 1500); };
try {
  if (quale === 'tocchi') {
    const A = await nuovo('Antonio', 'A'); await cinque(A);
    await spesa(A, '50', 'Pranzo finto', { chi: 'Antonio' }); await spesa(A, '20', 'Caffè finti', { chi: 'Valentina' }); await spesa(A, '10', 'Sosta finta', { chi: 'Filippo' }); await w(A, 2000);
    for (const gap of [40, 250, 600, 1100]) {
      await vai(A, 'spese'); const x = bt(A); await x.scrollIntoViewIfNeeded(); const q = await x.boundingBox();
      await A.p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); await w(A, gap); await A.p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); await w(A, 2000);
      const n = await quanti(A); ok(`doppio tocco a ${gap} ms: un solo rimborso`, n === 1, `rimborsi ${n}; stato ${await rifiuti(A)}`);
      await togliTutti(A);
    }
    for (const giro of [1, 2]) {
      await vai(A, 'spese'); await bt(A).click(); await w(A, 500); await A.p.getByRole('button', { name: 'Annulla' }).click(); await w(A, 1600);
      ok(`giro ${giro}: dopo Annulla zero rimborsi`, (await quanti(A)) === 0);
      await salda(A); const n = await quanti(A); ok(`giro ${giro}: risaldato, un rimborso`, n === 1, `rimborsi ${n}; stato ${await rifiuti(A)}`);
      await togliTutti(A);
    }
    await salda(A, 'Giulio a Antonio'); await salda(A, 'Raffaella a Antonio'); ok('due debiti diversi a 1,6 s: due rimborsi', (await quanti(A)) === 2);
    await salda(A); await salda(A); const z = await saldiUI(A); ok('tutti e quattro: in pari', (await quanti(A)) === 4 && z.every((x) => /in pari/.test(x)), z.join(' ; ').replace(/\s+/g, ' '));
    const B = await nuovo('Giulio', 'B'); await vai(B, 'spese', 3000); ok('secondo telefono: 4 rimborsi, in pari', (await quanti(B)) === 4 && (await saldiUI(B)).every((x) => /in pari/.test(x)), `stato A ${await rifiuti(A)} / B ${await rifiuti(B)}`);
    await togliTutti(A); const vicini = ['Giulio a Antonio', 'Raffaella a Antonio']; await vai(A, 'spese'); await bt(A, vicini[0]).click(); await w(A, 500); await bt(A, vicini[1]).click(); await w(A, 1500);
    info('due debiti diversi a 0,5 s: rimborsi registrati', await quanti(A));
  }
  if (quale === 'due') {
    for (const [nome, passi] of [
      ['entrambi senza rete', async (C, D) => { await C.c.setOffline(true); await D.c.setOffline(true); await salda(C, 'Giulio a Antonio'); await salda(D, 'Giulio a Antonio'); }],
      ['uno salda in rete, l\'altro senza rete non lo sa', async (C, D) => { await D.c.setOffline(true); await salda(C, 'Giulio a Antonio'); await w(C, 2500); await salda(D, 'Giulio a Antonio'); }],
      ['saldato e annullato da uno, poi l\'altro (senza rete) salda', async (C, D) => { await D.c.setOffline(true); await vai(C, 'spese'); await bt(C, 'Giulio a Antonio').click(); await w(C, 500); await C.p.getByRole('button', { name: 'Annulla' }).click(); await w(C, 3000); await salda(D, 'Giulio a Antonio'); }],
      ['un telefono senza rete: salda, Annulla, salda', async (C, D) => { await C.c.setOffline(true); await vai(C, 'spese'); await bt(C, 'Giulio a Antonio').click(); await w(C, 500); await C.p.getByRole('button', { name: 'Annulla' }).click(); await w(C, 1600); await salda(C, 'Giulio a Antonio'); }],
      ['un telefono senza rete: salda, togli, salda', async (C) => { await C.c.setOffline(true); await salda(C, 'Giulio a Antonio'); await togliTutti(C); await salda(C, 'Giulio a Antonio'); }],
    ].slice(Number(process.argv[3] ?? 0))) {
      await reset(A1);
      const C = await nuovo('Antonio', 'C'), D = await nuovo('Giulio', 'D'); await cinque(C);
      await spesa(C, '50', 'Cena finta', { chi: 'Antonio' }); await w(C, 2500); await vai(D, 'spese', 2500);
      await passi(C, D);
      await C.c.setOffline(false); await w(C, 3500); await D.c.setOffline(false); await w(D, 7000);
      const nc = await quanti(C), nd = await quanti(D), gc = await giulio(C), gd = await giulio(D);
      ok(`${nome}: un rimborso, Giulio in pari sui due`, nc === 1 && nd === 1 && /in pari/.test(gc) && /in pari/.test(gd), `rimborsi C ${nc} D ${nd}; ${gc} | stato C "${await rifiuti(C)}" D "${await rifiuti(D)}"`);
      await C.c.close(); await D.c.close();
    }
  }
  if (quale === 'ripetuto') {
    for (const via of ['first', 'last']) {
      await reset(A1);
      const A = await nuovo('Antonio', 'A' + via); await cinque(A);
      await aDue(A); await salda(A); await aDue(A); await salda(A);
      info(`${via}: due debiti uguali saldati, rimborsi`, await quanti(A), await giulio(A));
      await vai(A, 'spese'); await A.p.getByRole('button', { name: 'Togli rimborso' })[via]().click(); await w(A, 1800);
      info(`${via}: tolto un rimborso`, await quanti(A), await giulio(A));
      await salda(A);
      const n = await quanti(A), g = await giulio(A); ok(`tolto il ${via === 'first' ? 'primo in elenco' : 'ultimo in elenco'}, "Saldato" torna a saldare`, n === 2 && /in pari/.test(g), `rimborsi ${n}; ${g}; stato "${await rifiuti(A)}"`);
      await A.p.screenshot({ path: `${SCATTI}/r2-saldo-ripetuto-${via}.png`, fullPage: true });
      if (!/in pari/.test(g)) { await salda(A); info('secondo tentativo:', await quanti(A), await giulio(A)); await vai(A, 'spese'); await bt(A).click(); await w(A, 600); info('avviso a schermo:', (await A.p.locator('[role=status]').allInnerTexts()).join(' ').replace(/\s+/g, ' ')); await A.p.getByRole('button', { name: 'Annulla' }).click(); await w(A, 1800); info('dopo aver toccato Annulla su quell\'avviso:', await quanti(A), await giulio(A)); }
      await A.c.close();
    }
  }
} catch (e) { info('SCRIPT', e.message.slice(0, 500)); }
await reset(A1); await chiudi(b);
