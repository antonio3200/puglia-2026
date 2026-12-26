// Sul sito vero: widget con conti e prossima tappa, revoca, promemoria programmati e giro ogni minuto. Alla fine elimina i dati di prova. NON lanciare quando il gruppo sta gia' usando l'app
import { chromium } from '@playwright/test'; import fs from 'node:fs'; import { spawnSync } from 'node:child_process';
if (process.argv[2] !== 'gruppo-vuoto') { console.log('Cancella i dati del viaggio: lanciare solo con il gruppo vuoto (argomento gruppo-vuoto)'); process.exit(1); }
const R = `${process.env.LOCALAPPDATA}/ms-playwright`, exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
const CODICE = fs.readFileSync('privato/online/codice-gruppo.txt', 'utf8').trim(), { url } = JSON.parse(fs.readFileSync('src/app/online.json', 'utf8')), ok = (n, v, x = '') => console.log(`${v ? 'OK ' : 'NO '} ${n} ${x}`);
const sql = (nome, q) => { fs.writeFileSync('privato/q.sql', q); const r = spawnSync('npx --yes supabase@3.8.0 db query --remote --yes --file privato/q.sql', { shell: true, encoding: 'utf8' }); fs.rmSync('privato/q.sql'); const m = /"rows": (\[[\s\S]*?\n  \])/.exec(r.stdout ?? ''); const righe = m ? JSON.parse(m[1]) : null; if (nome) console.log('..  ' + nome, JSON.stringify(righe)); return righe; };
const dentro = sql('', 'select count(*)::int as n from privato.membri'); if (dentro?.[0]?.n !== 0) { console.log('Qualcuno è già dentro (o il controllo non è riuscito): mi fermo senza toccare niente'); process.exit(1); }
const b = await chromium.launch({ executablePath: exe }), c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' });
await c.addInitScript(() => localStorage.setItem('puglia-apertura', '1')); await c.grantPermissions(['clipboard-read', 'clipboard-write']); const p = await c.newPage(); p.setDefaultTimeout(9000);
const vai = async (h) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(900); };
try {
  await p.goto('https://vacanza-bari-2026.vercel.app/?i=' + CODICE); await p.getByRole('button', { name: /^Antonio/ }).click(); await p.waitForTimeout(2500); await p.keyboard.press('Escape');
  if (!(await p.locator('.barra-nav').count())) await p.locator('button.btn-primario').first().click(); await p.waitForSelector('.barra-nav');
  await vai('spese'); await p.locator('.btn-pollice').click(); await p.getByLabel('Importo in euro').fill('60'); await p.getByLabel('Per cosa').fill('Prova'); await p.locator('.foglio-azioni .btn-primario').click(); await p.waitForTimeout(4000);
  await vai('impostazioni'); await p.getByRole('button', { name: 'Crea il mio codice' }).click(); await p.getByRole('button', { name: 'Copia lo script' }).click(); const s = await p.evaluate(() => navigator.clipboard.readText()), cod = /['"]([A-Za-z0-9_-]{16,})['"]/.exec(s)?.[1];
  const w = await fetch(`${url}/functions/v1/widget?c=${cod}&formato=testo`), t = await w.text(); ok('widget con i conti', w.status === 200 && /media 10,00[\s\S]*Devi ricevere 50,00/.test(t), `${w.status} ${t.replace(/\s+/g, ' ').slice(0, 220)}`);
  sql('promemoria', `select count(*) as promemoria, min(quando at time zone 'Europe/Rome')::text as primo from privato.notifiche`);
  sql('giro ogni minuto', `select status, count(*) as volte, max(start_time at time zone 'Europe/Rome')::text as ultimo from cron.job_run_details group by status`);
  await p.keyboard.press('Escape'); await vai('impostazioni'); await p.getByRole('button', { name: 'Revoca' }).click(); await p.waitForTimeout(2000); ok('codice revocato: nessun dato', (await fetch(`${url}/functions/v1/widget?c=${cod}`)).status === 401);
} catch (e) { ok('SCRIPT ' + e.message.slice(0, 300), false); }
await vai('impostazioni'); await p.getByRole('button', { name: /Elimina i dati/ }).click(); await p.locator('.foglio input').fill('ELIMINA'); await p.locator('.foglio .foglio-azioni .btn').last().click(); await p.waitForTimeout(4000); ok('dati di prova eliminati', (await p.getByText('Chi sei?').count()) > 0);
await b.close(); sql('resta', 'select (select count(*) from public.record) as voci, (select count(*) from privato.membri) as telefoni, (select count(*) from storage.objects) as file');
