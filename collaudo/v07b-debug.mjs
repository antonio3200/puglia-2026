// Perché non compaiono avvisi pianificati? Traccia le chiamate dell'app
import { A1, lancia, telefono, entra, ok, info, reset, chiudi } from './comune.mjs';
await reset(A1);
const b = await lancia();
const A = await telefono(b, 'A');
A.p.on('response', async (r) => { if (/pianifica|pubblica_widget/.test(r.url())) info(r.url().split('/').pop(), r.status(), (await r.text().catch(() => '')).slice(0, 200), 'n=', String(JSON.parse(r.request().postData() || '{}').p_lista?.length), 'v=', String(JSON.parse(r.request().postData() || '{}').p_versione)); });
try {
  for (const ora of ['2026-12-27T10:00']) {
    await entra(A, 'Antonio', { ora });
    await A.p.waitForTimeout(12000);
    info('impronta salvata:', String(await A.p.evaluate(() => !!localStorage.getItem('puglia-pianificato'))));
  }
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); }
await chiudi(b);
