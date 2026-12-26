import { a, arc, caso, cielo, f, g, r, sfumaGiu, t, tondo, type Pt } from './tratti';

/** Tavolo di legno visto dall'alto: doghe, venature, giunti */
function legno(seme: number, passo = 44): string {
  const k = caso(seme);
  let giunti = '', vene = '';
  for (let y = 0; y < 220; y += passo) { giunti += `M0 ${y}h390`; for (let i = 0; i < 7; i++) { const x = k() * 380 - 20, yy = y + 6 + k() * (passo - 12), w = 40 + k() * 90; vene += `M${a(x)} ${a(yy)}q${a(w / 2)} ${a(k() * 5 - 2.5)} ${a(w)} 0`; } }
  return r('o1', 0, 0, 390, 220) + t('so2', 1.6, giunti) + t('so2', 0.8, vene, 0.5);
}
const piatto = (x: number, y: number, q: number, bordo = 'm2') => f('o2', tondo(x + 4, y + 6, q)) + f('k1', tondo(x, y, q)) + `<path class="${bordo}" fill-rule="evenodd" d="${tondo(x, y, q * 0.93) + tondo(x, y, q * 0.88)}"/>` + f('k2', tondo(x + 1, y + 2, q * 0.72)) + f('k1', tondo(x, y, q * 0.69));

function orecchiette(cx: number, cy: number, raggio: number, n: number, seme: number): string {
  const k = caso(seme);
  let out = '<defs><g id="ID_o"><path style="fill:var(--i-oro2)" d="M-8 1a8 6.5 0 1 1 16 0a8 6.5 0 1 1 -16 0"/><path style="fill:var(--i-oro)" d="M-8 -.5a8 6 0 1 1 16 0a8 6 0 1 1 -16 0"/><path style="fill:var(--i-latte)" d="M-5 -1a5.5 4 0 1 1 11 0a5.5 3 0 1 1 -11 0"/></g><path id="ID_c" style="fill:var(--i-verde)" d="M-9 2c4 -8 12 -9 17 -4 -4 1 -5 6 -10 6 -3 1 -5 -1 -7 -2z"/></defs>';
  for (let i = 0; i < n; i++) {
    const an = i * 2.4, ra = raggio * Math.sqrt(i / n);
    out += `<use href="#ID_${i % 4 === 3 ? 'c' : 'o'}" transform="translate(${a(cx + Math.cos(an) * ra + k() * 3)} ${a(cy + Math.sin(an) * ra * 0.95 + k() * 3)})rotate(${Math.round(k() * 360)})"/>`;
  }
  return out;
}

/** Pomodorino schiacciato: buccia, polpa, semi, lucido */
const POMODORO = '<defs><g id="ID_p"><path style="fill:var(--i-oro3)" d="M-11 2a11.5 10 0 1 1 23 0a11.5 10 0 1 1 -23 0"/><path style="fill:var(--i-rosso2)" d="M-10 0a10 9 0 1 1 20 0a10 9 0 1 1 -20 0"/><path style="fill:var(--i-rosso)" d="M-8 -.5a8 7 0 1 1 16 0a8 7 0 1 1 -16 0"/><path style="fill:var(--i-oro)" d="M-5 -2l3 -1 -1 3zM2 -4l3 1 -2 2zM-3 3l3 0 -2 2zM3 2l2 1 -3 1z"/><path style="fill:none;stroke:var(--i-latte);stroke-linecap:round" stroke-width="1.3" d="M-6 -4q3 -3 6 -3"/></g></defs>';
const pomodoro = (x: number, y: number, q: number, gi: number) => `<use href="#ID_p" transform="translate(${a(x)} ${a(y)})rotate(${gi})scale(${(q / 10).toFixed(2)})"/>`;

export const tavola = {
  tavola: () => {
    const calice = (x: number, y: number) => f('o2', tondo(x + 5, y + 7, 17)) + f('k2', tondo(x, y, 17)) + f('r2', tondo(x, y, 14.5)) + f('r1', `M${x - 11} ${y - 3}a12 12 0 0 1 17 -8a16 16 0 0 0 -17 8z`) + t('sk', 1.4, tondo(x, y, 17)) + t('sw', 1.8, `M${x + 6} ${y + 11}a13 13 0 0 0 7 -8`);
    const tarallo = (x: number, y: number, gi: number) => `<g transform="translate(${x} ${y}) rotate(${gi})"><path fill="none" class="sg2" stroke-width="6.5" d="M-6 5C-14 -6 12 -10 8 2 6 9 -4 8 -8 1"/><path class="sg" stroke-width="3.5" d="M-7 3C-12 -6 11 -9 7 1"/></g>`;
    let righe = '';
    for (let x = -20; x < 410; x += 26) righe += `M${x} 60h13v110h-13z`;
    return legno(4) + `<g transform="rotate(-4 195 110)">` + f('k1', 'M-20 58h430v114H-20z') + f('m3', righe) + f('m2', 'M-20 74h430v3H-20zM-20 153h430v3H-20z') + t('sk2', 1.4, Array.from({ length: 48 }, (_, i) => `M${-18 + i * 9} 172v6M${-18 + i * 9} 58v-6`).join('')) + '</g>' +
      piatto(195, 112, 74) + orecchiette(195, 112, 46, 46, 8) + f('r1', tondo(176, 96, 3) + tondo(214, 122, 3) + tondo(196, 138, 2.5) + tondo(224, 98, 2.5)) +
      // burrata tagliata su foglia
      piatto(330, 60, 46, 'v1') + f('v1', 'M300 66c4 -22 40 -30 58 -12 6 16 -8 30 -28 30 -16 0 -30 -6 -30 -18z') + f('k2', tondo(330, 61, 23, 21)) + f('w', tondo(328, 58, 22, 20)) + f('k1', 'M318 60c4 -8 22 -10 26 -2 6 6 2 16 -8 18 6 4 0 10 -6 6 -10 0 -16 -14 -12 -22z') + t('sk2', 1.3, 'M322 62c5 -4 14 -5 18 -1M322 68c6 -3 12 -3 17 0M326 42c2 -3 6 -3 8 0') +
      // taralli in ciotola
      f('o2', tondo(60, 170, 41)) + f('r2', tondo(56, 164, 41)) + f('r1', tondo(56, 164, 38)) + f('o2', tondo(56, 165, 32)) + tarallo(42, 152, 10) + tarallo(66, 150, 130) + tarallo(50, 172, 70) + tarallo(72, 172, 200) + tarallo(58, 162, 300) + tarallo(36, 170, 250) +
      calice(92, 44) + calice(306, 170) + calice(24, 78) +
      // pane, olive, posate
      f('g3', 'M352 142c22 -8 44 4 46 24 -4 18 -30 24 -48 14 -14 -10 -14 -30 2 -38z') + f('g1', 'M354 146c18 -7 38 3 40 19 -5 14 -26 18 -42 10 -12 -8 -11 -24 2 -29z') + f('w', tondo(362, 158, 3, 2) + tondo(376, 164, 4, 2.5) + tondo(366, 170, 2.5, 2) + tondo(382, 154, 2.5, 2)) +
      t('sk2', 3, 'M108 74 98 154') + t('sk2', 1.6, 'M104 72l1 -14M108 73l1.5 -14M112 74l1.5 -14M104 72c1 5 7 6 8 1') + f('k2', 'M284 78l6 -2c4 18 4 40 -1 50l-4 0z') + t('sk2', 3.4, 'M287 124l-3 32') +
      f('v2', tondo(140, 30, 6, 5) + tondo(154, 24, 6, 5) + tondo(150, 38, 6, 5) + tondo(262, 200, 6, 5) + tondo(250, 208, 6, 5)) + f('v1', tondo(138, 28, 2.5, 2) + tondo(152, 22, 2.5, 2) + tondo(148, 36, 2.5, 2) + tondo(260, 198, 2.5, 2));
  },

  colazione: () => {
    const k = caso(6);
    let zucchero = '';
    for (let i = 0; i < 22; i++) zucchero += `M${a(228 + k() * 92)} ${a(126 + k() * 14)}h0`;
    return cielo(150, 17) +
      // piazza oltre il vetro del bar
      f('k2', 'M0 150V92h52v-14h40v72zM300 150V84h46v14h44v52z') + f('p1', 'M168 150V56h34v94z') + f('p2', 'M187 56h15v94h-15zM164 53h42v4h-42zM170 53h30l-15 -24z') + f('b', arc(178, 88, 7, 17) + arc(192, 88, 7, 17)) + f('k1', 'M92 150v-42h76v42zM202 150v-36h98v36z') + f('l', arc(112, 150, 13, 26) + arc(146, 150, 13, 26) + arc(226, 150, 14, 24) + arc(262, 150, 14, 24)) + f('b', 'M10 104h9v13h-9zM32 104h9v13h-9zM62 92h9v13h-9zM312 98h9v13h-9zM362 110h9v13h-9z') +
      t('so2', 7, 'M0 3h390M66 0v150M324 0v150') + t('so', 2, 'M0 6h390M69 6v144M327 6v144') +
      // banco di pietra
      f('p2', 'M0 150h390v70H0z') + f('p1', 'M0 148h390v46H0z') + sfumaGiu('p2', 0, 158, 390, 36, 5) + f('p3', 'M0 194h390v5H0z') + t('sp3', 0.8, 'M20 162c40 -6 60 4 96 -2M250 184c40 6 70 -4 120 0M150 154c30 3 50 -2 70 0', 0.6) +
      // espressino nel bicchierino
      f('p3', tondo(118, 182, 58, 11)) + f('k3', tondo(116, 179, 55, 10)) + f('k1', tondo(116, 176, 55, 10)) + f('k2', tondo(116, 176, 34, 6)) +
      f('k2', 'M82 74h68l-9 98c-1 6 -49 6 -50 0z') + f('g3', 'M89 148h54l-3 23c-1 5 -47 5 -48 0z') + f('o2', 'M90 154h52l-2 17c-1 5 -47 5 -48 0z') + f('g2', 'M87 122h58l-2 27H89z') + f('g1', 'M85 104h62l-2 19H87z') + f('w', 'M83 80h66l-2 25H85z') + f('w', 'M80 80c2 -14 18 -18 36 -18s34 5 36 18c-10 7 -62 7 -72 0z') + f('g3', 'M92 72c8 -7 40 -9 50 0 -10 5 -40 6 -50 0z') + t('sg', 1.6, 'M100 71c10 -3 22 -3 32 0M106 75c7 1 14 1 20 0') + t('sw', 3, 'M91 92l6 66', 0.8) + t('sk3', 1.3, 'M82 80l9 91M150 80l-9 91', 0.8) +
      t('sk3', 3.4, 'M160 178l30 -9') + f('k2', tondo(196, 167, 9, 4)) +
      // pasticciotto intero e meta' con la crema
      f('p3', tondo(280, 184, 78, 13)) + f('m2', tondo(278, 180, 76, 12.5)) + f('k1', tondo(278, 177, 76, 12.5)) + f('k2', tondo(278, 178, 58, 8)) +
      f('g3', 'M286 174c-4 -30 14 -46 34 -46s34 14 32 42c-6 10 -60 12 -66 4z') + f('g2', 'M288 166c-2 -26 14 -38 32 -38s32 12 31 36c-8 8 -56 10 -63 2z') + f('g1', 'M294 156c2 -18 14 -26 27 -26 12 0 22 7 25 20 -10 -6 -40 -8 -52 6z') + t('sg3', 1.1, 'M292 170c14 5 44 4 58 -3M300 146c8 -8 28 -10 38 -2', 0.7) + t('sw', 2, 'M304 141c5 -5 12 -7 18 -6') +
      f('g3', 'M206 172c-4 -30 14 -48 38 -48 18 0 30 10 32 26l2 22c-12 8 -64 10 -72 0z') + f('g2', 'M210 168c-3 -26 14 -41 35 -41 17 0 27 9 29 24l1 18c-14 6 -58 7 -65 -1z') + f('g1', 'M212 160c-1 -20 14 -31 33 -31 14 0 24 6 28 18 -14 -10 -46 -10 -61 13z') + f('g3', 'M216 172c-2 -18 12 -30 32 -30s30 12 30 28c-12 6 -54 8 -62 2z') + f('w', 'M220 170c-1 -14 10 -24 28 -24s26 10 26 22c-10 5 -46 7 -54 2z') + f('g1', 'M224 169c0 -11 9 -19 24 -19s22 8 22 17c-9 4 -40 5 -46 2z') + t('sw', 2.4, 'M234 158c6 -4 16 -5 22 -2M232 164h10') + t('sw', 1.6, zucchero) +
      f('r1', 'M20 160l34 -6 6 20 -34 6z') + f('w', 'M24 164l27 -5 1 4 -27 5z') + t('sr', 1.4, 'M29 173l24 -4');
  },

  panzerotto: () => {
    // mezzaluna strappata a meta': piega liscia in alto, orlo premuto con la forchetta in basso
    const k = caso(28);
    const bolle = (n: number, x0: number, y0: number, w: number, h: number) => {
      let d = '', l = '';
      for (let i = 0; i < n; i++) { const x = x0 + k() * w, y = y0 + k() * h, q = 2.5 + k() * 5; d += tondo(x, y, q, q * 0.75); l += `M${a(x - q * 0.5)} ${a(y - q * 0.3)}q${a(q * 0.4)} ${a(-q * 0.4)} ${a(q)} ${a(-q * 0.2)}`; }
      return f('g2', d) + t('sg', 1.2, l);
    };
    // meta' disegnata una volta, l'altra e' il suo specchio con bolle diverse
    let tacche = '';
    for (let i = 0; i <= 15; i++) { const an = Math.PI * (1.0 - 0.47 * (i / 15)), c = Math.cos(an), s = Math.sin(an); tacche += `M${a(-2 + 150 * c)} ${a(-46 + 128 * s)}L${a(-2 + 166 * c)} ${a(-46 + 143 * s)}`; }
    const meta = (seme: number) =>
      f('g3', 'M-4 -78C-60 -92 -132 -86 -164 -62c-10 8 -10 22 -4 38 20 62 86 118 170 124l-9 -28 7 -26 -9 -28 7 -28 -8 -26z') +
      f('g2', 'M-6 -74C-60 -88 -128 -82 -160 -58c-8 8 -8 18 -2 32 20 58 82 112 160 120l-7 -22 7 -26 -9 -28 7 -28 -8 -24z') + t('sg3', 2.2, tacche) +
      f('g3', 'M-10 80C-80 68 -128 22 -146 -30l6 -4C-120 18 -76 58 -11 72z') +
      f('g1', 'M-10 -66C-60 -78 -118 -74 -146 -54c-6 6 -4 12 0 22 10 28 28 50 50 66 -10 -30 4 -54 34 -62 20 -6 36 -4 46 -2l6 -18z') + bolle(9, -128 + seme, -58, 96, 60) +
      t('sw', 3.4, 'M-128 -58c26 -12 62 -14 92 -9', 0.8) + t('sg', 1.6, 'M-112 22c22 26 54 42 92 48', 0.7);
    return legno(9, 55) + f('p2', 'M14 34L128 10 372 20 382 150 346 212 70 216 6 176z') + f('p1', 'M128 10L372 20l10 130 -8 14c-60 -70 -140 -116 -246 -154z') + t('sp3', 1, 'M30 60l110 -34 210 10M20 164l60 40 250 -4M362 50l10 90', 0.7) + f('g1', tondo(60, 196, 14, 5) + tondo(320, 202, 18, 5) + tondo(352, 44, 8, 4)) +
      f('o1', tondo(196, 190, 150, 16)) +
      // ripieno che esce dai due strappi, mozzarella tirata in mezzo
      f('r2', 'M158 44h12c10 12 4 24 12 36 -6 14 6 26 0 40 6 14 -4 28 2 44 -2 8 -8 12 -16 12h-14zM232 44h-12c-10 14 -2 26 -10 40 6 12 -6 24 0 38 -8 14 4 30 -4 44 2 8 10 12 18 12h12z') +
      f('r1', 'M160 50h8c6 12 2 20 8 32 -4 14 4 24 -2 38 4 12 -2 24 0 40h-14zM230 50h-8c-6 12 2 24 -6 36 4 12 -4 22 0 36 -4 14 2 26 0 38h14z') +
      f('w', 'M160 58c12 2 18 14 34 15 18 1 24 -11 38 -15v16c-12 2 -20 7 -38 6 -16 -1 -22 -5 -34 -6zM158 96c14 0 20 9 36 8 16 0 22 -10 40 -10v20c-14 -2 -24 -5 -40 -4 -14 1 -22 6 -36 6zM162 134c10 2 16 9 33 10 17 0 25 -10 37 -12v14c-10 1 -20 4 -37 3 -15 0 -21 -1 -33 1zM168 164c10 0 16 5 27 5s17 -5 29 -6v8c-10 0 -18 2 -29 2s-17 -1 -27 -1z') +
      t('sk2', 1.3, 'M170 70c10 4 14 7 24 7s18 -4 26 -8M168 106c8 1 16 1 26 1s18 -3 28 -3M172 143c8 3 14 4 23 4s16 -3 24 -5') + f('w', 'M190 78c2 10 1 14 0 20l3 0c0 -8 1 -12 0 -20zM203 109c2 12 0 20 -1 34l3 0c1 -12 2 -22 1 -34z') +
      `<g transform="translate(172 110)rotate(7)scale(.98)">${meta(0)}</g><g transform="translate(220 110)rotate(-7)scale(-.98 .98)">${meta(12)}</g>` +
      f('v1', 'M300 206c8 -8 22 -8 30 0 -8 8 -22 8 -30 0z') + t('sv2', 1.2, 'M302 206h22') + f('r1', tondo(196, 198, 11, 4) + tondo(216, 205, 4, 2));
  },

  focaccia: () => {
    const k = caso(64);
    const C: Pt = [138, 96], R = 116, ry = 0.86;
    const E = (an: number, ra: number): Pt => [C[0] + Math.cos(an) * ra, C[1] + Math.sin(an) * ra * ry];
    let bruno = '', fosse = '', lume = '', origano = '', bordo = '';
    for (let i = 0; i < 22; i++) { const [x, y] = E(k() * 6.28, Math.sqrt(k()) * R * 0.84), q = 6 + k() * 9; bruno += `M${a(x - q)} ${a(y)}q${a(q * 0.4)} ${a(-q)} ${a(q)} ${a(-q * 0.5)}q${a(q)} ${a(q * 0.2)} ${a(q * 0.7)} ${a(q * 0.8)}q${a(-q)} ${a(q * 0.6)} ${a(-q * 1.7)} ${a(-q * 0.3)}z`; }
    // fossette delle dita, con l'olio che luccica
    for (let i = 0; i < 24; i++) { const [x, y] = E(i * 2.4 + 0.5, Math.sqrt((i + 0.5) / 24) * R * 0.86), q = 5 + k() * 3; fosse += tondo(x, y, q, q * 0.62); lume += `M${a(x - q * 0.6)} ${a(y + q * 0.25)}q${a(q * 0.6)} ${a(q * 0.4)} ${a(q * 1.2)} 0`; }
    for (let i = 0; i < 60; i++) { const [x, y] = E(k() * 6.28, Math.sqrt(k()) * R * 0.88); origano += `M${a(x)} ${a(y)}l${a(k() * 5 - 2.5)} ${a(k() * 5 - 2.5)}`; }
    for (let i = 0; i < 40; i++) { const an = i * 0.157 + k() * 0.05; bordo += `M${E(an, R * 0.93).map(a).join(' ')}L${E(an, R * 0.99).map(a).join(' ')}`; }
    const pom: [number, number, number, number][] = [];
    for (let i = 0; i < 19; i++) { const [x, y] = E(i * 2.4, Math.sqrt((i + 0.3) / 19) * R * 0.84); if (!(x > 176 && y > 88)) pom.push([x, y, 9 + (i % 4) * 1.4, (i * 67) % 360]); }
    let alveoli = '';
    for (let i = 0; i < 26; i++) { const u = k(), x = 170 + u * 178, y = 170 + u * 14 + 5 + k() * 20; alveoli += tondo(x, y, 1.5 + k() * 5, 1 + k() * 2.6); }
    return legno(2) + POMODORO +
      // teglia di ferro con la ruota
      f('o2', tondo(C[0] + 5, C[1] + 9, 131, 114)) + f('t3', tondo(C[0], C[1] + 3, 130, 113)) + f('t2', tondo(C[0], C[1], 130, 112)) + f('b', tondo(C[0], C[1] + 1, 124, 106)) +
      f('g3', tondo(C[0], C[1] + 3, R + 3, (R + 3) * ry)) + f('g2', tondo(C[0], C[1], R, R * ry)) + f('g1', tondo(C[0], C[1] - 1, R * 0.92, R * 0.92 * ry)) + f('g2', bruno) + t('sg3', 2.2, bordo, 0.8) + f('g2', fosse) + t('sw', 1.8, lume, 0.9) +
      pom.map((p) => pomodoro(...p)).join('') + f('v2', tondo(108, 60, 6.5, 5) + tondo(150, 40, 6.5, 5) + tondo(64, 104, 6.5, 5) + tondo(180, 72, 6.5, 5) + tondo(112, 146, 6.5, 5)) + f('v1', tondo(106.5, 58, 2.5, 2) + tondo(148.5, 38, 2.5, 2) + tondo(62.5, 102, 2.5, 2) + tondo(178.5, 70, 2.5, 2) + tondo(110.5, 144, 2.5, 2)) + t('sv2', 1.4, origano) +
      // il trancio su carta, taglio alto con la mollica
      f('w', 'M150 132L268 88 392 108V214L176 222 128 196z') + f('k2', 'M150 208L392 200v14L176 222z') +
      f('g3', 'M162 168L354 182v32c0 5 -4 7 -9 6L172 206c-6 0 -10 -4 -10 -9z') + f('w', 'M164 170l188 14v23l-184 -13z') + f('g1', 'M164 170l188 14v5l-188 -14z') + f('g1', alveoli) +
      f('g3', 'M354 182c22 -20 32 -44 30 -70l5 28c2 26 -10 52 -35 76z') +
      f('g2', 'M160 169C186 138 226 112 276 100c44 -10 84 -6 108 10 4 26 -8 52 -30 74z') + f('g1', 'M170 165c26 -28 64 -48 108 -58 40 -9 74 -6 98 6 2 22 -8 44 -26 62z') +
      f('g2', 'M232 134c10 -10 24 -8 26 0 -4 10 -24 10 -26 0zM318 116c10 -8 24 -4 24 4 -6 8 -24 6 -24 -4zM300 160c8 -8 22 -6 24 2 -6 7 -22 6 -24 -2zM206 158c6 -8 18 -8 20 -2 -4 6 -16 8 -20 2z') + t('sw', 2, 'M236 138q8 6 18 0M322 121q8 5 16 1M304 164q8 4 16 0') +
      pomodoro(214, 142, 13, 20) + pomodoro(274, 122, 15, 200) + pomodoro(262, 156, 13, 80) + pomodoro(336, 142, 15, 310) + pomodoro(302, 140, 10, 150) + pomodoro(358, 116, 12, 40) +
      f('v2', tondo(244, 122, 8, 6.5) + tondo(326, 168, 8, 6.5) + tondo(306, 110, 8, 6.5)) + f('v1', tondo(242, 120, 3, 2.5) + tondo(324, 166, 3, 2.5) + tondo(304, 108, 3, 2.5)) + t('sv2', 1.6, 'M196 156l4 2M230 152l3 -3M250 140l4 1M290 126l2 3M286 162l4 -2M318 130l-3 3M344 162l3 -3M364 134l-3 3M240 162l4 1M350 128l3 2');
  },
};
