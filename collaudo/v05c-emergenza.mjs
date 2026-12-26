// Copia d'emergenza aperta come file, senza rete, nei tre giorni e a 360/390/430
import { SCATTI, lancia, info, ok } from './comune.mjs';
const FILE = 'file:///C:/Users/anton/Progetti/puglia-2026/dist-emergenza/emergenza.html';
const b = await lancia();
for (const [w, h, ora] of [[360, 740, '2026-12-29T14:40'], [390, 844, '2026-12-30T10:00'], [430, 932, '2026-12-31T11:00'], [390, 844, '2027-01-02T10:00']]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome', offline: true });
  const p = await c.newPage(), err = [], rete = [];
  p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && err.push(m.text().slice(0, 200)));
  p.on('request', (r) => !r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && rete.push(r.url().slice(0, 80)));
  await p.goto(`${FILE}?ora=${ora}`); await p.waitForTimeout(1500);
  const t = await p.locator('body').innerText();
  const d = ora.slice(8, 10);
  ok(`${ora} ${w}px si apre`, t.length > 200 && !err.length, err.join(' / '));
  info(t.split('\n').filter(Boolean).slice(0, 8).join(' | '));
  info('richieste di rete:', rete.join(' ') || 'nessuna', '| scrollWidth', String(await p.evaluate(() => document.documentElement.scrollWidth)));
  await p.screenshot({ path: `${SCATTI}/v05-emergenza-${d}-${w}.png` });
  await p.screenshot({ path: `${SCATTI}/v05-emergenza-${d}-${w}-intera.png`, fullPage: true });
  if (w === 390 && d === '30') {
    info('bottoni/linguette:', (await p.locator('button, [role=tab], a[href^="#"]').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' · ').slice(0, 500));
    const piccoli = await p.evaluate(() => [...document.querySelectorAll('button, a, summary, input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map((e) => `${e.tagName} "${e.textContent.trim().slice(0, 25)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
    info('bersagli < 44px:', String(piccoli.length), piccoli.slice(0, 8).join('; '));
  }
  await c.close();
}
await b.close();
