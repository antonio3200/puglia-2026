// Verifica 3: Fabiana accesa e spenta
import { LOC, SCATTI, lancia, telefono, entraLocale, spesa, vai, saldiUI, pagina, ok, info, chiudi } from './comune.mjs';
const b = await lancia();
const A = await telefono(b, 'A', { cfg: LOC });
const interruttore = async () => { await vai(A, 'impostazioni'); await A.p.getByRole('switch', { name: 'Viene anche Fabiana' }).click(); await A.p.waitForTimeout(500); };
const foto = async (tag) => {
  const o = {};
  for (const h of ['prenotazioni', 'auto', 'casa', 'altro', 'spese', 'oggi', 'itinerario', 'mappa']) { await vai(A, h, 600); o[h] = await pagina(A); }
  o.saldi = await (async () => { await vai(A, 'spese'); return saldiUI(A); })();
  await A.p.locator('.btn-pollice').click(); await A.p.waitForTimeout(400);
  o.proposte = await A.p.getByRole('group', { name: 'Diviso tra' }).locator('button[aria-pressed=true]').allInnerTexts();
  o.pagatori = await A.p.getByRole('group', { name: 'Ha pagato' }).locator('button').allInnerTexts();
  await A.p.keyboard.press('Escape'); await A.p.waitForTimeout(300);
  await vai(A, 'auto'); await A.p.screenshot({ path: `${SCATTI}/v03-auto-${tag}.png`, fullPage: true });
  return o;
};
const righe = (t, re) => t.split('\n').map((x) => x.trim()).filter((x) => re.test(x));
try {
  await entraLocale(A);
  await spesa(A, '80', 'Prima di Fabiana');
  await vai(A, 'casa'); await A.p.getByLabel('Aggiungi alla spesa').fill('Pane finto'); await A.p.getByRole('button', { name: 'Aggiungi', exact: true }).click();
  const cinque = await foto('5');
  await interruttore(); const sei = await foto('6');
  await interruttore(); const dinuovo = await foto('5bis');
  const budget = (o) => o.auto.slice(o.auto.indexOf('Quanto costerà')).split('\n').map((x) => x.trim()).filter(Boolean).join(' | ');
  info('budget 5:', budget(cinque)); info('budget 6:', budget(sei));
  ok('saldi registrati invariati (5 -> 6)', JSON.stringify(cinque.saldi.map((x) => x.replace(/^\S /, ''))) === JSON.stringify(sei.saldi.filter((x) => !/Fabiana/.test(x)).map((x) => x.replace(/^\S /, ''))), sei.saldi.join(' ; '));
  ok('saldi invariati tornando in 5', JSON.stringify(cinque.saldi) === JSON.stringify(dinuovo.saldi), dinuovo.saldi.join(' ; '));
  ok('prenotazioni: 5 -> 6 persone', /Per 5 persone/.test(cinque.prenotazioni) && /Per 6 persone/.test(sei.prenotazioni));
  info('coperti 5:', [...new Set(righe(cinque.prenotazioni, /persone/))].join(' | '));
  info('coperti 6:', [...new Set(righe(sei.prenotazioni, /persone/))].join(' | '));
  ok('auto: 1 auto -> 2 auto', /1 auto, 5/.test(cinque.altro) && /2 auto, 6/.test(sei.altro) && /Auto 2/.test(sei.auto) && !/Auto 2/.test(cinque.auto));
  info('auto 6:', righe(sei.auto, /Carburante previsto|^Antonio|^Raffaella|^Fabiana/).join(' | '));
  info('carburante 5:', righe(cinque.auto, /Carburante previsto/).join(' | '));
  ok('proposte nelle nuove spese: 5 / 6 / 5', cinque.proposte.length === 5 && sei.proposte.length === 6 && dinuovo.proposte.length === 5, `${cinque.proposte.length}/${sei.proposte.length}/${dinuovo.proposte.length}`);
  ok('pagatori: Fabiana solo se accesa', !cinque.pagatori.includes('Fabiana') && sei.pagatori.includes('Fabiana'));
  ok('casa: avviso sesto ospite', !/sesto ospite/.test(cinque.casa) && /sesto ospite/.test(sei.casa));
  info('previsto 5:', righe(cinque.spese, /Previsti/).join()); info('previsto 6:', righe(sei.spese, /Previsti/).join());
  info('avviso valigie in 5 presente:', String(/valigie/.test(cinque.auto)), '| in 6:', String(/valigie/.test(sei.auto)));
  // Spesa registrata in 6, poi Fabiana spenta: resta nei conti
  await interruttore(); await spesa(A, '60', 'Con Fabiana'); await interruttore(); await vai(A, 'spese');
  const s = await saldiUI(A); info(s.join(' ; '));
  ok('spenta Fabiana, la sua quota registrata resta visibile', s.some((x) => /Fabiana/.test(x) && /deve\s*10,00/.test(x)));
  info((await pagina(A)).split('\n').slice(0, 4).join(' | '));
  await A.p.screenshot({ path: `${SCATTI}/v03-spese-fabiana-spenta.png`, fullPage: true });
  // Bagaglio di Fabiana / equipaggio
  await interruttore(); await vai(A, 'auto');
  const chip = A.p.locator('[aria-label="Sposta persone"]');
  await chip.first().getByRole('button', { name: /Antonio/ }).click(); await A.p.waitForTimeout(400);
  info('dopo spostamento:', righe(await pagina(A), /^(Antonio|Valentina|Filippo|Giulio|Raffaella|Fabiana).*,/).join(' || '));
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); await A.p.screenshot({ path: `${SCATTI}/v03-errore.png` }); }
await chiudi(b);
