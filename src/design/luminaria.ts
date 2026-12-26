// La firma: una spalliera di luminarie. Telaio di listelli, arco con serie di 16 lampade,
// lunetta a rosone o a ventaglio, pinnacolo in chiave. Un arco = una tappa; acceso = fatta.
export type Punto = [number, number];
const n1 = (v: number) => String(Math.round(v * 10) / 10);
/** Lampadine come trattini di lunghezza zero con estremi tondi: un solo path per colore. */
export const lampade = (p: Punto[]) => p.map(([x, y]) => `M${n1(x)} ${n1(y)}h0`).join('');
export const polare = (cx: number, cy: number, r: number, gradi: number): Punto => {
  const a = (gradi * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
export const suArco = (cx: number, cy: number, r: number, da: number, a: number, quante: number): Punto[] =>
  Array.from({ length: quante }, (_, i) => polare(cx, cy, r, da + ((a - da) * i) / (quante - 1)));
export const linea = (a: Punto, b: Punto) => `M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])}`;
export const cerchio = (cx: number, cy: number, r: number) => `M${n1(cx - r)} ${n1(cy)}a${n1(r)} ${n1(r)} 0 1 1 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 1 ${n1(-2 * r)} 0`;
export const volta = (cx: number, cy: number, r: number) => `M${n1(cx - r)} ${n1(cy)}A${n1(r)} ${n1(r)} 0 0 1 ${n1(cx + r)} ${n1(cy)}`;
/** Petalo: due archi che si incontrano, il motivo dei rosoni */
export const petalo = (cx: number, cy: number, r0: number, r1: number, gradi: number) => {
  const a = polare(cx, cy, r0, gradi), b = polare(cx, cy, r1, gradi), q = n1((r1 - r0) * 0.72);
  return `M${n1(a[0])} ${n1(a[1])}A${q} ${q} 0 0 1 ${n1(b[0])} ${n1(b[1])}A${q} ${q} 0 0 1 ${n1(a[0])} ${n1(a[1])}`;
};

const PASSO = 60, ALTEZZA = 104, IMPOSTA = 54, TERRA = 102;
type Lampada = [colore: 1 | 2 | 3 | 4, ...Punto];

function palo(x: number): string {
  let d = `M${x - 3.5} ${TERRA}V${IMPOSTA - 5}M${x + 3.5} ${TERRA}V${IMPOSTA - 5}`;
  for (let y = TERRA; y > IMPOSTA + 4; y -= 12) d += `M${x - 3.5} ${y}l7 -12M${x + 3.5} ${y}l-7 -12`;
  return d + `M${x - 5.5} ${TERRA}h11` + cerchio(x, 22, 6) + `M${x} 28V${IMPOSTA - 5}M${x} 16V9`;
}

function arco(i: number): { telaio: string; luci: Lampada[] } {
  const cx = PASSO * i + PASSO / 2, cy = IMPOSTA;
  let t = volta(cx, cy, 26.5) + volta(cx, cy, 20.5) + `M${cx - 26.5} ${cy}h53`;
  for (let g = 192; g <= 348; g += 26) t += linea(polare(cx, cy, 20.5, g), polare(cx, cy, 26.5, g));
  const l: Lampada[] = [];
  for (let k = 0; k < 4; k++) l.push([1, cx - 26.5, TERRA - 5 - k * 11.5]);
  suArco(cx, cy, 26.5, 180, 360, 16).forEach(([x, y]) => l.push([1, x, y]));
  for (let k = 3; k >= 0; k--) l.push([1, cx + 26.5, TERRA - 5 - k * 11.5]);
  const tinta = ([2, 3, 4] as const)[i % 3]!;
  if (i % 2 === 0) {
    // rosone nella lunetta
    t += cerchio(cx, cy - 8.5, 3) + cerchio(cx, cy - 8.5, 9.5);
    for (let g = 0; g < 360; g += 45) { t += petalo(cx, cy - 8.5, 3, 9.5, g); }
    for (let g = 22.5; g < 360; g += 45) { const q = polare(cx, cy - 8.5, 9.5, g); l.push([tinta, ...q]); }
    l.push([1, cx, cy - 8.5]);
  } else {
    // ventaglio
    t += volta(cx, cy, 6) + volta(cx, cy, 13.5);
    for (let g = 198; g <= 342; g += 24) { t += linea(polare(cx, cy, 6, g), polare(cx, cy, 20.5, g)); l.push([tinta, ...polare(cx, cy, 13.5, g)]); }
    l.push([1, cx, cy - 2]);
  }
  // pinnacolo in chiave
  t += `M${cx} 27.5V18M${cx} 18l-4.5 -5 4.5 -6 4.5 6z`;
  l.push([tinta, cx, 12.5], [1, cx, 4]);
  return { telaio: t, luci: l };
}

export function luminaria(opz: { archi?: number; accese?: number } = {}): string {
  const archi = Math.max(1, Math.min(14, Math.round(opz.archi ?? 6)));
  const accese = Math.max(0, Math.min(archi, opz.accese ?? 0));
  let telaio = '', spente = '', vive = '';
  for (let i = 0; i <= archi; i++) telaio += palo(PASSO * i);
  for (let i = 0; i < archi; i++) {
    const a = arco(i);
    telaio += a.telaio;
    const quota = Math.max(0, Math.min(1, accese - i));
    const k = Math.round(quota * a.luci.length);
    spente += lampade(a.luci.slice(k).map(([, x, y]) => [x, y]));
    if (!k) continue;
    let g = '';
    const on = a.luci.slice(0, k);
    if (quota === 1) g += `<path class="lum-teso" d="${a.telaio}"/>`;
    g += `<path class="lum-alone" d="${lampade(on.map(([, x, y]) => [x, y]))}"/>`;
    for (const c of [1, 2, 3, 4] as const) {
      const p = on.filter((q) => q[0] === c).map(([, x, y]): Punto => [x, y]);
      if (p.length) g += `<path class="lum-${c}" d="${lampade(p)}"/>`;
    }
    vive += `<g${i === Math.ceil(accese) - 1 ? ' class="lum-ultima"' : ''}>${g}</g>`;
  }
  return `<svg class="luminaria" viewBox="-7 -1 ${archi * PASSO + 14} ${ALTEZZA}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">` +
    `<path class="lum-legno" d="${telaio}"/>${spente && `<path class="lum-spente" d="${spente}"/>`}${vive}</svg>`;
}
