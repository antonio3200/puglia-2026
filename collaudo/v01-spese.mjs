// Verifica 1: spese in 5, saldi, bonifici, "Saldato" e doppio tocco
import { A1, SCATTI, lancia, telefono, entra, spesa, vai, saldiUI, bonificiUI, pagina, ok, info, reset, chiudi } from './comune.mjs';
await reset(A1);
const b = await lancia();
const A = await telefono(b, 'A');
try {
  await entra(A, 'Antonio');
  await spesa(A, '50', 'Pranzo finto', { chi: 'Antonio' });
  await spesa(A, '20', 'Caffè finti', { chi: 'Valentina' });
  await spesa(A, '10', 'Sosta finta', { chi: 'Filippo' });
  await A.p.waitForTimeout(3500);
  info((await pagina(A)).split('\n').slice(0, 4).join(' | '));
  const s = await saldiUI(A); info(s.join(' ; '));
  ok('5 persone nei saldi', s.length === 5, String(s.length));
  ok('quota 16', /16,00/.test(await pagina(A)));
  const atteso = { Antonio: /riceve\s*34,00/, Valentina: /riceve\s*4,00/, Filippo: /deve\s*6,00/, Giulio: /deve\s*16,00/, Raffaella: /deve\s*16,00/ };
  for (const [n, re] of Object.entries(atteso)) ok(`saldo ${n}`, s.some((x) => x.includes(n) && re.test(x)));
  const bo = await bonificiUI(A); info(bo.join(' ; '));
  ok('4 bonifici', bo.length === 4, String(bo.length));
  await A.p.screenshot({ path: `${SCATTI}/v01-saldi.png`, fullPage: true });
  const B = await telefono(b, 'B'); await entra(B, 'Giulio'); await vai(B, 'spese', 2500);
  ok('il secondo telefono vede gli stessi saldi', (await saldiUI(B)).join() .replace(/\s/g,'') === s.join().replace(/\s/g,''), (await saldiUI(B)).join(' ; '));
  // Saldato x4
  for (let i = 0; i < 4; i++) { await A.p.getByRole('button', { name: 'Saldato' }).first().click(); await A.p.waitForTimeout(700); }
  await A.p.waitForTimeout(2000);
  const z = await saldiUI(A); info(z.join(' ; '));
  ok('dopo i 4 bonifici tutti in pari', z.every((x) => /in pari\s*0,00/.test(x)));
  ok('titolo "Siete tutti in pari"', /Siete tutti in pari/.test(await pagina(A)));
  await A.p.screenshot({ path: `${SCATTI}/v01-in-pari.png`, fullPage: true });
  // doppio tocco su "Saldato": via i rimborsi e riprovo
  for (let i = 0; i < 4; i++) { await A.p.getByRole('button', { name: 'Togli rimborso' }).first().click(); await A.p.waitForTimeout(500); }
  await A.p.waitForTimeout(8000);
  ok('tolti i rimborsi tornano 4 bonifici', (await bonificiUI(A)).length === 4, String((await bonificiUI(A)).length));
  const bt = A.p.getByRole('button', { name: 'Saldato' }).first();
  await bt.scrollIntoViewIfNeeded(); const box = await bt.boundingBox();
  await A.p.screenshot({ path: `${SCATTI}/v01-doppio-tocco-prima.png` });
  await A.p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await A.p.waitForTimeout(250);
  await A.p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await A.p.waitForTimeout(2000);
  const rim = await A.p.getByRole('button', { name: 'Togli rimborso' }).count();
  ok('doppio tocco su Saldato segna UN solo rimborso', rim === 1, `rimborsi registrati: ${rim}`);
  info((await bonificiUI(A)).join(' ; '));
  await A.p.screenshot({ path: `${SCATTI}/v01-doppio-tocco-dopo.png` });
  info('messaggio visibile:', await A.p.locator('[role=status]').allInnerTexts().then((x) => x.join(' / ')));
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v01-errore.png` }); }
await chiudi(b);
