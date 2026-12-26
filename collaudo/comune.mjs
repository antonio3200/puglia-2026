// Pezzi condivisi dalle prove di collaudo. Solo dati finti.
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const R = `${process.env.LOCALAPPDATA}/ms-playwright`;
export const exe = fs.readdirSync(R).filter((x) => x.startsWith('chromium_headless_shell'))
  .map((x) => `${R}/${x}/chrome-headless-shell-win64/chrome-headless-shell.exe`).find((x) => fs.existsSync(x));
export const SCATTI = 'C:/Users/anton/Progetti/puglia-2026/collaudo/screenshot';
fs.mkdirSync(SCATTI, { recursive: true });

// Coppie (app, server) private di questo collaudo
export const A1 = { app: process.env.APP1 ?? 'http://127.0.0.1:4181/', srv: process.env.SRV1 ?? 'http://127.0.0.1:55001' };
export const A2 = { app: 'http://127.0.0.1:4182/', srv: 'http://127.0.0.1:55002' };
export const LOC = { app: 'http://127.0.0.1:4185/' };
export const ORA = '2026-12-29T14:40';

export const err = [];
export const ok = (nome, v, extra = '') => console.log(`${v ? 'OK ' : 'NO '} ${nome} ${extra}`);
export const info = (...a) => console.log('..  ', ...a);

export const lancia = () => chromium.launch({ executablePath: exe });
export async function telefono(b, nome, opz = {}) {
  const c = await b.newContext({ viewport: { width: opz.w ?? 390, height: opz.h ?? 844 }, isMobile: opz.mobile ?? true, hasTouch: opz.mobile ?? true, locale: 'it-IT', timezoneId: 'Europe/Rome', acceptDownloads: true, ...(opz.ctx ?? {}) });
  await c.addInitScript((t) => { localStorage.setItem('puglia-apertura', '1'); if (t) localStorage.setItem('puglia-tema', t); }, opz.tema ?? null);
  const p = await c.newPage();
  p.on('pageerror', (e) => err.push(`${nome} PAGINA: ${e.message}`));
  p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !/ERR_INTERNET|Failed to fetch|Failed to load resource/.test(m.text()) && err.push(`${nome} ${m.type()}: ${m.text().slice(0, 300)}`));
  p.setDefaultTimeout(8000);
  return { nome, b, c, p, cfg: opz.cfg ?? A1 };
}
export const vai = async (t, h, ms = 450) => { await t.p.evaluate((x) => { location.hash = '#/' + x; }, h); await t.p.waitForTimeout(ms); };
export async function entra(t, chi, opz = {}) {
  const { p } = t;
  await p.goto(`${t.cfg.app}?ora=${opz.ora ?? ORA}`);
  await p.getByLabel('Codice del gruppo').fill('PROVA-2026');
  await p.locator('#app').getByRole('button', { name: 'Entra' }).click();
  await p.getByRole('button', { name: new RegExp('^' + chi) }).click();
  await p.waitForTimeout(1500);
  const testo = await p.locator('body').innerText();
  const codice = testo.match(/codice personale[\s\S]{0,120}?\b([A-Z0-9]{4}(?:-?[A-Z0-9]{2,6})?)\b/i)?.[1];
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  if (!(await p.locator('.barra-nav').count())) await p.locator('button.btn-primario').first().click();
  await p.waitForSelector('.barra-nav');
  return { testo, codice };
}
// Modalità locale: scelta della persona senza codice
export async function entraLocale(t, chi = 'Antonio', opz = {}) {
  const { p } = t;
  await p.goto(`${t.cfg.app}?ora=${opz.ora ?? ORA}`);
  await p.waitForTimeout(700);
  if (!(await p.locator('.barra-nav').count())) {
    if (await p.getByLabel('Codice del gruppo').count()) { await p.getByLabel('Codice del gruppo').fill('QUALSIASI'); await p.locator('#app').getByRole('button', { name: 'Entra' }).click(); }
    await p.getByRole('button', { name: new RegExp('^' + chi) }).click();
    await p.waitForTimeout(700);
    if (!(await p.locator('.barra-nav').count())) await p.locator('button.btn-primario').first().click();
    await p.waitForSelector('.barra-nav');
  }
}
export async function spesa(t, imp, nome, opz = {}) {
  const { p } = t;
  await vai(t, 'spese');
  await p.locator('.btn-pollice').click();
  await p.getByLabel('Importo in euro').fill(imp);
  if (nome != null) await p.getByLabel('Per cosa').fill(nome);
  if (opz.chi) await p.getByRole('group', { name: 'Ha pagato' }).getByRole('button', { name: opz.chi }).click();
  await p.locator('.foglio-azioni .btn-primario').click();
  await p.waitForTimeout(opz.ms ?? 500);
}
export const pagina = (t) => t.p.locator('.pagina').innerText();
export const saldiUI = async (t) => (await t.p.locator('.saldo').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
export const bonificiUI = async (t) => (await t.p.locator('.sezione', { hasText: /pareggiare|in pari/ }).first().locator('.riga').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
export const reset = (cfg = A1) => fetch(`${cfg.srv}/__reset`, { method: 'POST' });
export const chiudi = async (b) => { await b.close(); console.log(err.length ? [...new Set(err)].slice(0, 25).join('\n') : 'console pulita'); };

/** Riporta lo scenario a 5 persone (Fabiana spenta): l'app ora parte da 6 */
export async function cinque(t) {
  await vai(t, 'impostazioni', 700);
  const s = t.p.getByRole('switch', { name: /Fabiana/ });
  if ((await s.getAttribute('aria-checked')) === 'true') await s.click();
  await t.p.waitForTimeout(1500);
}
