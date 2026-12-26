// Secondo giro in modalità locale: m1, m2, m8, m9, I1 (collegamenti), "1 salvato"
import { LOC, SCATTI, lancia, telefono, entraLocale, vai, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC, w: 360, h: 740 }); const p = A.p;
const t = (ms = 500) => p.waitForTimeout(ms);
const F = () => p.locator('.foglio');
const esc = async () => { await p.keyboard.press('Escape'); await t(350); };
const apriTappa = async (re) => { await p.locator('.tappa-corpo', { hasText: re }).first().evaluate((e) => e.click()); await t(400); };
const prova = async (n, fn) => { try { await fn(); } catch (e) { info(`SCRIPT ${n}:`, e.message.split('\n')[0].slice(0, 200)); await p.screenshot({ path: `${SCATTI}/r2-errore-${n}.png` }); await esc(); await esc(); } };
await entraLocale(A, 'Antonio');
const giorno = async (i) => { await vai(A, 'itinerario'); await p.getByRole('tab').nth(i).click(); await t(500); };

await prova('m1', async () => {
  const testi = [];
  await giorno(1); await apriTappa(/tra trulli/); testi.push(await F().innerText()); await F().screenshot({ path: `${SCATTI}/r2-orari-h24.png` }); await esc();
  await giorno(0); await apriTappa(/Barletta: castello/); testi.push(await F().innerText()); await F().getByRole('button', { name: 'Alternative e voti' }).click(); await t(); testi.push(await F().innerText()); await esc();
  await giorno(2); await apriTappa(/Nicola|Bari Vecchia/); await F().getByRole('button', { name: 'Alternative e voti' }).click(); await t(); testi.push(await F().innerText()); await esc(); await esc();
  const tx = testi.join(' ').replace(/\s+/g, ' ');
  ok('m1: mai 00:00-00:00, compare "sempre aperto"', !/00:00-00:00/.test(tx) && /sempre aperto/.test(tx), [...tx.matchAll(/.{0,28}sempre aperto/g)].map((x) => x[0]).slice(0, 3).join(' | '));
});

await prova('m2', async () => {
  await giorno(0); const n = async () => p.locator('.giornata li').count(), n0 = await n();
  await p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await t(300); await F().getByLabel('Cosa si fa').fill('     '); await F().locator('.foglio-azioni .btn-primario').click(); await t(600);
  ok('m2: attività di soli spazi respinta', (await F().count()) === 1 && (await n()) === n0, await F().getByLabel('Cosa si fa').evaluate((e) => e.validationMessage));
  await F().getByLabel('Cosa si fa').fill('  Cena (da prova) - 2° [bis]  '); await F().locator('.foglio-azioni .btn-primario').click(); await t(700);
  ok('m2: nome normale con parentesi e spazi ai lati accettato', (await F().count()) === 0 && (await n()) === n0 + 1);
  await apriTappa(/Pranzo a Trani/); await F().getByRole('button', { name: 'Modifica' }).click(); await t(300); await F().getByLabel('Cosa si fa').fill('    '); await F().locator('.foglio-azioni .btn-primario').click(); await t(600);
  const aperto = (await F().getByLabel('Cosa si fa').count()) === 1; await esc(); await esc();
  ok('m2: modifica con soli spazi respinta, titolo conservato', aperto && (await p.locator('.giornata li', { hasText: 'Pranzo a Trani' }).count()) === 1);
  await vai(A, 'prenotazioni'); const q = () => p.locator('.prenotazioni > li').count(), q0 = await q();
  await p.locator('.pagina .btn-largo', { hasText: 'Aggiungi' }).click(); await t(300); await F().getByLabel('Cosa prenotare').fill('    '); await F().locator('.foglio-azioni .btn-primario, button[type=submit]').first().click(); await t(600);
  ok('m2: prenotazione di soli spazi respinta', (await F().count()) === 1 && (await q()) === q0, `${q0} -> ${await q()}`); await esc();
});

await prova('m8', async () => {
  for (const h of ['oggi', 'itinerario', 'spese']) {
    await vai(A, h); await p.evaluate(() => scrollTo(0, 0)); await t(200);
    const r = await p.evaluate(() => { const c = document.querySelector('.stato-rete'); if (!c) return null; const q = c.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; let su = 0, giu = 0; while (su < 40 && c.contains(document.elementFromPoint(x, y - su - 1))) su++; while (giu < 40 && c.contains(document.elementFromPoint(x, y + giu + 1))) giu++; return { visibile: Math.round(q.height), tocco: su + giu + 1, alto: Math.round(q.top), destra: Math.round(q.right) }; });
    ok(`m8: chip di rete su ${h}, zona di tocco di 44 px`, !!r && r.tocco >= 43, JSON.stringify(r));
  }
  await giorno(0); await p.getByRole('button', { name: 'Ritardo' }).click(); await t();
  const r = await p.evaluate(() => { const m = document.querySelector('.foglio-maniglia').getBoundingClientRect(), x = [...document.querySelectorAll('.foglio button[aria-label=Chiudi]')].find((e) => !e.classList.contains('foglio-maniglia')), q = x.getBoundingClientRect(); const punti = [2, q.height / 2, q.height - 2].map((dy) => x.contains(document.elementFromPoint(q.left + q.width / 2, q.top + dy))); const h = document.querySelector('.foglio h2').getBoundingClientRect(), f = document.querySelector('.foglio').getBoundingClientRect(); return { maniglia: Math.round(m.height), sovrappone: Math.round(m.bottom - q.top), xToccabile: punti, titoloDalBordo: Math.round(h.top - f.top), X: `${Math.round(q.width)}x${Math.round(q.height)}` }; });
  ok('m8: maniglia 44 px senza coprire la X', r.maniglia >= 44 && r.xToccabile.every(Boolean), JSON.stringify(r)); await esc();
});

await prova('m9', async () => {
  const dentro = () => p.evaluate(() => !!document.activeElement.closest('.foglio'));
  const giro = async (nome, apri) => { await apri(); await t(500); let fuori = 0; for (const k of ['Tab', 'Shift+Tab']) for (let i = 0; i < 40; i++) { await p.keyboard.press(k); if (!(await dentro())) fuori++; } ok(`m9: Tab e Shift+Tab restano in "${nome}"`, fuori === 0, fuori ? `fuori ${fuori} volte su 80` : ''); await esc(); await esc(); };
  await giro('Ritardo', async () => { await giorno(0); await p.getByRole('button', { name: 'Ritardo' }).click(); });
  await giro('Nuova spesa', async () => { await vai(A, 'spese'); await p.locator('.btn-pollice').click(); });
  await giro('Attività', async () => { await giorno(0); await apriTappa(/Pranzo a Trani/); });
  await giro('Dati della casa', async () => { await vai(A, 'casa'); await p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); });
  await giro('Elimina i dati', async () => { await vai(A, 'impostazioni'); await p.getByRole('button', { name: 'Elimina i dati del viaggio' }).click(); });
  await giorno(0); await apriTappa(/Pranzo a Trani/); await F().getByRole('button', { name: 'Alternative e voti' }).focus(); await p.keyboard.press('Enter'); await t(500);
  let fuori = 0; for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); if (!(await dentro())) fuori++; } ok('m9: dopo cambio di vista nel foglio il Tab resta dentro', fuori === 0, fuori ? `fuori ${fuori}/30` : ''); await esc(); await esc();
});

await prova('I1', async () => {
  const salva = async (link, tel) => { await vai(A, 'casa'); await p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); await t(300); await F().getByLabel('Link annuncio').fill(link); await F().getByLabel('Telefono host').fill(tel); await F().locator('.foglio-azioni .btn-primario').click(); await t(700); const rifiutato = (await F().count()) > 0; if (rifiutato) await esc(); return rifiutato; };
  const href = async (nome) => p.locator('.pagina a', { hasText: nome }).first().getAttribute('href').catch(() => 'assente');
  for (const link of ["javascript:void(document.title='ESEGUITO')", " JavaScript:void(document.title='ESEGUITO')", "data:text/html,<title>ESEGUITO</title>", "vbscript:x", 'http://esempio.invalid/a', 'https://esempio.invalid/b', 'HTTPS://esempio.invalid/c']) {
    const rif = await salva(link, '+39 000 000 0000'); const h = await href('Annuncio');
    if (/^https?:/i.test(link.trim())) ok(`I1: ${link} resta un collegamento`, h === link.trim(), String(h));
    else { if (!rif && h === null) await p.locator('.pagina a', { hasText: 'Annuncio' }).first().click(); await t(500); const titoli = await Promise.all(p.context().pages().map((x) => x.title())); ok(`I1: "${link.slice(0, 22)}" non esegue nulla`, !titoli.includes('ESEGUITO') && (rif || h === null), rif ? 'rifiutato dal modulo' : `href ${h}`); }
  }
  for (const tel of ['+39 000 000 0000', '000 0000000', '080/000000', '(080) 000 0000', 'abc']) { await salva('https://esempio.invalid/b', tel); info(`I1: telefono host "${tel}" -> href`, String(await href('Host'))); }
});

await prova('collegamenti', async () => {
  const morti = [], vivi = {};
  const raccogli = async (dove, sel) => { for (const a of await p.locator(`${sel} a`).evaluateAll((l) => l.map((e) => [e.getAttribute('href'), (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 24)]))) { if (a[0] == null) morti.push(`${dove}:${a[1]}`); else vivi[a[0].split(':')[0].slice(0, 5)] = (vivi[a[0].split(':')[0].slice(0, 5)] ?? 0) + 1; } };
  for (const h of ['oggi', 'itinerario', 'spese', 'mappa', 'biglietti', 'prenotazioni', 'auto', 'casa', 'info', 'storico', 'impostazioni', 'giochi']) { await vai(A, h); await raccogli(h, '.pagina'); }
  for (let g = 0; g < 3; g++) { await giorno(g); const n = await p.locator('.tappa-corpo').count(); for (let i = 0; i < n; i++) { await p.locator('.tappa-corpo').nth(i).evaluate((e) => e.click()); await t(150); if (await F().count()) { await raccogli(`g${g} tappa ${i}`, '.foglio'); await p.keyboard.press('Escape'); await t(150); } } }
  info('collegamenti senza indirizzo:', morti.join(' ; ') || 'nessuno', '| per tipo:', JSON.stringify(vivi));
});

await prova('salvato', async () => {
  await vai(A, 'biglietti'); await p.getByRole('button', { name: 'Aggiungi' }).first().click(); await F().locator('input[type=file]').setInputFiles(`${SCATTI}/finto.png`); await F().getByLabel('Nome', { exact: true }).fill('Finto'); await F().locator('.foglio-azioni .btn-primario').click(); await t(900);
  await vai(A, 'altro'); ok('"1 salvato" al singolare', /1 salvato\b/.test(await p.locator('.pagina').innerText()));
});
await chiudi(b);
