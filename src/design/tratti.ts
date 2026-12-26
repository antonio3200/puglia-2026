// Attrezzi comuni delle illustrazioni: piani pieni in pochi inchiostri, ombre a linee che si ingrossano
// (come in un'incisione), corsi di pietra e lampadine. Tutto deterministico, coordinate arrotondate.
export type Pt = [number, number];
export type Q = [Pt, Pt, Pt, Pt]; // alto-sx, alto-dx, basso-dx, basso-sx

export const a = (v: number) => {
  const s = String(Math.round(v * 2) / 2);
  return s.startsWith('0.') ? s.slice(1) : s.replace('-0.', '-.');
};
const m2 = (v: number) => Math.round(v * 2) / 2;
/** Spezzata in coordinate relative: metà dei caratteri rispetto alle assolute */
export const spezzata = (p: Pt[]) => {
  let x = m2(p[0]![0]), y = m2(p[0]![1]), d = `M${a(x)} ${a(y)}`;
  for (const q of p.slice(1)) {
    const nx = m2(q[0]), ny = m2(q[1]), dx = nx - x, dy = ny - y;
    d += !dy ? `h${a(dx)}` : !dx ? `v${a(dy)}` : `l${a(dx)} ${a(dy)}`;
    x = nx; y = ny;
  }
  return d;
};
/** Toglie gli spazi inutili dai tracciati */
export const strizza = (s: string) => s.replace(/ d="([^"]+)"/g, (_, d: string) => ` d="${d.replace(/\s+(?=-)/g, '').replace(/\s*([a-zA-Z])\s*/g, '$1')}"`);

export const f = (c: string, d: string) => `<path class="${c}" d="${d}"/>`;
export const t = (c: string, w: number, d: string, op = 1) => `<path class="${c}" stroke-width="${w}"${op < 1 ? ` opacity="${op}"` : ''} d="${d}"/>`;
export const r = (c: string, x: number, y: number, w: number, h: number) => f(c, `M${a(x)} ${a(y)}h${a(w)}v${a(h)}h${a(-w)}z`);
export const po = (c: string, ...p: number[]) => {
  const q: Pt[] = [];
  for (let i = 0; i < p.length; i += 2) q.push([p[i]!, p[i + 1]!]);
  return f(c, spezzata(q) + 'z');
};
export const o = (c: string, x: number, y: number, rx: number, ry = rx) => f(c, tondo(x, y, rx, ry));
export const tondo = (x: number, y: number, rx: number, ry = rx) => `M${a(x)} ${a(y - ry)}a${a(rx)} ${a(ry)} 0 1 0 .1 0z`;
export const g = (dentro: string, x = 0, y = 0, s = 1, extra = '') => `<g transform="translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ''}"${extra}>${dentro}</g>`;
export const notte = (d: string) => `<g class="n">${d}</g>`;
export const giorno = (d: string) => `<g class="d">${d}</g>`;

/** Rettangolo come quadrilatero */
export const rq = (x: number, y: number, w: number, h: number): Q => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const dq = (q: Q) => spezzata(q) + 'z';
export const qd = (c: string, q: Q) => f(c, dq(q));
export const in_ = (q: Q, u: number, v: number): Pt => {
  const A = q[0], B = q[1], C = q[2], D = q[3];
  const x = (1 - v) * ((1 - u) * A[0] + u * B[0]) + v * ((1 - u) * D[0] + u * C[0]);
  const y = (1 - v) * ((1 - u) * A[1] + u * B[1]) + v * ((1 - u) * D[1] + u * C[1]);
  return [x, y];
};

/** Generatore casuale con seme, per irregolarità sempre uguali a se stesse */
export const caso = (seme: number) => () => {
  seme = (seme * 16807) % 2147483647;
  return (seme - 1) / 2147483646;
};

/** Ombra incisa: righe verticali che si ingrossano da sinistra a destra (o viceversa con inverti) */
export function sfuma(c: string, q: Q, n: number, da = 0.12, fino = 1, inverti = false): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1 || 1), peso = da + (fino - da) * k, u0 = i / n, u1 = u0 + peso / n;
    const m = (u: number) => (inverti ? 1 - u : u);
    d += spezzata([in_(q, m(u0), 0), in_(q, m(u1), 0), in_(q, m(u1), 1), in_(q, m(u0), 1)]) + 'z';
  }
  return f(c, d);
}
/** Ombra incisa a righe orizzontali che si ingrossano verso il basso */
export function sfumaGiu(c: string, x: number, y: number, w: number, h: number, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const s = ((i + 1) / n) * (h / n);
    d += `M${a(x)} ${a(y + (i * h) / n)}h${a(w)}v${a(Math.max(0.5, s))}h${a(-w)}z`;
  }
  return f(c, d);
}

/** Corsi di conci: giunti orizzontali e qualche giunto verticale sfalsato */
export function conci(q: Q, righe: number, colonne: number, seme = 7, op = 0.3, c = 's'): string {
  const k = caso(seme);
  let d = '';
  for (let i = 1; i < righe; i++) d += spezzata([in_(q, 0.01, i / righe), in_(q, 0.99, i / righe)]);
  for (let i = 0; i < righe; i++) for (let j = 0; j < colonne; j++) {
    if (k() < 0.62) continue;
    const u = (j + (i % 2 ? 0.5 : 0.95) + k() * 0.15) / colonne;
    if (u > 0.97) continue;
    d += spezzata([in_(q, u, i / righe), in_(q, u, (i + 1) / righe)]);
  }
  return t(c, 0.6, d, op);
}

/** Apertura ad arco a tutto sesto: x centro, y soglia, larghezza, altezza totale */
export const arc = (x: number, y: number, w: number, h: number) => `M${a(x - w / 2)} ${a(y)}v${a(-(h - w / 2))}a${a(w / 2)} ${a(w / 2)} 0 0 1 ${a(w)} 0v${a(h - w / 2)}z`;
/** Arco a sesto acuto */
export const ogiva = (x: number, y: number, w: number, h: number) => `M${a(x - w / 2)} ${a(y)}v${a(-(h - w * 0.8))}q0 ${a(-w * 0.45)} ${a(w / 2)} ${a(-w * 0.8)}q${a(w / 2)} ${a(w * 0.35)} ${a(w / 2)} ${a(w * 0.8)}v${a(h - w * 0.8)}z`;
/** Finestra a più luci con colonnine sotto un arco di scarico */
export function polifora(x: number, y: number, w: number, h: number, luci: number, c = 'l'): string {
  const lw = w / luci;
  let d = '';
  for (let i = 0; i < luci; i++) d += arc(x - w / 2 + lw * (i + 0.5), y, lw * 0.72, h);
  return f('p3', arc(x, y, w + 3, h + w * 0.42)) + f(c, d);
}
/** Archetti pensili lungo un segmento */
export function archetti(x0: number, y0: number, x1: number, y1: number, n: number, c = 'sp3', w = 1): string {
  let d = `M${a(x0)} ${a(y0)}`;
  const dx = (x1 - x0) / n, dy = (y1 - y0) / n;
  for (let i = 0; i < n; i++) d += `q${a(dx / 2)} ${a(dy / 2 - Math.abs(dx) * 0.9)} ${a(dx)} ${a(dy)}`;
  return t(c, w, d);
}

/** Cielo in tre inchiostri con passaggi a righe, stelle di notte, nubi piatte di giorno */
export function cielo(orizzonte: number, seme = 3, luna: Pt | null = null): string {
  const k = caso(seme);
  const riga = (y0: number, h: number, n: number) => {
    let d = '';
    for (let i = 0; i < n; i++) { const p = i / n; d += `M0 ${a(y0 + h * p)}h390v${a(Math.max(0.5, (h / n) * (p + 0.08)))}H0z`; }
    return d + `M0 ${a(y0 + h)}h390V${a(orizzonte)}H0z`;
  };
  let stelle = '', nubi = '';
  for (let i = 0; i < 22; i++) stelle += `M${Math.round(k() * 388)} ${a(4 + k() * k() * orizzonte * 0.72)}h0`;
  for (let i = 0; i < 3; i++) {
    const x = Math.round(20 + i * 130 + k() * 60), y = Math.round(18 + k() * orizzonte * 0.32), w = Math.round(40 + k() * 46);
    nubi += `M${x} ${y}h${w}M${x + 14} ${y - 5}h${w - 30}M${x - 12} ${y + 5}h${w - 6}`;
  }
  return r('c1', 0, 0, 390, orizzonte) + f('c2', riga(orizzonte * 0.3, orizzonte * 0.32, 9)) + f('c3', riga(orizzonte * 0.74, orizzonte * 0.16, 6)) +
    notte(t('sw', 1.5, stelle, 0.85) + (luna ? f('w', `M${luna[0]} ${luna[1] - 11}a11 11 0 1 0 9 17a9 9 0 0 1 -9 -17z`) : '')) + giorno(t('sk', 4.5, nubi, 0.85));
}

/** Mare: riflessi orizzontali che si allargano avvicinandosi; colonne di luce sotto i punti dati */
export function mare(y: number, y2: number, seme = 5, luci: number[] = []): string {
  const k = caso(seme), h = y2 - y;
  let d2 = '', d3 = '', rif = '';
  for (let i = 0; i < 34; i++) {
    const v = k() ** 1.4, yy = y + 3 + v * (h - 4), w = 8 + v * 46 * k() + 6, x = k() * 400 - 10;
    const tr = `M${Math.round(x)} ${a(yy)}h${Math.round(w)}`;
    if (i % 3) d2 += tr; else d3 += tr;
  }
  for (const x of luci) for (let j = 0; j < 6; j++) { const v = (j + 0.4) / 6; rif += `M${a(x - 2 - v * 6 * k())} ${a(y + 2 + v * h * 0.8)}h${a(4 + v * 9 * k())}`; }
  return r('m1', 0, y, 390, h) + t('sm2', 2, d2) + t('sm', 1, d3, 0.75) + (rif && notte(t('sl', 1.6, rif, 0.8)));
}

/** Olivo: tronco ritorto e chioma a masse, con foglie a trattini. s = scala */
export function olivo(x: number, y: number, s: number, seme = 11): string {
  const k = caso(seme);
  let foglie = '';
  for (let i = 0; i < 20; i++) { const an = k() * 6.28, ra = Math.sqrt(k()); foglie += `M${a(Math.cos(an) * ra * 27)} ${a(-46 + Math.sin(an) * ra * 16)}l${a(3 + k() * 2)} ${a(-3 + k() * 2)}`; }
  return g(f('o2', 'M-7 0C-3 -8 -9 -14 -5 -22c-3 -6 -10 -8 -13 -14l4 -2c4 5 8 7 11 9l2 -11h4l-1 12c4 -2 7 -5 11 -10l3 2c-3 7 -8 10 -11 15 4 7 -2 13 3 21z') +
    f('v2', 'M-30 -40c-8 -8 0 -18 9 -17 2 -9 14 -13 21 -7 8 -6 20 -2 21 7 10 0 15 10 8 17 -4 7 -14 6 -18 2 -6 6 -17 6 -21 0 -6 5 -16 5 -20 -2z') +
    f('v1', 'M-27 -46c-5 -7 3 -14 10 -12 2 -8 12 -11 18 -5 6 -5 14 -3 16 3 -8 0 -10 5 -16 5 -4 6 -10 3 -14 6 -4 4 -9 5 -14 3z') + t('sv', 1.2, foglie), x, y, s);
}

/** Lampadine accese (di giorno restano vetro colorato) */
export const lamp = (punti: Pt[], c = 'sl', w = 2.4) => t(c, w, punti.map(([x, y]) => `M${a(x)} ${a(y)}h0`).join(''));
/** Alone fermo intorno a una luce, solo di notte */
export const alone = (x: number, y: number, raggio: number) => notte(`<path fill="#FFD261" opacity=".16" d="${tondo(x, y, raggio)}"/><path fill="#FFD261" opacity=".22" d="${tondo(x, y, raggio * 0.55)}"/>`);
