// Seguito: aggiunta/elimina attività, titoli di soli spazi, collegamento "javascript:", fuoco nei fogli, stato del foglio
import { LOC, SCATTI, lancia, telefono, entraLocale, vai, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC }); const p = A.p;
const t = (ms = 600) => p.waitForTimeout(ms);
const esc = async () => { await p.keyboard.press('Escape'); await t(350); };
const F = () => p.locator('.foglio');
const tappe = async () => (await p.locator('.giornata li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').slice(0, 60));
const apriTappa = async (re) => { await p.locator('.tappa-corpo', { hasText: re }).first().evaluate((e) => e.click()); await t(400); };
const prova = async (n, fn) => { try { await fn(); } catch (e) { info(`SCRIPT ${n}:`, e.message.split('\n')[0].slice(0, 200)); await esc(); await esc(); } };
await entraLocale(A, 'Antonio');
await vai(A, 'itinerario');
const aggiungi = async (titolo, inizio) => { await p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await t(300); await F().getByLabel('Cosa si fa').fill(titolo); await F().getByLabel('Inizio').fill(inizio); await F().locator('.foglio-azioni .btn-primario').click(); await t(700); const aperto = await F().count(); if (aperto) await esc(); return aperto; };
await prova('aggiungi', async () => {
  const n0 = (await tappe()).length;
  let aperto = await aggiungi('', '18:00'); ok('titolo vuoto: non salva', aperto > 0 && (await tappe()).length === n0);
  await aggiungi('     ', '18:05'); const n1 = (await tappe()).length; ok('titolo di soli spazi: non salva', n1 === n0, `tappe ${n0} -> ${n1}`);
  if (n1 > n0) { info('riga senza titolo:', (await tappe()).find((x) => /^18:05/.test(x))); await p.screenshot({ path: `${SCATTI}/v12-attivita-spazi.png` }); }
  await aggiungi('Sosta finta di prova', '23:50'); ok('aggiunta attività', (await tappe()).some((x) => /Sosta finta/.test(x)));
  await apriTappa(/Sosta finta/); await F().getByRole('button', { name: 'Elimina' }).click(); await t(700); ok('elimina attività aggiunta', !(await tappe()).some((x) => /Sosta finta/.test(x)));
  await p.getByRole('button', { name: 'Annulla' }).first().click(); await t(700); ok('annulla eliminazione', (await tappe()).some((x) => /Sosta finta/.test(x)));
  await aggiungi('Sovrapposta di prova', '13:05'); info('avvisi con attività sovrapposta al pranzo:', (await p.locator('.tappa-avviso').allInnerTexts()).join(' ; ') || 'nessuno');
});
await prova('modifica-spazi', async () => {
  await apriTappa(/Pranzo a Trani/); await F().getByRole('button', { name: 'Modifica' }).click(); await t(300); await F().getByLabel('Cosa si fa').fill('    '); await F().locator('.foglio-azioni .btn-primario').click(); await t(800);
  info('foglio dopo aver salvato titolo di soli spazi:', (await F().locator('h2').first().innerText().catch(() => '?')) || '(titolo vuoto)'); await p.screenshot({ path: `${SCATTI}/v12-modifica-spazi.png` }); await esc(); await esc();
  const riga = (await tappe()).find((x) => /^13:00/.test(x)); ok('modifica con soli spazi: il titolo resta', /Pranzo a Trani/.test(riga), riga);
});
await prova('link', async () => {
  await vai(A, 'casa'); await p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); await t(300);
  await F().getByLabel('Link annuncio').fill("javascript:void(document.title='ESEGUITO')"); await F().getByLabel('Telefono host').fill('abc'); await F().locator('.foglio-azioni .btn-primario').click(); await t(800);
  const a = p.locator('.pagina a', { hasText: 'Annuncio' }); info('attributi Annuncio:', JSON.stringify(await a.evaluate((e) => ({ href: e.getAttribute('href'), target: e.target, rel: e.rel }))));
  await a.click(); await t(800); const titoli = await Promise.all(p.context().pages().map((x) => x.title())); ok('collegamento javascript: non esegue codice', !titoli.includes('ESEGUITO'), titoli.join(' | '));
  await a.evaluate((e) => e.removeAttribute('target')); await a.click(); await t(500); info('stesso collegamento senza target, titolo:', await p.title());
  info('Host:', JSON.stringify(await p.locator('.pagina a', { hasText: 'Host' }).getAttribute('href')));
  await p.reload(); await t(900);
});
await prova('fuoco', async () => {
  await vai(A, 'itinerario'); await p.getByRole('button', { name: 'Ritardo' }).focus(); await p.keyboard.press('Enter'); await t(500);
  const giro = []; for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); giro.push(await p.evaluate(() => { const e = document.activeElement; return `${e.closest('.foglio') ? 'F' : 'FUORI'}:${e.tagName.toLowerCase()} ${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 14)}`; })); }
  info('giro del Tab col foglio aperto:', giro.join(' > '));
  info('dialog:', JSON.stringify(await p.locator('.foglio').evaluate((e) => { const d = e.closest('dialog,[role=dialog]'); return d ? { tag: d.tagName, modal: d.getAttribute('aria-modal'), nome: d.getAttribute('aria-label') || d.getAttribute('aria-labelledby') } : null; })));
});
await chiudi(b);
