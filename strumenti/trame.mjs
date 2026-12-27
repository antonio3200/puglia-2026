// node strumenti/trame.mjs: disegna le trame dei fondi (src/design/trame.css). Nessuna linea è ripetuta uguale: ogni filo, pietra e onda ha il suo scarto.
import fs from 'node:fs';
let seme = 29122026;
const caso = () => ((seme = (seme * 48271) % 2147483647) / 2147483647), tra = (a, b) => a + caso() * (b - a), n = (x) => +x.toFixed(1);
const svg = (w, h, dentro) => ({ w, h, s: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">${dentro}</svg>` });

/** Tovaglia a quadretti: fili più o meno tesi */
function quadretti() {
  const L = 56; let d = '';
  for (let i = 0; i < 9; i++) {
    const a = 2 + i * 3.1 + tra(-0.5, 0.5), w = n(tra(1.2, 2.3)), o = n(tra(0.5, 0.95));
    const b = 2 + i * 3.1 + tra(-0.5, 0.5);
    d += `<path d="M0 ${n(a)}Q${L / 2} ${n(a + tra(-1, 1))} ${L} ${n(a)}" stroke-width="${w}" opacity="${o}"/><path d="M${n(b)} 0Q${n(b + tra(-1, 1))} ${L / 2} ${n(b)} ${L}" stroke-width="${n(tra(1.2, 2.3))}" opacity="${n(tra(0.5, 0.95))}"/>`;
  }
  return svg(L, L, d);
}
/** Chianche: le lastre di calcare dei centri storici, con i colpi di scalpello */
function chianche() {
  const W = 260, R = [46, 38, 52, 44], H = R.reduce((a, b) => a + b); let d = '', t = '', y = 0;
  const onda = R.map(() => [tra(0, 6), tra(0.8, 2)]), yr = (r, x) => { const [f, a] = onda[r % 4]; return a * Math.sin((x / W) * 2 * Math.PI + f) + 0.6 * Math.sin((x / W) * 6 * Math.PI + f * 2); };
  R.forEach((h, r) => {
    let l = `M0 ${n(y + yr(r, 0))}`; for (let x = 20; x <= W; x += 20) l += `L${x} ${n(y + yr(r, x))}`;
    d += `<path d="${l}" stroke-width="${n(tra(1.1, 1.8))}"/>`; if (r === 0) d += `<path d="${l}" transform="translate(0 ${H})" stroke-width="1.4"/>`;
    for (let x = tra(8, 50); x < W - 12; x += tra(48, 92)) {
      d += `<path d="M${n(x)} ${n(y + yr(r, x))}l${n(tra(-2.4, 2.4))} ${n(h * 0.5)} ${n(tra(-2, 2))} ${n(y + h + yr(r + 1, x) - y - yr(r, x) - h * 0.5)}" stroke-width="${n(tra(1, 1.8))}"/>`;
      for (let k = 0; k < 5; k++) { const px = x + tra(8, 42), py = y + tra(9, h - 8); if (px < W - 6) t += `M${n(px)} ${n(py)}l${n(tra(1, 5))} ${n(tra(-2.5, 1))}`; }
    }
    y += h;
  });
  return svg(W, H, d + `<path d="${t}" stroke-width="1" opacity=".6"/>`);
}
/** Mare: tratti di onda interrotti */
function onde() {
  const W = 220, H = 84; let d = '';
  for (let r = 0; r < 6; r++) for (let x = tra(0, 20), y = 8 + r * 14; x < W - 30; x += tra(46, 84)) {
    const l = Math.min(tra(18, 52), W - x - 4); d += `<path d="M${n(x)} ${n(y + tra(-2, 2))}q${n(l / 4)} ${n(tra(-5, -2.6))} ${n(l / 2)} 0t${n(l / 2)} ${n(tra(-0.8, 0.8))}" stroke-width="${n(tra(1.2, 2.6))}"/>`;
  }
  return svg(W, H, d);
}
/** Rametti d'ulivo */
function ulivo() {
  const W = 190, H = 170; let d = '';
  for (const [cx, cy, g] of [[42, 44, -28], [136, 34, 48], [92, 98, 12], [34, 132, 66], [152, 126, -52]]) {
    let r = '<path d="M-26 0q24-5 50 1" stroke-width="1.4"/>';
    for (let k = 0; k < 6; k++) { const x = -20 + k * 8 + tra(-1, 1), v = k % 2 ? 1 : -1, l = tra(10, 15), a = v * tra(32, 52); r += `<path d="M0 0q${n(l / 2)} ${n(-l * 0.24)} ${n(l)} 0q${n(-l / 2)} ${n(l * 0.24)} ${n(-l)} 0z" transform="translate(${n(x)} ${n(-2 + tra(-0.6, 0.6))}) rotate(${n(a)})" fill="#000" stroke="none" opacity="${n(tra(0.6, 1))}"/>`; }
    d += `<g transform="translate(${cx} ${cy}) rotate(${n(g + tra(-6, 6))})">${r}<circle cx="${n(tra(-8, 8))}" cy="8" r="3.2" fill="#000" stroke="none"/></g>`;
  }
  return svg(W, H, d);
}
/** Rosoni di lampadine spente, come i pannelli appoggiati a terra prima di montarli */
function rosoni() {
  const W = 150, H = 150; let d = '';
  const r = (cx, cy, m) => { for (const [ra, q] of [[8, 6], [17, 11], [27, 16]]) { const f = tra(0, 1); for (let i = 0; i < q; i++) { const a = ((i + f) / q) * 2 * Math.PI, R = ra * m + tra(-0.7, 0.7); d += `<circle cx="${n(cx + R * Math.cos(a))}" cy="${n(cy + R * Math.sin(a))}" r="${n(tra(1.2, 1.9))}" fill="#000" stroke="none"/>`; } } };
  r(40, 40, 1.05); r(112, 110, 1.15); r(114, 34, 0.55); r(36, 112, 0.5);
  return svg(W, H, d);
}
const uri = (s) => `url("data:image/svg+xml,${s.replaceAll('"', "'").replaceAll('#', '%23').replaceAll('<', '%3C').replaceAll('>', '%3E')}")`;
const T = { quadretti: quadretti(), chianche: chianche(), onde: onde(), ulivo: ulivo(), rosoni: rosoni() };
const css = `/* Generato da strumenti/trame.mjs: non modificare a mano */\n:root{\n${Object.entries(T).map(([k, t]) => `  --trama-${k}:${uri(t.s)}; --misura-${k}:${t.w}px ${t.h}px;`).join('\n')}\n}\n`;
fs.writeFileSync('src/design/trame.css', css);
console.log(Object.entries(T).map(([k, t]) => `${k} ${t.s.length}`).join(', '), 'totale', css.length);
