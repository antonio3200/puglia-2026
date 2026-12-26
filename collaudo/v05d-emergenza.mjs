// Copia d'emergenza: tocco sulle tre giornate, voci toccabili, link
import { lancia, info, ok, SCATTI } from './comune.mjs';
const b = await lancia();
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome', offline: true });
const p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await p.goto('file:///C:/Users/anton/Progetti/puglia-2026/dist-emergenza/emergenza.html');
for (const d of ['29', '30', '31']) {
  await p.getByRole('tab', { name: new RegExp(d) }).or(p.getByRole('button', { name: new RegExp(d) })).first().click(); await p.waitForTimeout(500);
  const t = await p.locator('body').innerText();
  info(d, (t.match(/(martedì|mercoledì|giovedì) \d+ dicembre[^\n]*/) ?? ['?'])[0], '| righe orario', String((t.match(/^\d\d:\d\d$/gm) ?? []).length));
  await p.screenshot({ path: `${SCATTI}/v05-emergenza-giorno-${d}.png`, fullPage: true });
}
info('link:', (await p.locator('a').evaluateAll((l) => l.map((a) => (a.href.startsWith('tel:') ? 'tel' : new URL(a.href, location.href).hostname)))).reduce((o, x) => ({ ...o, [x]: 1 }), {}) && JSON.stringify(await p.locator('a').evaluateAll((l) => l.map((a) => a.getAttribute('href').split(':')[0]).reduce((o, x) => ({ ...o, [x]: (o[x] ?? 0) + 1 }), {}))));
await p.locator('.tappa', { hasText: 'Bari' }).first().click().catch(() => {}); await p.waitForTimeout(300);
info('toccando una tappa si apre un dettaglio?', String(await p.locator('[role=dialog]').count()));
ok('nessun errore in console', !err.length, err.join(' / '));
await b.close();
