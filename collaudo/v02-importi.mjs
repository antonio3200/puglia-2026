// Verifica 2: 80 in 6, importi scomodi, su misura, modifica ed eliminazione con annulla (modalità locale)
import { LOC, SCATTI, lancia, telefono, entraLocale, spesa, vai, saldiUI, pagina, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC });
const righe = async () => (await A.p.locator('.foglio .lista .riga').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
const cent = (s) => Number((s.match(/(-?[\d.]+,\d\d)\s*€/)?.[1] ?? '0').replace(/\./g, '').replace(',', '.')) * 100;
const apriSpesa = async (nome) => { await vai(A, 'spese'); await A.p.locator('.riga-tutta', { hasText: nome }).first().click(); await A.p.waitForTimeout(400); };
const esc = async () => { await A.p.keyboard.press('Escape'); await A.p.waitForTimeout(400); };
const quoteDi = async (nome) => { await apriSpesa(nome); const r = await righe(); await esc(); return r; };
try {
  await entraLocale(A);
  await vai(A, 'impostazioni'); await A.p.getByRole('switch', { name: 'Viene anche Fabiana' }).click(); await A.p.waitForTimeout(500);
  await spesa(A, '80', 'Ottanta');
  let q = await quoteDi('Ottanta'); info(q.join(' ; '));
  let somma = q.reduce((t, x) => t + Math.round(cent(x)), 0);
  ok('80 in 6: sei quote che sommano 80,00', q.length === 6 && somma === 8000, `${q.length} quote, somma ${somma / 100}`);
  const s = await saldiUI(A); info(s.join(' ; '));
  const netto = s.reduce((t, x) => t + (/riceve/.test(x) ? 1 : /deve/.test(x) ? -1 : 0) * Math.round(cent(x.slice(x.lastIndexOf('€') - 12))), 0);
  ok('80 in 6: saldi sommano 0', netto === 0, String(netto));
  await spesa(A, '0,01', 'Un cent');
  q = await quoteDi('Un cent'); info(q.join(' ; '));
  ok('0,01: somma 0,01', q.reduce((t, x) => t + Math.round(cent(x)), 0) === 1);
  // 100,01 in 3
  await vai(A, 'spese'); await A.p.locator('.btn-pollice').click(); await A.p.getByLabel('Importo in euro').fill('100,01'); await A.p.getByLabel('Per cosa').fill('Cento e uno');
  const tra = A.p.getByRole('group', { name: 'Diviso tra' });
  for (const n of ['Giulio', 'Raffaella', 'Fabiana']) await tra.getByRole('button', { name: n }).click();
  await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(500);
  q = await quoteDi('Cento e uno'); info(q.join(' ; '));
  ok('100,01 in 3: somma esatta', q.length === 3 && q.reduce((t, x) => t + Math.round(cent(x)), 0) === 10001);
  // per equipaggio (categoria carburante)
  await vai(A, 'spese'); await A.p.locator('.btn-pollice').click(); await A.p.getByLabel('Importo in euro').fill('33,33'); await A.p.getByLabel('Per cosa').fill('Pieno auto 2');
  await A.p.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: 'Carburante' }).click();
  const chip = A.p.locator('.foglio').getByRole('button', { name: 'Solo auto 2' });
  ok('tasto "Solo auto 2" presente con 6 persone e carburante', (await chip.count()) === 1);
  await chip.click(); await A.p.screenshot({ path: `${SCATTI}/v02-equipaggio.png` });
  await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(500);
  q = await quoteDi('Pieno auto 2'); info(q.join(' ; '));
  ok('equipaggio: solo auto 2, somma 33,33', q.length === 2 && q.reduce((t, x) => t + Math.round(cent(x)), 0) === 3333);
  // su misura
  await vai(A, 'spese'); await A.p.locator('.btn-pollice').click(); await A.p.getByLabel('Importo in euro').fill('10'); await A.p.getByLabel('Per cosa').fill('Su misura');
  await A.p.getByRole('tab', { name: 'Su misura' }).click(); await A.p.waitForTimeout(300);
  const campi = A.p.locator('.foglio .campo', { hasText: /^(Antonio|Valentina|Filippo|Giulio|Raffaella|Fabiana)/ });
  const vals = await campi.locator('input').evaluateAll((x) => x.map((i) => i.value)); info('precompilato', vals.join(' '));
  ok('su misura precompila quote che sommano 10', Math.round(vals.reduce((t, v) => t + Number(v.replace(',', '.')) * 100, 0)) === 1000);
  await campi.locator('input').first().fill('5');
  info('avviso:', (await A.p.locator('.foglio [role=alert]').allInnerTexts()).join(), '| bottone disabilitato:', await A.p.locator('.foglio-azioni .btn-primario').isDisabled());
  await campi.locator('input').first().fill('-1');
  info('quota negativa, avviso:', (await A.p.locator('.foglio [role=alert]').allInnerTexts()).join(), '| disabilitato:', await A.p.locator('.foglio-azioni .btn-primario').isDisabled());
  await campi.locator('input').first().fill('abc');
  info('quota "abc", avviso:', (await A.p.locator('.foglio [role=alert]').allInnerTexts()).join(), '| disabilitato:', await A.p.locator('.foglio-azioni .btn-primario').isDisabled());
  await esc();
  // importi strani
  await vai(A, 'spese'); await A.p.locator('.btn-pollice').click();
  for (const v of ['0', '-5', 'abc', '1,005', '1.234,56', '1,234.56', '12,', ',5', ' 7 € ', '1e3', '999999999', '1000000', '1000000,01', '1.000', '12.50', '0,00', '1 000', '12,5,0', '1O', '.5', '١٠', '5+5']) {
    await A.p.getByLabel('Importo in euro').fill(v);
    const bt = A.p.locator('.foglio-azioni .btn-primario');
    info(JSON.stringify(v).padEnd(14), '->', (await bt.innerText()).padEnd(22), (await bt.isDisabled()) ? 'disabilitato' : '', (await A.p.locator('.foglio [role=alert]').allInnerTexts()).join());
  }
  await esc();
  // modifica
  const prima = await saldiUI(A);
  await apriSpesa('Ottanta'); await A.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); await A.p.waitForTimeout(300);
  await A.p.getByLabel('Importo in euro').fill('90'); await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(600);
  q = await quoteDi('Ottanta'); ok('modifica 80->90: quote aggiornate', q.reduce((t, x) => t + Math.round(cent(x)), 0) === 9000, q.join(' ; '));
  // elimina + annulla
  const s1 = await saldiUI(A);
  await apriSpesa('Ottanta'); await A.p.locator('.foglio').getByRole('button', { name: 'Elimina' }).click(); await A.p.waitForTimeout(400);
  ok('eliminata: sparisce', (await A.p.locator('.riga-tutta', { hasText: 'Ottanta' }).count()) === 0);
  await A.p.getByRole('button', { name: 'Annulla' }).click(); await A.p.waitForTimeout(600);
  ok('annulla: torna con saldi identici', (await A.p.locator('.riga-tutta', { hasText: 'Ottanta' }).count()) === 1 && JSON.stringify(await saldiUI(A)) === JSON.stringify(s1));
  // doppio tocco su Segna
  await A.p.locator('.btn-pollice').click(); await A.p.getByLabel('Importo in euro').fill('3'); await A.p.getByLabel('Per cosa').fill('Doppio tocco');
  const bx = await A.p.locator('.foglio-azioni .btn-primario').boundingBox();
  await A.p.touchscreen.tap(bx.x + 30, bx.y + 20); await A.p.touchscreen.tap(bx.x + 30, bx.y + 20); await A.p.waitForTimeout(900);
  ok('doppio tocco su Segna: una sola spesa', (await A.p.locator('.riga-tutta', { hasText: 'Doppio tocco' }).count()) === 1);
  info('dopo il doppio tocco foglio aperto?', String(await A.p.locator('.foglio').isVisible().catch(() => false)), await A.p.evaluate(() => location.hash));
  // testo lungo senza spazi
  await spesa(A, '1234567', 'x'.repeat(10));
  info('importo oltre il milione: foglio ancora aperto?', String(await A.p.locator('.foglio-azioni').count()), (await A.p.locator('.foglio [role=alert], [role=status]').allInnerTexts()).join(' / '));
  await esc();
  await spesa(A, '999999,99', 'W'.repeat(80));
  await A.p.waitForTimeout(500);
  const o = await A.p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok('titolo di 80 caratteri e importo enorme non sbordano', o <= 0, `sborda ${o}px`);
  await A.p.screenshot({ path: `${SCATTI}/v02-testo-lungo.png`, fullPage: true });
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v02-errore.png` }); }
await chiudi(b);
