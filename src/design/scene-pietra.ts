import { a, alone, arc, archetti, caso, cielo, conci, f, g, in_, lamp, notte, ogiva, olivo, polifora, qd, r, rq, sfuma, sfumaGiu, t, tondo, type Pt, type Q } from './tratti';
import { finestre } from './scene-costa';

/** Trullo: tamburo di calce, cono di chiancarelle, cerchio di calce in cima, pinnacolo e simbolo dipinto */
function trullo(x: number, y: number, w: number, muro: number, cono: number, simbolo = -1, porta = false): string {
  const h = w / 2, cy = y - muro, cima = cy - cono;
  let anelli = '';
  const n = Math.round(cono / (muro < 12 ? 8 : 6));
  for (let i = 1; i < n; i++) { const v = i / n, m = h * 1.06 * v * (1 + 0.12 * (1 - v)), yy = cima + cono * v; anelli += `M${a(x - m)} ${a(yy)}q${a(m)} ${a(m * 0.2)} ${a(2 * m)} 0`; }
  const cn = `M${a(x - h * 1.07)} ${a(cy + 1)}Q${a(x - h * 0.42)} ${a(cy - cono * 0.52)} ${a(x - 2.5)} ${a(cima)}h5Q${a(x + h * 0.42)} ${a(cy - cono * 0.52)} ${a(x + h * 1.07)} ${a(cy + 1)}Q${a(x)} ${a(cy + h * 0.26)} ${a(x - h * 1.07)} ${a(cy + 1)}z`;
  const ombra = `M${a(x + 1)} ${a(cima)}h1.5Q${a(x + h * 0.42)} ${a(cy - cono * 0.52)} ${a(x + h * 1.07)} ${a(cy + 1)}Q${a(x + h * 0.7)} ${a(cy + h * 0.12)} ${a(x + h * 0.38)} ${a(cy + h * 0.12)}Q${a(x + h * 0.2)} ${a(cy - cono * 0.5)} ${a(x + 1)} ${a(cima)}z`;
  const SIMBOLI = [
    'M0 -9V8M-6 -3H6', // croce
    'M0 7C-11 -1 -7 -9 0 -4 7 -9 11 -1 0 7M-8 -9L8 6M8 6l-1 -4M8 6l-4 0', // cuore trafitto
    'M0 -8V8M-6 -8c0 9 12 9 12 0M-3 8h6', // candelabro
    'M5 -8a8 8 0 1 0 0 15a6.5 6.5 0 0 1 0 -15', // luna
    'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M0 -9v3M0 6v3M-9 0h3M6 0h3M-6.5 -6.5l2 2M4.5 4.5l2 2M6.5 -6.5l-2 2M-4.5 4.5l-2 2M0 -3V3M-3 0H3', // sole radiato
  ];
  return qd('k1', rq(x - h, cy, w, muro)) + (muro < 12 ? r('k2', x + h * 0.3, cy, h * 0.7, muro) : sfuma('k2', rq(x + h * 0.1, cy, h * 0.9, muro), 5, 0.1, 0.95)) +
    f('t1', cn) + f('t2', ombra) + t('st', 0.8, anelli, 0.75) + (simbolo >= 0 ? g(t('sk', 1.7, SIMBOLI[simbolo]!), x - h * 0.1, cy - cono * 0.34, w / 62) : '') +
    f('k1', `M${a(x - 5)} ${a(cima + 5)}l2.5 -7h5l2.5 7q-5 2.5 -10 0z`) + f('k1', `M${a(x - 1.5)} ${a(cima - 2)}v-3h3v3z` + tondo(x, cima - 8, 3.5)) +
    (porta ? f('k2', arc(x - h * 0.25, y, w * 0.32, muro * 0.92)) + f('o2', arc(x - h * 0.25, y, w * 0.24, muro * 0.8)) + f('l', `M${a(x + h * 0.38)} ${a(cy + muro * 0.32)}h5v6h-5z`) : f('l', `M${a(x - 2.5)} ${a(cy + muro * 0.35)}h5v6h-5z`));
}

/** Arco di luminaria visto in prospettiva dentro un vicolo */
function arcoLuci(x: number, y: number, s: number, c: string): string {
  const R = 100, cy = -70, pt: Pt[] = [], in2: Pt[] = [];
  for (let i = 0; i <= 14; i++) { const an = Math.PI + (Math.PI * i) / 14; pt.push([x + s * R * Math.cos(an), y + s * (cy + R * Math.sin(an) * 0.8)]); if (i % 2) in2.push([x + s * 82 * Math.cos(an), y + s * (cy + 82 * Math.sin(an) * 0.78)]); }
  for (let i = 1; i < 5; i++) pt.push([x - s * R, y + s * (cy + i * 26)], [x + s * R, y + s * (cy + i * 26)]);
  let raggi = '';
  for (const p of in2) raggi += `M${a(p[0])} ${a(p[1])}L${a(x + (p[0] - x) * 1.2)} ${a(y + s * cy + (p[1] - y - s * cy) * 1.22)}`;
  const A = (q: number) => `M${a(x - s * q)} ${a(y + s * 60)}V${a(y + s * cy)}A${a(s * q)} ${a(s * q * 0.8)} 0 0 1 ${a(x + s * q)} ${a(y + s * cy)}V${a(y + s * 60)}`;
  const ry = y + s * (cy - 98), ros: Pt[] = [];
  for (let i = 0; i < 8; i++) ros.push([x + s * 15 * Math.cos(i * 0.785), ry + s * 15 * Math.sin(i * 0.785)]);
  return t('sk', Math.max(0.6, s * 1.6), A(R) + A(82) + raggi + tondo(x, ry, s * 15) + tondo(x, ry, s * 5)) + notte(t('sl', s * 13, pt.map((p) => `M${a(p[0])} ${a(p[1])}h0`).join(''), 0.22)) +
    lamp(pt, 'sl', Math.max(1.8, s * 5.5)) + lamp([...in2, ...ros], c, Math.max(1.6, s * 5));
}

export const pietra = {
  barletta: () => {
    // baluardo lanceolato: lo sperone verso chi guarda, due facce a scarpa che fuggono
    const baluardo = (x: number, sx: number, dx: number, seme: number) => {
      const S: Q = [[sx, 106], [x, 92], [x, 194], [sx - 8, 176]], D: Q = [[x, 92], [dx, 106], [dx + 8, 176], [x, 194]];
      return qd('p1', S) + qd('p2', D) + sfuma('p3', D, 11, 0.12, 0.72) + conci(S, 12, 7, seme) + conci(D, 12, 7, seme + 4) +
        f('p2', `M${sx - 2} 118L${x} 107v5L${sx - 2} 123z`) + f('p3', `M${x} 107L${dx + 2} 118v5L${x} 112z`) +
        f('p1', `M${sx - 2} 107L${x} 92 ${dx + 2} 107 ${dx + 2} 103 ${x} 87 ${sx - 2} 103z`) + f('p2', `M${sx} 103L${x} 87.5 ${dx} 103 ${(sx + dx) / 2} 95z`) +
        f('b', `M${a((sx + x) / 2 - 5)} ${138}l9 -1.5v6l-9 1.5zM${a((x + dx) / 2 - 4)} ${137}l9 1.5v6l-9 -1.5z`);
    };
    const corpo: Q = rq(128, 74, 134, 84);
    return cielo(150, 12, [64, 36]) + r('m2', 0, 138, 390, 14) + t('sm', 1, 'M4 143h50M300 142h70M340 147h46M20 148h40') +
      // campanile della cattedrale, lontano
      f('p3', 'M50 142V84h16v58z') + f('p2', 'M48 84h20l-10 -20z') + f('l', arc(58, 104, 6, 11)) + f('p3', 'M66 142v-22l16 -8 16 8v22z') +
      f('v2', 'M0 148c60 -5 330 -5 390 0v72H0z') + f('v1', 'M0 160c80 -4 300 -4 390 0v60H0z') +
      // corpo del castello
      qd('p1', corpo) + sfuma('p2', rq(206, 74, 56, 84), 8, 0.06, 0.8) + conci(corpo, 11, 11, 26, 0.24) + r('p2', 125, 70, 140, 5) + archetti(128, 81, 262, 81, 18) + r('p2', 128, 112, 134, 2.5) + f('p3', 'M150 70V52h26v18z') + r('p2', 148, 49, 30, 4) + t('sp3', 1.4, 'M163 49V24') + f('r1', 'M163 24c10 -4 14 4 25 0v12c-11 4 -15 -4 -25 0z') +
      polifora(146, 105, 11, 13, 2) + polifora(172, 105, 11, 13, 2) + polifora(219, 105, 11, 13, 2) + polifora(244, 105, 11, 13, 2) +
      f('p3', 'M180 158v-38h30v38z') + f('p2', 'M178 121h34v-5h-34z') + f('l', arc(195, 158, 18, 32)) + t('so2', 1.8, 'M186 142h18M195 158v-31') + f('p1', 'M189 113h12v-9l-6 -4 -6 4z') + f('b', 'M150 128h5v9h-5zM234 128h5v9h-5z') +
      // fossato e ponte
      f('v2', 'M132 158h126l24 62H108z') + sfumaGiu('v2', 0, 176, 390, 44, 7) +
      f('p1', 'M184 158h22l24 62h-70z') + t('sp3', 1, 'M181 166h28M178 174h34M174 184h42M170 195h50M165 208h60') + f('p2', 'M182 158h3l-22 62h-9zM205 158h3l28 62h-9z') + f('p3', 'M208 158l28 62h4l-28 -62zM182 158l-28 62h-3l27 -62z') +
      baluardo(72, -4, 138, 3) + baluardo(318, 252, 394, 9) + alone(195, 146, 26) +
      olivo(20, 214, 0.5, 9) + olivo(372, 216, 0.56, 12) + lamp([[168, 200], [222, 200], [176, 176], [214, 176]]) ;
  },

  alberobello: () =>
    cielo(120, 23, [316, 30]) + f('v2', 'M0 104c70 -14 110 -10 170 -16 80 -8 160 -2 220 8v40H0z') +
    // il rione che sale
    [[30, 118, 30], [78, 110, 30], [122, 105, 29], [164, 101, 28], [204, 100, 29], [246, 102, 28], [290, 107, 30], [336, 112, 30]].map(([x, y, w]) => trullo(x!, y!, w!, 9, w! * 0.92)).join('') +
    r('k2', 0, 112, 390, 40) + [[52, 145, 50, 0], [136, 139, 48, 4], [186, 137, 44, -1], [238, 139, 50, 2], [318, 144, 48, -1]].map(([x, y, w, s]) => trullo(x!, y!, w!, 15, w! * 0.95, s!)).join('') +
    f('v2', 'M124 150c8 -10 22 -8 26 2zM280 152c8 -10 20 -8 24 2z') +
    // la strada in salita e i trulli grandi davanti
    f('k3', 'M0 146h390v74H0z') + f('p2', 'M176 146h38l54 74H128z') + t('sp3', 1, 'M172 152h46M168 159h55M162 168h67M154 179h83M145 192h103M136 206h122', 0.8) + f('k2', 'M176 146l-48 74h-14l54 -74zM214 146l54 74h14l-60 -74z') +
    f('k1', 'M66 152h40v68H66z') + f('k2', 'M282 152h40v68h-40z') +
    trullo(96, 214, 66, 36, 60, 2, true) + trullo(26, 220, 86, 42, 82, 1, true) + trullo(296, 214, 66, 36, 60, 3, true) + trullo(366, 220, 88, 42, 84, 0, true) +
    f('k1', 'M62 154v-26h9v26z') + r('k2', 60, 125, 13, 4) + f('k1', 'M326 158v-26h9v26z') + r('k2', 324, 129, 13, 4) +
    f('r2', 'M130 208h12l-2 12h-8zM252 208h12l-2 12h-8z') + t('sv', 2.4, 'M136 208c-1 -8 -6 -9 -8 -14M136 208c1 -9 5 -10 6 -16M258 208c-1 -8 -5 -9 -7 -14M258 208c1 -9 5 -10 7 -15') + f('r1', tondo(128, 193, 2.5) + tondo(142, 191, 2.5) + tondo(251, 193, 2.5) + tondo(265, 192, 2.5)),

  locorotondo: () => {
    // pareti in fuga: tre cummerse per lato, timpano ripido verso il vicolo
    const V: Pt = [195, 138];
    const parete = (s: number) => {
      const X = [195, 150, 108, 74, 52]; // distanze dal centro
      let out = '';
      for (let i = 0; i < 4; i++) {
        const x0 = 195 + s * X[i]!, x1 = 195 + s * X[i + 1]!, k0 = X[i]! / 100, k1 = X[i + 1]! / 100;
        const top = (k: number) => V[1] - 92 * k - 6, giu = (k: number) => V[1] + 54 * k, m = (x0 + x1) / 2, km = (k0 + k1) / 2;
        const Q1: Q = [[x0, top(k0)], [x1, top(k1)], [x1, giu(k1)], [x0, giu(k0)]];
        out += f(s < 0 ? 't2' : 't1', `M${a(x0)} ${a(top(k0) + 2)}L${a(m)} ${a(top(km) - 46 * km)} ${a(x1)} ${a(top(k1) + 2)}z`) + f(s < 0 ? 'k2' : 'k1', `M${a(x0 - s * 4 * k0)} ${a(top(k0) + 3)}L${a(m)} ${a(top(km) - 37 * km)} ${a(x1 + s * 4 * k1)} ${a(top(k1) + 3)}z`) +
          qd(s < 0 ? 'k2' : 'k1', Q1) + (s < 0 ? sfuma('k3', Q1, 5, 0.06, 0.3) : '') + f('k3', `M${a(x1)} ${a(top(k1))}l${a(-s * 2.5 * k1)} 0V${a(giu(k1))}h${a(s * 2.5 * k1)}z`);
        const P = (u: number, v: number) => in_(Q1, u, v), q4 = (c: string, u: number, v: number, du: number, dv: number) => qd(c, [P(u, v), P(u + du, v), P(u + du, v + dv), P(u, v + dv)]);
        out += q4('k3', 0.32, 0.2, 0.36, 0.17) + q4(i % 2 ? 'b' : 'l', 0.37, 0.22, 0.26, 0.15);
        out += i === 1 || i === 3 ? q4('v2', 0.28, 0.63, 0.42, 0.37) + q4('b', 0.48, 0.63, 0.02, 0.37) : q4('o2', 0.3, 0.6, 0.4, 0.4) + q4('l', 0.36, 0.63, 0.28, 0.1);
        if (i < 3) { // balconcino con gerani
          const p = P(0.2, 0.45), q = P(0.8, 0.45), h = 10 * km;
          out += t('s', 1.2 * km + 0.4, `M${a(p[0])} ${a(p[1])}L${a(q[0])} ${a(q[1])}M${a(p[0])} ${a(p[1] - h)}L${a(q[0])} ${a(q[1] - h)}` + [0, 0.25, 0.5, 0.75, 1].map((u) => { const z: Pt = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; return `M${a(z[0])} ${a(z[1])}v${a(-h)}`; }).join('')) +
            lamp([[p[0] + (q[0] - p[0]) * 0.2, p[1] - h], [p[0] + (q[0] - p[0]) * 0.5, p[1] - h - 1], [p[0] + (q[0] - p[0]) * 0.8, q[1] - h]], 'sv', 5 * km) + lamp([[p[0] + (q[0] - p[0]) * 0.28, p[1] - h - 2], [p[0] + (q[0] - p[0]) * 0.62, p[1] - h - 2]], 'sr', 3.4 * km);
        }
      }
      return out;
    };
    return cielo(150, 45, [120, 22]) +
      // cupola e campanile di San Giorgio
      f('p2', 'M214 96V56h13v40z') + f('p1', 'M212 56h17l-8 -14z') + f('b', arc(220.5, 74, 5, 10)) + f('t1', 'M172 96c0 -18 8 -27 20 -28 12 1 20 10 20 28z') + f('t2', 'M194 68c11 2 18 11 18 28h-12c1 -12 -1 -22 -6 -28z') + f('p1', 'M189 68v-7h6v7zM170 95h44v4h-44z') +
      // cummersa in fondo
      f('t2', 'M140 118l28 -30 28 30zM192 116l24 -26 24 26z') + r('k2', 143, 116, 50, 50) + r('k1', 193, 114, 45, 52) + f('k1', 'M197 115l19 -21 19 21z') + f('k2', 'M146 117l22 -24 22 24z') + finestre(rq(146, 122, 46, 28), 3, 2, 5, 8, 6) + f('l', arc(216, 166, 12, 24)) + f('b', arc(216, 134, 6, 10)) +
      f('p2', 'M143 165h104l143 55H0z') + t('sp3', 1, 'M130 172h130M112 180h166M88 191h214M58 205h274M195 165v55M172 165l-46 55M218 165l46 55M155 165L60 220M235 165l95 55', 0.7) +
      parete(-1) + parete(1) + arcoLuci(195, 142, 0.44, 'sl2') + arcoLuci(195, 142, 0.72, 'sl3') + arcoLuci(195, 142, 1.2, 'sl2');
  },

  'bari-vecchia': () => {
    const k = caso(19);
    let orec = '';
    for (let i = 0; i < 4; i++) {
      let riga = '', ombra = '', dito = '';
      const s = 0.62 + i * 0.16;
      for (let j = 0; j < 17 - i; j++) {
        const x = 195 + (j - (16 - i) / 2) * (19 + i * 5) + k() * 5, y = 187 + i * 9.5 + k() * 2.5;
      if (x < -8 || x > 396 || (i > 1 && Math.abs(x - 322) < 34)) continue;
        ombra += `M${Math.round(x)} ${Math.round(y + 3 * s)}h4`; riga += `M${Math.round(x)} ${Math.round(y)}h4`; dito += `M${Math.round(x - 1)} ${a(y + 0.5)}q3 -4 6 0`;
      }
      orec += t('so2', 9.6 * s, ombra) + t('sw', 9.2 * s, riga) + t('sg2', 1.2, dito);
    }
    const fac: Q = rq(140, 70, 110, 104);
    return cielo(160, 29, [44, 34]) +
      f('p3', 'M0 176v-60h34v-10h30v70zM326 176v-64h26v-12h38v76z') + finestre(rq(2, 118, 60, 40), 4, 2, 5, 8, 14) + finestre(rq(328, 114, 60, 44), 4, 2, 5, 8, 22) +
      // torri tronche ai fianchi
      r('p1', 66, 46, 36, 130) + sfuma('p2', rq(84, 46, 18, 130), 5, 0.1, 0.95) + conci(rq(66, 50, 36, 126), 20, 4, 6) + f('p2', 'M64 43h40v4H64zM65 80h38v2.5H65zM65 112h38v2.5H65z') + f('p3', arc(84, 76, 22, 26)) + f('b', arc(78.5, 76, 8, 19) + arc(89.5, 76, 8, 19)) + polifora(84, 106, 12, 14, 2, 'b') +
      r('p1', 288, 66, 34, 110) + sfuma('p2', rq(304, 66, 18, 110), 5, 0.1, 0.95) + conci(rq(288, 70, 34, 106), 17, 4, 16) + f('p2', 'M286 63h38v4h-38zM287 98h36v2.5h-36z') + f('b', arc(305, 92, 9, 16)) + polifora(305, 126, 11, 14, 2, 'b') +
      // facciata a capanna, navatelle a spiovente
      f('p1', 'M102 176v-62l38 -14v76zM288 176v-62l-38 -14v76z') + f('p2', 'M100 115l40 -15v-5l-40 15zM290 115l-40 -15v-5l40 15z') + sfuma('p2', [[250, 102], [288, 116], [288, 176], [250, 176]], 6, 0.1, 0.8) +
      qd('p1', fac) + f('p1', 'M140 71l55 -31 55 31z') + sfuma('p2', rq(222, 70, 28, 104), 5, 0.08, 0.7) + conci(rq(140, 74, 110, 100), 16, 13, 33, 0.26) + f('p2', 'M136 72l59 -34 59 34v-5l-59 -34 -59 34z') +
      archetti(143, 75, 195, 45, 9) + archetti(195, 45, 247, 75, 9) + archetti(104, 119, 138, 106, 6) + archetti(252, 106, 286, 119, 6) + r('p2', 154, 70, 4, 106) + r('p2', 232, 70, 4, 106) +
      f('p3', tondo(195, 62, 7)) + f('l', tondo(195, 62, 4.5)) + polifora(171, 100, 11, 17, 2) + polifora(195, 100, 11, 17, 2) + polifora(219, 100, 11, 17, 2) + f('l', arc(195, 122, 7, 14)) + r('p2', 140, 107, 110, 2) +
      // protiro su colonne, portali
      f('p2', 'M172 136l23 -16 23 16z') + f('p3', arc(195, 176, 36, 47)) + f('o2', arc(195, 176, 24, 39)) + f('l', 'M184 148a11 11 0 0 1 22 0z') + t('s', 1, 'M195 176v-28') + r('p1', 173, 140, 5, 32) + r('p1', 212, 140, 5, 32) + f('p2', 'M170 172h11v4h-11zM209 172h11v4h-11zM171 137h9v3h-9zM210 137h9v3h-9z') +
      f('p3', arc(121, 176, 18, 30) + arc(269, 176, 18, 30)) + f('o2', arc(121, 176, 13, 26) + arc(269, 176, 13, 26)) + alone(195, 150, 24) + alone(121, 158, 14) + alone(269, 158, 14) +
      // tavolaccio con le orecchiette
      f('o2', 'M-4 176h398v44H-4z') + f('o1', 'M-4 178h398v42H-4z') + t('so2', 0.9, 'M0 186h120M150 184h200M20 197h90M180 199h150M0 209h70M120 211h240M60 217h130', 0.6) + orec +
      g(f('k2', 'M-26 -2L18 -7c6 0 8 3 7 5L-25 3z') + f('b', 'M-26 -3l-22 3c-4 1 -4 6 0 6l22 -3z'), 326, 210) + g(f('w', 'M-15 0c8 -7 22 -7 30 0 -6 4 -24 4 -30 0z'), 322, 197);
  },

  'castel-del-monte': () => {
    // otto torri ai vertici: davanti se ne vedono quattro
    const faccia = (Q1: Q, ombra: number, seme: number) => qd('p1', Q1) + (ombra ? sfuma(ombra > 1 ? 'p3' : 'p2', Q1, 7, ombra > 1 ? 0.25 : 0.1, ombra > 1 ? 0.6 : 0.7) : '') + conci(Q1, 12, 6, seme, 0.3) + qd('p2', [in_(Q1, 0, 0.48), in_(Q1, 1, 0.48), in_(Q1, 1, 0.52), in_(Q1, 0, 0.52)]) + qd('p2', [in_(Q1, 0, 0), in_(Q1, 1, 0), in_(Q1, 1, 0.035), in_(Q1, 0, 0.035)]);
    const torre = (x: number, y0: number, y1: number, w: number, seme: number, scura: boolean) => {
      const A: Q = [[x - w / 2, y0 + 1.5], [x - w * 0.2, y0], [x - w * 0.2, y1 + 2], [x - w / 2, y1]], B: Q = [[x - w * 0.2, y0], [x + w * 0.2, y0], [x + w * 0.2, y1 + 2], [x - w * 0.2, y1 + 2]], C: Q = [[x + w * 0.2, y0], [x + w / 2, y0 + 1.5], [x + w / 2, y1], [x + w * 0.2, y1 + 2]];
      const fascia = (v: number, h: number) => f('p2', `M${a(x - w / 2 - 1)} ${a(v + 1)}L${a(x - w * 0.2)} ${a(v)}h${a(w * 0.4)}L${a(x + w / 2 + 1)} ${a(v + 1)}v${h}L${a(x + w * 0.2)} ${a(v + h)}h${a(-w * 0.4)}L${a(x - w / 2 - 1)} ${a(v + 1 + h)}z`);
      return qd(scura ? 'p2' : 'p1', A) + qd(scura ? 'p2' : 'p1', B) + (scura ? sfuma('p3', B, 4, 0.2, 0.5) : sfuma('p2', B, 4, 0.1, 0.6)) + qd('p3', C) + conci([A[0], B[1], B[2], A[3]], 13, 3, seme, 0.34) + fascia(y0 + (y1 - y0) * 0.48, 2.5) + fascia(y0 - 1, 3) + fascia(y1 - 5, 4) + f('b', `M${a(x - 1)} ${a(y0 + 18)}h2v9h-2zM${a(x - 1)} ${a(y0 + 60)}h2v9h-2z`);
    };
    let erba = '';
    const k = caso(8);
    for (let i = 0; i < 40; i++) erba += `M${a(k() * 390)} ${a(186 + k() * 32)}l${a(2 + k() * 3)} ${a(-4 - k() * 3)}M${a(k() * 390)} ${a(196 + k() * 22)}h${a(8 + k() * 14)}`;
    return cielo(176, 70, [70, 38]) + f('e2', 'M0 172c50 -8 90 -10 120 -10h160c40 2 80 6 110 12v46H0z') + f('v2', 'M0 186c40 -22 90 -26 128 -28h136c50 4 96 14 126 30v32H0z') + f('v1', 'M0 200c60 -24 120 -32 180 -32 80 0 150 12 210 32v20H0z') +
      f('p2', 'M181 172h28c4 16 -24 22 -10 48h-62c-10 -24 46 -30 44 -48z') + t('sv2', 1.3, erba) +
      faccia([[104, 86], [158, 82], [158, 172], [104, 166]], 0, 5) + faccia([[232, 82], [286, 86], [286, 166], [232, 172]], 2, 6) + faccia([[158, 82], [232, 82], [232, 173], [158, 173]], 1, 7) +
      // monofore in basso, bifore in alto
      f('p3', arc(131, 153, 9, 15) + arc(259, 153, 9, 15)) + f('l', arc(131, 153, 5, 12) + arc(259, 153, 5, 12)) + polifora(131, 114, 13, 15, 2) + polifora(259, 114, 13, 15, 2) + polifora(195, 112, 14, 16, 2) +
      // portale con timpano
      f('p2', 'M177 173v-34h36v34zM173 140l22 -13 22 13z') + f('p3', 'M178 138l17 -10 17 10z') + f('p3', ogiva(195, 173, 22, 32)) + f('l', ogiva(195, 173, 16, 27)) + t('sp3', 1.2, 'M181 173v-32M209 173v-32') + f('p2', 'M175 172h40v3h-40zM170 175h50v3h-50z') +
      torre(98, 80, 169, 28, 3, false) + torre(292, 80, 169, 28, 4, true) + torre(158, 74, 176, 30, 8, false) + torre(232, 74, 176, 30, 9, true) + alone(195, 160, 26) +
      olivo(40, 200, 0.62, 4) + olivo(352, 202, 0.7, 7) + olivo(18, 212, 0.8, 14);
  },

  grotte: () => {
    const k = caso(52);
    // cortina di stalattiti: punte irregolari lungo un soffitto
    const cortina = (c: string, base: number, lmin: number, lmax: number, passo: number, buco: [number, number]) => {
      const tratto = (da: number, aa: number) => {
        let d = `M${da} -4V${base}`;
        for (let x = da; x < aa; ) {
          const w = Math.min(passo * (0.6 + k() * 0.9), Math.max(6, aa - x)), l = lmin + k() ** 2 * (lmax - lmin);
          d += `q${a(w * 0.34)} ${a(l * 0.16)} ${a(w * 0.46)} ${a(l)}h${a(w * 0.08)}q${a(w * 0.12)} ${a(-l * 0.84)} ${a(w * 0.46)} ${a(-l)}`;
          x += w;
        }
        return d + 'V-4z';
      };
      return f(c, tratto(-6, buco[0]) + tratto(buco[1], 396));
    };
    const stalagmite = (c: string, x: number, y: number, w: number, h: number, ombra = 'p3') => {
      let an = '';
      for (let i = 1; i < h / 8; i++) { const v = i / (h / 8), m = (w / 2) * (0.16 + 0.84 * v * v); an += `M${a(x - m * 0.8)} ${a(y - h + h * v)}q${a(m * 0.8)} ${a(3)} ${a(m * 1.6)} 0`; }
      return f(c, `M${a(x - w / 2)} ${y}q${a(w * 0.36)} ${a(-h * 0.2)} ${a(w * 0.42)} ${-h}q${a(w * 0.08)} -4 ${a(w * 0.16)} 0q${a(w * 0.06)} ${a(h * 0.8)} ${a(w * 0.42)} ${h}z`) +
        f(ombra, `M${a(x + w * 0.02)} ${a(y - h)}q${a(w * 0.04)} -1 ${a(w * 0.06)} 0q${a(w * 0.06)} ${a(h * 0.8)} ${a(w * 0.42)} ${h}h${a(-w * 0.3)}q${a(-w * 0.16)} ${a(-h * 0.3)} ${a(-w * 0.18)} ${-h}z`) + t('sp3', 1, an, 0.8);
    };
    return `<path fill="#141A38" d="M0 0h390v220H0z"/>` +
      // sale lontane, poi la Grave: il soffitto crollato, aperto sul cielo
      `<g opacity=".45">` + cortina('p3', 60, 10, 44, 13, [128, 266]) + f('p3', 'M96 220v-58c12 -8 20 -20 40 -18 10 -14 26 -12 34 -2 14 -8 34 -6 44 4 12 -10 30 -8 40 4 14 -2 24 8 36 14v56z') + '</g>' +
      f('p3', 'M112 -4h166c4 26 -2 50 -22 62 -30 16 -92 16 -120 0 -20 -14 -28 -38 -24 -62z') + f('p2', 'M124 -4h142c2 22 -4 40 -20 50 -26 12 -76 12 -100 0 -16 -12 -24 -30 -22 -50z') + f('c2', 'M138 -4h114c2 18 -4 32 -16 38 -22 10 -62 10 -82 0 -12 -8 -18 -22 -16 -38z') + f('c3', 'M140 14c8 18 28 24 54 24s46 -6 54 -24c2 10 -4 16 -12 20 -22 10 -62 10 -82 0 -8 -4 -14 -10 -14 -20z') + notte(t('sw', 1.6, 'M160 8h0M186 16h0M214 6h0M232 14h0M200 26h0')) +
      f('v2', 'M138 -4c0 10 2 18 8 26 3 -8 0 -12 6 -16 -2 -5 2 -7 1 -10zM252 -4c0 12 -3 22 -9 29 -3 -8 1 -13 -5 -17 2 -5 -1 -8 0 -12z') +
      f('p3', 'M0 220V96c40 -10 70 4 104 34 30 20 60 26 92 26 44 0 74 -18 104 -42 30 -22 60 -30 90 -24v130z') +
      cortina('p3', 34, 14, 78, 17, [104, 286]) + cortina('p2', 14, 8, 82, 21, [108, 282]) + cortina('p1', 3, 4, 46, 15, [106, 284]) +
      // colonna formata, stalagmiti
      f('p2', 'M56 0c2 40 12 60 12 96 0 40 -10 60 -18 86h62c-10 -24 -18 -46 -18 -84 0 -38 8 -60 14 -98z') + sfuma('p3', [[78, 0], [106, 0], [98, 182], [84, 182]], 5, 0.15, 1) + f('p1', 'M60 0c2 40 11 60 11 96 0 40 -9 60 -15 86h14c4 -30 8 -48 8 -86 0 -38 -4 -60 -4 -96z') + t('sp3', 1.1, 'M66 30q12 5 26 0M70 58q9 4 20 0M72 84q8 4 18 0M70 112q10 4 20 0M66 138q12 5 28 0M60 162q16 6 38 0') +
      stalagmite('p2', 330, 190, 46, 92) + stalagmite('p1', 362, 200, 40, 62) + stalagmite('p2', 300, 188, 24, 40) + stalagmite('p2', 20, 196, 40, 56) + stalagmite('p1', 128, 186, 20, 30) +
      // specchio d'acqua e passerella con visitatori
      f('m1', 'M0 190c70 -12 320 -12 390 0v30H0z') + f('m2', 'M150 186c30 -4 62 -4 90 0 10 10 6 24 -4 34h-78c-14 -10 -18 -24 -8 -34z') + t('sm', 1.4, 'M168 196h48M180 204h36M164 212h60M30 202h50M300 204h60M100 212h28') +
      f('o1', 'M112 178h176v5H112z') + t('so2', 2, 'M124 183v14M160 183v12M200 183v12M240 183v12M276 183v14') + t('sg', 1.4, 'M112 165h176M120 178v-13M144 178v-13M168 178v-13M192 178v-13M216 178v-13M240 178v-13M264 178v-13M284 178v-13') +
      f('b', 'M180 178v-16q0 -5 4 -5t4 5v16zM194 178v-14q0 -5 3.5 -5t3.5 5v14zM207 178v-17q0 -5 4 -5t4 5v17z' + tondo(184, 153, 3) + tondo(197.5, 155.5, 2.8) + tondo(211, 152, 3)) + `<path fill="#FFD261" opacity=".16" d="${tondo(320, 176, 34, 26) + tondo(84, 176, 40, 26)}"/>` + lamp([[320, 184], [84, 182], [140, 184], [262, 184]], 'sl', 3.5);
  },
};
