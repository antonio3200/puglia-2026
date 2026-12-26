// Due persone modificano la stessa spesa in modo incompatibile; due telefoni toccano "Saldato" sullo stesso debito
import { A1, SCATTI, lancia, telefono, entra, spesa, vai, saldiUI, pagina, ok, info, reset, chiudi } from './comune.mjs';
await reset(A1);
const b = await lancia();
const A = await telefono(b, 'A'), B = await telefono(b, 'B');
const stato = async (t) => (await t.p.locator('.stato-rete').first().innerText().catch(() => '?')).trim();
const offline = async (v) => { for (const t of [A, B]) await t.c.setOffline(v); };
const apriMod = async (t, nome) => { await vai(t, 'spese'); await t.p.locator('.riga-tutta', { hasText: nome }).click(); await t.p.locator('.foglio').getByRole('button', { name: 'Modifica' }).click(); await t.p.waitForTimeout(300); };
const salva = async (t) => { await t.p.locator('.foglio-azioni .btn-primario').click(); await t.p.waitForTimeout(500); };
const riga = async (t, nome) => (await t.p.locator('.riga-tutta', { hasText: nome }).innerText().catch(() => '(assente)')).replace(/\s+/g, ' ');
try {
  await entra(A, 'Antonio'); await entra(B, 'Giulio');
  await spesa(A, '10', 'Conflitto'); await vai(B, 'spese', 2500);
  await offline(true);
  await apriMod(A, 'Conflitto'); await A.p.getByLabel('Importo in euro').fill('20'); await salva(A);
  await apriMod(B, 'Conflitto'); await B.p.getByRole('tab', { name: 'Su misura' }).click(); await salva(B);
  info('B prima del ritorno rete:', await riga(B, 'Conflitto'));
  await A.c.setOffline(false); await A.p.waitForTimeout(3500); await B.c.setOffline(false); await B.p.waitForTimeout(9000);
  await vai(B, 'spese', 1500); await vai(A, 'spese', 1500);
  info('A:', await riga(A, 'Conflitto'), await stato(A)); info('B:', await riga(B, 'Conflitto'), '| stato B:', await stato(B));
  ok('i due telefoni mostrano la stessa spesa', (await riga(A, 'Conflitto')).replace(/, da inviare/, '') === (await riga(B, 'Conflitto')).replace(/, da inviare/, ''));
  await B.p.screenshot({ path: `${SCATTI}/v04b-rifiutata.png` });
  await B.p.locator('.stato-rete').first().click(); await B.p.waitForTimeout(800);
  if (await B.p.locator('.foglio').count()) { info('foglio su B:', (await B.p.locator('.foglio').innerText()).replace(/\s+/g, ' ')); await B.p.screenshot({ path: `${SCATTI}/v04b-foglio-rifiuto.png` }); await B.p.keyboard.press('Escape'); }
  await vai(B, 'oggi', 800); info('stato su Oggi (B):', (await B.p.locator('.stato-rete').allInnerTexts()).join() || 'nessun indicatore');
  // due telefoni segnano lo stesso bonifico
  await reset(A1); await A.c.close(); await B.c.close();
  const C = await telefono(b, 'C'), D = await telefono(b, 'D');
  await entra(C, 'Antonio'); await entra(D, 'Giulio');
  await spesa(C, '50', 'Cena finta'); await vai(D, 'spese', 2500); await C.p.waitForTimeout(3000);
  await C.c.setOffline(true); await D.c.setOffline(true);
  const salda = async (t) => { await vai(t, 'spese'); await t.p.locator('.riga', { hasText: 'Giulio a Antonio' }).getByRole('button', { name: 'Saldato' }).click(); await t.p.waitForTimeout(600); };
  await salda(C); await salda(D);
  await C.c.setOffline(false); await D.c.setOffline(false); await C.p.waitForTimeout(6000);
  await vai(C, 'spese', 2500); await vai(D, 'spese', 2500);
  const g = (await saldiUI(C)).find((x) => x.includes('Giulio'));
  ok('stesso debito saldato da due telefoni: contato una volta', /in pari/.test(g), g);
  info((await pagina(C)).split('Per pareggiare')[1]?.split('Previsto')[0]?.replace(/\s+/g, ' ') ?? (await pagina(C)).replace(/\s+/g, ' ').slice(0, 600));
  await C.p.screenshot({ path: `${SCATTI}/v04b-doppio-saldo.png`, fullPage: true });
} catch (e) { info('SCRIPT', e.message.slice(0, 600)); }
await chiudi(b);
