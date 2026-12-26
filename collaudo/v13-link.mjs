// Condivisa: un membro salva un collegamento "javascript:" nei dati casa, un altro lo tocca
import { A1, lancia, telefono, entra, vai, ok, info, reset, chiudi } from './comune.mjs';
const b = await lancia(); await reset(A1);
const A = await telefono(b, 'A', { cfg: A1 }), B = await telefono(b, 'B', { cfg: A1 });
await entra(A, 'Antonio'); await entra(B, 'Giulio');
try {
  await vai(A, 'casa'); await A.p.getByRole('button', { name: /Inserisci i dati|Modifica/ }).click(); await A.p.waitForTimeout(300);
  // il codice finto scrive nel titolo SOLO quante chiavi di localStorage vede, nessun valore
  await A.p.locator('.foglio').getByLabel('Link annuncio').fill("javascript:void(document.title='ESEGUITO-'+Object.keys(localStorage).length+'-chiavi')");
  await A.p.locator('.foglio-azioni .btn-primario').click(); await A.p.waitForTimeout(3500);
  await vai(B, 'casa'); await B.p.waitForTimeout(2500); const a = B.p.locator('.pagina a', { hasText: 'Annuncio' });
  info('sul telefono B il collegamento è:', (await a.getAttribute('href'))?.slice(0, 40));
  await a.click(); await B.p.waitForTimeout(900); const titolo = await B.p.title();
  ok('sul telefono di un altro membro non esegue codice', !titolo.startsWith('ESEGUITO'), titolo);
  info('nomi delle chiavi in localStorage di B:', (await B.p.evaluate(() => Object.keys(localStorage))).join(', '));
} catch (e) { info('SCRIPT', e.message.slice(0, 300)); }
await reset(A1); await chiudi(b);
