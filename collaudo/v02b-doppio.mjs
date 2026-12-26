// Doppio tocco sul bottone "Segna"
import { LOC, SCATTI, lancia, telefono, entraLocale, vai, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC });
try {
  await entraLocale(A);
  for (const pausa of [40, 150, 350]) {
    await vai(A, 'spese'); await A.p.locator('.btn-pollice').click(); await A.p.getByLabel('Importo in euro').fill('3'); await A.p.getByLabel('Per cosa').fill(`Doppio ${pausa}`);
    await A.p.waitForTimeout(500);
    const bx = await A.p.locator('.foglio-azioni .btn-primario').boundingBox();
    await A.p.touchscreen.tap(bx.x + bx.width / 2, bx.y + 20); await A.p.waitForTimeout(pausa); await A.p.touchscreen.tap(bx.x + bx.width / 2, bx.y + 20); await A.p.waitForTimeout(1200);
    const n = await A.p.locator('.riga-tutta', { hasText: `Doppio ${pausa}` }).count();
    const aperto = await A.p.locator('.foglio').count() ? (await A.p.locator('.foglio').innerText()).split('\n')[0] : '(chiuso)';
    ok(`pausa ${pausa} ms: una spesa`, n === 1, `spese=${n} foglio dopo il secondo tocco: ${aperto} pagina ${await A.p.evaluate(() => location.hash)}`);
    await A.p.screenshot({ path: `${SCATTI}/v02-doppio-tocco-segna-${pausa}.png` });
    await A.p.keyboard.press('Escape'); await A.p.waitForTimeout(500);
  }
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); }
await chiudi(b);
