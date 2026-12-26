// Prove aggiuntive: itinerario, liste, prenotazioni, casa, storico, traduttore, orari h24, titoli di soli spazi, accessibilità
import { LOC, SCATTI, lancia, telefono, entraLocale, spesa, vai, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC }); const p = A.p;
const t = (ms = 600) => p.waitForTimeout(ms);
const esc = async () => { await p.keyboard.press('Escape'); await t(350); };
const tappe = async () => (await p.locator('.giornata li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').slice(0, 50));
const apriTappa = async (re) => { await p.locator('.tappa-corpo', { hasText: re }).first().evaluate((e) => e.click()); await t(400); };
const F = () => p.locator('.foglio');
const prova = async (n, fn) => { try { await fn(); } catch (e) { info(`SCRIPT ${n}:`, e.message.split('\n')[0].slice(0, 200)); await p.screenshot({ path: `${SCATTI}/v12-errore-${n}.png` }); await esc(); await esc(); } };
await entraLocale(A, 'Antonio');

await prova('itinerario', async () => {
  await vai(A, 'itinerario'); const prima = await tappe();
  await p.getByRole('button', { name: 'Riordina' }).click(); await t();
  await p.getByRole('button', { name: /^Sposta dopo Pranzo a Trani/ }).click(); await t(800);
  const dopo = await tappe(); ok('riordina: cambia ordine', JSON.stringify(dopo) !== JSON.stringify(prima), dopo.slice(2, 6).join(' / '));
  info('avvisi dopo riordino:', (await p.locator('.tappa-avviso').allInnerTexts()).join(' ; ') || 'nessuno');
  await p.getByRole('button', { name: 'Annulla' }).click(); await t(800); await p.getByRole('button', { name: 'Fatto' }).click(); await t();
  ok('annulla riordino', JSON.stringify(await tappe()) === JSON.stringify(prima));
  await apriTappa(/Pranzo a Trani/); await F().getByRole('button', { name: 'Salta' }).click(); await t();
  await esc(); ok('saltata: indicata', (await tappe()).some((x) => /Pranzo a Trani Saltata/.test(x)));
  await apriTappa(/Pranzo a Trani/); await F().getByRole('button', { name: 'Rimetti' }).click(); await t(); await esc();
  ok('rimetti', !(await tappe()).some((x) => /Saltata/.test(x)));
  await apriTappa(/Pranzo a Trani/); await F().getByRole('button', { name: 'Alternative e voti' }).click(); await t();
  await F().locator('.opzione', { hasText: 'Osteria Frangipane' }).getByRole('button', { name: 'Vota' }).click(); await t();
  info('dopo Vota:', (await F().locator('.opzione', { hasText: 'Osteria Frangipane' }).innerText()).replace(/\s+/g, ' '));
  await F().locator('.opzione', { hasText: 'Osteria Frangipane' }).getByRole('button', { name: 'Scegli' }).click(); await t(900); await esc(); await esc();
  ok('sostituita con Frangipane', (await tappe()).some((x) => /Frangipane/.test(x)));
  info('avvisi dopo scelta:', (await p.locator('.tappa-avviso').allInnerTexts()).join(' ; ') || 'nessuno');
  await apriTappa(/Pranzo a Trani/); await F().getByRole('button', { name: 'Versione iniziale' }).click(); await t(800); await esc();
  ok('versione iniziale', (await tappe()).some((x) => /Caccianferno/.test(x)));
  await apriTappa(/Pranzo a Trani/); await F().getByRole('button', { name: 'Elimina' }).click(); await t(800); await esc();
  ok('elimina tappa', !(await tappe()).some((x) => /Pranzo a Trani/.test(x)));
  await p.getByRole('button', { name: 'Annulla' }).first().click().catch(() => info('nessun toast Annulla dopo elimina tappa')); await t(800);
  ok('annulla eliminazione tappa', (await tappe()).some((x) => /Pranzo a Trani/.test(x)));
  const aggiungi = async (titolo, inizio) => { await p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await t(300); await F().getByLabel('Cosa si fa').fill(titolo); await F().getByLabel('Inizio').fill(inizio); await F().locator('.foglio-azioni .btn-primario').click(); await t(700); const aperto = await F().count(); if (aperto) await esc(); return aperto; };
  const n0 = (await tappe()).length;
  let aperto = await aggiungi('', '18:00'); ok('titolo vuoto: non salva', aperto > 0 && (await tappe()).length === n0);
  aperto = await aggiungi('     ', '18:05'); const n1 = (await tappe()).length; ok('titolo di soli spazi: non salva', n1 === n0, `tappe ${n0} -> ${n1}, foglio rimasto ${aperto}`);
  if (n1 > n0) await p.screenshot({ path: `${SCATTI}/v12-titolo-spazi.png` });
  await aggiungi('Sosta finta di prova', '23:50'); ok('aggiunta attività', (await tappe()).some((x) => /Sosta finta/.test(x)));
  await aggiungi('Sovrapposta di prova', '13:05'); info('avvisi con attività sovrapposta al pranzo:', (await p.locator('.tappa-avviso').allInnerTexts()).join(' ; ') || 'nessuno');
});

await prova('orari-h24', async () => {
  await vai(A, 'itinerario'); await p.getByRole('tab').nth(1).click(); await t();
  await apriTappa(/tra trulli/); const tx = (await F().innerText()).replace(/\s+/g, ' ');
  ok('Rione Monti h24: non scrive 00:00-00:00', !/00:00-00:00/.test(tx), tx.match(/Orari.{0,30}/)?.[0] ?? ''); await F().screenshot({ path: `${SCATTI}/v12-orari-h24.png` }); await esc();
  await p.getByRole('tab').nth(2).click(); await t();
  await apriTappa(/Nicola/); await F().getByRole('button', { name: 'Alternative e voti' }).click(); await t();
  await F().locator('.opzione summary', { hasText: 'orecchiette' }).click(); await t();
  info('orecchiette aperta:', (await F().locator('.opzione', { hasText: 'orecchiette' }).innerText()).replace(/\s+/g, ' ').slice(0, 260)); await esc(); await esc();
  await p.getByRole('tab').nth(0).click(); await t();
});

await prova('spesa-casa', async () => {
  await vai(A, 'casa'); const campo = p.getByLabel('Aggiungi alla spesa'), piu = p.getByRole('button', { name: 'Aggiungi', exact: true });
  const righe = () => p.locator('.spunte .riga').count();
  await campo.fill('   '); await piu.click(); await t(300); ok('spesa: soli spazi ignorati', (await righe()) === 0);
  await campo.fill('Taralli finti'); await piu.dblclick(); await t(500); ok('spesa: doppio tocco su + aggiunge una volta', (await righe()) === 1, String(await righe()));
  await p.locator('.spunte .riga').first().locator('button').first().click(); await t(400); ok('spunta', (await p.locator('.spunte .riga').first().getAttribute('data-fatta')) === 'true');
  info('nomi accessibili riga:', JSON.stringify(await p.locator('.spunte .riga').first().locator('button').evaluateAll((l) => l.map((e) => `${e.getAttribute('aria-label') ?? e.textContent.trim()} pressed=${e.getAttribute('aria-pressed') ?? e.getAttribute('aria-checked')}`))));
  await p.locator('.spunte .riga').first().locator('button').last().click(); await t(500); ok('elimina voce', (await righe()) === 0);
  await p.getByRole('button', { name: 'Annulla' }).click().catch(() => info('spesa: nessun Annulla dopo eliminazione')); await t(500); ok('annulla eliminazione voce', (await righe()) === 1);
});

await prova('bagagli', async () => {
  await vai(A, 'auto'); const campo = p.getByLabel('Aggiungi alla lista'), piu = p.getByRole('button', { name: 'Aggiungi', exact: true });
  const righe = () => p.locator('.spunte .riga').count();
  await campo.fill('Ombrello finto'); await piu.click(); await t(400); ok('bagaglio comune', (await righe()) === 1);
  await p.locator('.spunte .riga select').first().selectOption({ label: 'Giulio' }); await t(400); ok('assegna a Giulio', (await p.locator('.spunte .riga select').first().inputValue()) !== '');
  await p.getByRole('button', { name: 'La mia', exact: true }).or(p.getByRole('tab', { name: 'La mia' })).first().click(); await t(300);
  await campo.fill('Spazzolino finto'); await piu.click(); await t(400); ok('lista mia separata', (await p.locator('.spunte').innerText()).includes('Spazzolino') && !(await p.locator('.spunte').innerText()).includes('Ombrello'));
  await p.locator('.spunte .riga').first().locator('button').last().click(); await t(400); ok('elimina dalla mia', (await righe()) === 0);
});

await prova('prenotazioni', async () => {
  await vai(A, 'prenotazioni'); const primo = p.locator('.pagina section, .pagina article, .pagina li').filter({ hasText: 'Locanda' }).first();
  await primo.getByRole('tab', { name: 'Prenotato' }).click(); await t(600);
  await vai(A, 'altro'); ok('dopo Prenotato: 2 da fare', /2 ancora da fare/.test(await p.locator('.pagina').innerText()));
  await vai(A, 'prenotazioni'); const loc = () => p.locator('.pagina section, .pagina article, .pagina li').filter({ hasText: 'Locanda' }).first();
  await loc().getByRole('tab', { name: 'Pieno' }).click(); await t(600); info('stato Pieno:', (await loc().innerText()).replace(/\s+/g, ' ').slice(0, 300));
  await loc().locator('select').selectOption({ label: 'Valentina' }); await t(400); ok('se ne occupa: salvato', (await loc().locator('select').inputValue()) !== '');
  await p.reload(); await t(1200); await vai(A, 'prenotazioni'); ok('stato conservato dopo ricarica', (await loc().getByRole('tab', { name: 'Pieno' }).getAttribute('aria-selected')) === 'true');
  const n = async () => (await p.locator('.pagina [role=tablist]').count());
  const n0 = await n(); await p.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await t(300);
  await F().getByLabel('Cosa prenotare', { exact: true }).fill('    '); await F().locator('.foglio-azioni .btn-primario, button[type=submit]').first().click(); await t(600);
  const n1 = await n(); ok('prenotazione di soli spazi: non salva', n1 === n0, `${n0} -> ${n1}`); if (n1 > n0) await p.screenshot({ path: `${SCATTI}/v12-prenotazione-spazi.png`, fullPage: true });
  if (await F().count()) await esc();
});

await prova('casa-dati', async () => {
  await vai(A, 'casa'); await p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); await t(300);
  await F().getByLabel('Nome', { exact: true }).fill('Casa di prova'); await F().getByLabel('Indirizzo').fill('Via Inventata 0, Bari'); await F().getByLabel('Nome Wi-Fi').fill('rete-finta'); await F().getByLabel('Password Wi-Fi').fill('non-vera'); await F().getByLabel('Check-in dalle').fill('19:00'); await F().getByLabel('Telefono host').fill('non è un numero'); await F().getByLabel('Link annuncio').fill('javascript:alert(1)');
  await F().locator('.foglio-azioni .btn-primario').click(); await t(800); if (await F().count()) { info('salvataggio casa respinto:', (await F().locator('[data-tono], [role=alert]').allInnerTexts()).join(' ')); await F().getByLabel('Link annuncio').fill(''); await F().locator('.foglio-azioni .btn-primario').click(); await t(800); }
  const tx = (await p.locator('.pagina').innerText()).replace(/\s+/g, ' '); ok('dati casa mostrati', /Via Inventata 0/.test(tx) && /rete-finta/.test(tx), tx.slice(0, 300));
  info('collegamenti casa:', JSON.stringify(await p.locator('.pagina a').evaluateAll((l) => l.map((a) => a.getAttribute('href')).filter((h) => !/king|md|spesa/i.test(h)).slice(0, 6))));
  info('avviso check-in 19:00 (check-in in programma 17:40):', /19:00/.test(tx) ? 'ora mostrata' : 'ora assente');
  await vai(A, 'itinerario'); info('tappe con avvisi dopo check-in 19:00:', (await p.locator('.tappa-avviso').allInnerTexts()).join(' ; ') || 'nessuno');
});

await prova('storico', async () => {
  await spesa(A, '12', 'Spesa da annullare'); await vai(A, 'spese'); await p.locator('.riga-tutta', { hasText: 'Spesa da annullare' }).first().click(); await t(300);
  await F().getByRole('button', { name: 'Modifica' }).click(); await t(300); await F().getByLabel('Importo in euro').fill('99'); await F().locator('.foglio-azioni .btn-primario').click(); await t(600); await esc();
  await vai(A, 'storico'); const riga = () => p.locator('.pagina li').filter({ hasText: 'Spesa da annullare' });
  info('voci storico della spesa:', (await riga().allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '));
  await riga().first().getByRole('button', { name: 'Annulla' }).click(); await t(800); await vai(A, 'spese'); ok('annulla modifica: torna 12', /Spesa da annullare[\s\S]{0,60}12,00/.test(await p.locator('.pagina').innerText()));
  await vai(A, 'storico'); await riga().filter({ hasText: 'creato' }).getByRole('button', { name: 'Annulla' }).click(); await t(800); await vai(A, 'spese'); ok('annulla creazione: la spesa sparisce', !/Spesa da annullare/.test(await p.locator('.pagina').innerText()));
});

await prova('traduttore', async () => {
  await vai(A, 'giochi'); const s = p.getByLabel('Il pescarese dice'); const q = async () => (await p.locator('.pagina').innerText()).split('Il pescarese dice')[1].split('Arrosticini')[0].replace(/\s+/g, ' ');
  const viste = new Set(); const opz = await s.locator('option').allInnerTexts(); for (const o of opz) { await s.selectOption({ label: o }); await t(120); viste.add(await q()); }
  ok('traduttore: ogni frase ha la sua traduzione', viste.size === opz.length, `${viste.size}/${opz.length}`);
});

await prova('tastiera', async () => {
  const senzaNome = [];
  for (const h of ['oggi', 'itinerario', 'spese', 'mappa', 'altro', 'biglietti', 'prenotazioni', 'auto', 'casa', 'info', 'storico', 'impostazioni', 'giochi']) {
    await vai(A, h, 500);
    senzaNome.push(...await p.evaluate((h) => [...document.querySelectorAll('button, a[href], input, select, textarea')].filter((e) => e.getBoundingClientRect().width && !e.closest('[aria-hidden=true]')).filter((e) => !(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.textContent.trim() || e.labels?.length || e.title)).map((e) => `${h}:${e.tagName}.${e.className}${e.placeholder ? ` solo placeholder "${e.placeholder}"` : ''}`), h));
  }
  ok('comandi tutti con un nome', !senzaNome.length, [...new Set(senzaNome)].slice(0, 8).join(' ; '));
  await vai(A, 'itinerario'); const btn = p.getByRole('button', { name: 'Ritardo' }); await btn.focus(); await p.keyboard.press('Enter'); await t(500);
  const dentro = await p.evaluate(() => !!document.activeElement.closest('.foglio')); ok('foglio: il fuoco entra', dentro);
  const fuori = []; for (let i = 0; i < 15; i++) { await p.keyboard.press('Tab'); fuori.push(await p.evaluate(() => !document.activeElement.closest('.foglio') && document.activeElement !== document.body)); }
  ok('foglio: il Tab resta dentro', !fuori.some(Boolean));
  await p.keyboard.press('Escape'); await t(500); ok('Esc chiude e il fuoco torna al pulsante', !(await F().count()) && (await p.evaluate(() => document.activeElement.textContent.includes('Ritardo'))), await p.evaluate(() => document.activeElement.tagName + ' ' + document.activeElement.textContent.trim().slice(0, 30)));
  await vai(A, 'oggi'); await p.evaluate(() => document.activeElement.blur()); let visibile = 0, n = 0; for (let i = 0; i < 8; i++) { await p.keyboard.press('Tab'); n++; if (await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; })) visibile++; }
  ok('fuoco visibile da tastiera', visibile === n, `${visibile}/${n}`);
});
await chiudi(b);
