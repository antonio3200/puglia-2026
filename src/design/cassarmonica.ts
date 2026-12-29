// La cassarmonica: il palco illuminato dove in Puglia suonano le bande nelle feste di paese.
// Una campata per strumento. Quella di chi ha consegnato si accende e il musicista sale; le altre hanno solo il leggio.
import { lampade, suArco, type Punto } from './luminaria';
import type { Strumento } from '../app/banda-suono';

/** L'ordine sul palco: i grandi ai lati, le percussioni in mezzo */
export const PALCO: Strumento[] = ['bombardino', 'clarinetto', 'rullante', 'grancassa', 'piatti', 'flicorno'];
const PIEDI = 250, LATO = 52, SX = 39;
const centro = (i: number) => SX + LATO * i + LATO / 2;

const STATURA = [1, 0.94, 1.02, 0.97, 1.05, 0.95];
const PELLE = ['#E2A67C', '#F0C39C', '#D99A6E', '#EBB68D', '#E6AE84', '#F2C8A4'];
const CAPELLI = ['#3A2A26', '#6B4327', '#241E22', '#4A3024', '#7A4B2A', '#2E2426'];

const ottone = 'fill="var(--i-oro)" stroke="var(--i-oro3)" stroke-width="1.6" stroke-linejoin="round"';
const canna = (d: string, w: number) => `<path d="${d}" fill="none" stroke="var(--i-oro3)" stroke-width="${w + 2.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="var(--i-oro)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const manica = (d: string) => `<path d="${d}" fill="none" stroke="var(--i-rosso2)" stroke-width="7.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const mano = (x: number, y: number, p: string) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${p}"/>`;

/** Gli strumenti, con l'origine tra i piedi del musicista */
const ARNESI: Record<Strumento, (p: string) => string> = {
  grancassa: (p) => `<circle cx="-1" cy="-37" r="20.5" fill="var(--i-latte)" stroke="var(--i-rosso2)" stroke-width="4.4"/><path d="M-19-46l8 8-9 9M17-47l-8 9 9 9M-8-19l7-8 8 8M-9-55l8 8 8-8" fill="none" stroke="var(--i-oro2)" stroke-width="1.7" stroke-linejoin="round"/><path d="M-9-35c3-5 13-6 16-1" fill="none" stroke="var(--i-segno)" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>${manica('M12-59l11 10')}<path d="M24-49l-7-9" stroke="var(--i-legno2)" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="-60" r="4.6" fill="var(--i-latte)" stroke="var(--i-pietra2)" stroke-width="1.2"/>${mano(24, -48, p)}`,
  rullante: (p) => `<path d="M-14-47h27l-1 15h-25z" fill="var(--i-mare2)"/><path d="M-14-47l6 15 7-15 7 15 7-15" fill="none" stroke="var(--i-latte)" stroke-width="1.5"/><rect x="-15.5" y="-50" width="30" height="4.4" rx="2" fill="var(--i-latte)"/><rect x="-14.6" y="-34" width="28" height="3.8" rx="1.9" fill="var(--i-oro)"/>${manica('M-12-61l-7 9')}${manica('M12-61l8 8')}<path d="M-19-51l13 2M20-52l-12-5" stroke="var(--i-legno)" stroke-width="2.3" stroke-linecap="round"/>${mano(-19, -51, p)}${mano(20, -52, p)}`,
  piatti: (p) => `${manica('M-12-62l-6-7')}${manica('M12-62l7-6')}<ellipse cx="-13" cy="-70" rx="5" ry="16" transform="rotate(-13 -13 -70)" ${ottone}/><ellipse cx="14" cy="-69" rx="5" ry="16" transform="rotate(12 14 -69)" ${ottone}/><ellipse cx="-14.6" cy="-70" rx="1.7" ry="4.6" transform="rotate(-13 -14 -70)" fill="var(--i-oro3)"/><ellipse cx="15.8" cy="-69" rx="1.7" ry="4.6" transform="rotate(12 15 -69)" fill="var(--i-oro3)"/>${mano(-18, -68, p)}${mano(19, -67, p)}`,
  clarinetto: (p) => `${manica('M-11-61l-1 12 10 1')}${manica('M12-61l2 9-8 5')}<path d="M1-75l5 33" stroke="var(--i-buio)" stroke-width="4.2" stroke-linecap="round"/><path d="M2.6-41l7.6-1.4 3 6.4-10 1.6z" fill="var(--i-buio)"/><path d="M2.4-66l1.4 9M4-54l.8 5" stroke="var(--i-calce2)" stroke-width="1.5" stroke-linecap="round"/>${mano(0, -52, p)}${mano(6, -47, p)}`,
  flicorno: (p) => `${manica('M-11-61l1 7 10-6')}${manica('M12-61l5 5-5-6')}${canna('M1-74h13c6 0 6 9 0 9H4c-5 0-5-6 0-6', 2.6)}<path d="M13-76c5 0 7-3 10-6v17c-3-3-5-6-10-6z" ${ottone}/><path d="M5-78v4M9-78v4" stroke="var(--i-oro3)" stroke-width="1.8" stroke-linecap="round"/>${mano(4, -64, p)}${mano(11, -63, p)}`,
  bombardino: (p) => `${canna('M-1-71c-7 2-8 34 3 35 12 1 14-9 13-26', 5.4)}<path d="M9-60c1-12-3-20-8-26h23c-4 6-7 14-7 26z" ${ottone}/><ellipse cx="12.5" cy="-86" rx="11.6" ry="3.2" fill="var(--i-oro3)"/><path d="M-5-52h8M-5-46h8" stroke="var(--i-oro3)" stroke-width="2" stroke-linecap="round"/>${manica('M-12-61l-1 13 9 3')}${manica('M12-60l5 14-6 5')}${mano(-3, -46, p)}${mano(11, -42, p)}`,
};

function musicista(s: Strumento, i: number): string {
  const p = PELLE[i]!, k = STATURA[i]!;
  return `<g transform="translate(${centro(i)} ${PIEDI}) scale(${k})"><g class="mus" data-s="${s}">
<path d="M-7.6-30L-8.8-2M7-30L8.4-2" stroke="var(--i-segno)" stroke-width="8" stroke-linecap="butt"/><path d="M-13.4-.4q.4-4.4 5-4.4h3.6v4.4zM4.2-.4v-4.4h4q4.6 0 5 4.4z" fill="var(--i-buio)"/>
<path d="M-13.6-29L-12-60q1.6-6 7.4-6.4h9Q10.6-66 12.2-60L13.4-29q-13 3.4-27 0z" fill="var(--i-rosso)"/><path d="M-13.8-33.4q14 3.6 27.4 0" stroke="var(--i-buio)" stroke-width="3" fill="none"/>
<path d="M-.3-62v26" stroke="var(--i-rosso2)" stroke-width="1.4"/><path d="M2.8-58h0M2.9-51h0M2.8-44h0" stroke="var(--i-oro)" stroke-width="3" stroke-linecap="round"/>
<path d="M-15-60q4-5 8-4M15-60q-4-5-8-4" stroke="var(--i-oro)" stroke-width="3" stroke-linecap="round" fill="none"/>
<path d="M-3.4-70h7v6q-3.6 2.6-7 0z" fill="${p}"/><path d="M-9-79q-.8 11.6 9.2 12Q9.8-67.6 9-79q-9-7-18 0z" fill="${p}"/>
<path d="M-9.6-76q-.8-6 2-8h15.4q2.8 2 2 8l-2.2-5h-15z" fill="${CAPELLI[i]}"/>
<path d="M-4.2-76.4h0M4-76.4h0" stroke="var(--i-segno)" stroke-width="2.3" stroke-linecap="round"/>
<path d="M-10-82.6q-2.4-7.6 1-9.6 9-3.6 18 0 3.4 2.4 1 9.6-10-3-20 0z" fill="var(--i-latte)"/><path d="M-10.4-82.4q10.4-3.6 20.8 0l1.2 2.8q-11.6-4-23.2 0z" fill="var(--i-buio)"/><circle cx="0" cy="-88" r="2" fill="var(--i-oro)"/>
${ARNESI[s](p)}</g></g>`;
}
const leggio = (i: number) => `<g transform="translate(${centro(i)} ${PIEDI})" fill="none" stroke="var(--i-calce3)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M.4-33L-.4-9M-9-.6L-.4-9 8.6-.8M-.4-9l.6 8.6"/><path d="M-11.4-47.6l22-1.4 2.2 14.4-22.4 1.6z" fill="var(--i-cielo)"/><path d="M-6.6-43.4l13-.8M-6-39l12.6-.8" stroke-width="1.4" opacity=".7"/></g>`;

const COLORI = ['#FFCB4D', '#FF7A62', '#6FD0F2', '#B9DB5E'];
const luci = (p: Punto[], colore: string, on: boolean, w = 4.6) => on
  ? `<path d="${lampade(p)}" stroke="${colore}" stroke-opacity=".28" stroke-width="${w * 2.3}" stroke-linecap="round"/><path d="${lampade(p)}" stroke="${colore}" stroke-width="${w}" stroke-linecap="round"/>`
  : `<path d="${lampade(p)}" stroke="var(--i-calce3)" stroke-width="${w * 0.66}" stroke-linecap="round" opacity=".8"/>`;
const tra = (a: Punto, b: Punto, n: number): Punto[] => Array.from({ length: n }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / (n - 1), a[1] + ((b[1] - a[1]) * i) / (n - 1)]);

/** Con la banda al completo si accendono tutte le luci, anche sopra i leggii di chi manca */
export function cassarmonica(presenti: readonly Strumento[], posti = 6): string {
  const tutti = presenti.length >= posti, c = (s: Strumento) => tutti || presenti.includes(s);
  const su = 128, r = LATO / 2 - 3;
  let fondo = '', davanti = '', gente = '';
  PALCO.forEach((s, i) => {
    const x = centro(i), on = c(s), col = COLORI[i % 4]!;
    fondo += `<path d="M${x - r - 3} ${PIEDI}V${su}a${r + 3} ${r + 3} 0 0 1 ${2 * r + 6} 0V${PIEDI}z" fill="${on ? 'var(--i-cielo2)' : 'var(--i-buio)'}"/>`;
    if (on) fondo += `<path d="M${x - 20} ${PIEDI}L${x - 5} ${su - 20}h10l${15} ${PIEDI - su + 20}z" fill="var(--i-lume)" opacity=".13"/>`;
    gente += presenti.includes(s) ? musicista(s, i) : leggio(i);
    davanti += `<path d="M${x - r - 1} ${su + 1}a${r + 1} ${r + 1} 0 0 1 ${2 * r + 2} 0" fill="none" stroke="var(--i-calce)" stroke-width="5"/>${luci(suArco(x, su + 1, r + 1, 180, 360, 9), col, on, 4)}`;
  });
  let colonne = '';
  for (let i = 0; i <= 6; i++) {
    const x = SX + LATO * i, on = (i > 0 && c(PALCO[i - 1]!)) || (i < 6 && c(PALCO[i]!));
    colonne += `<path d="M${x - 3.4} ${su}h6.8l.7 ${PIEDI - su}h-8.2z" fill="var(--i-calce)"/><path d="M${x + 1} ${su}h2.4l.7 ${PIEDI - su}h-3z" fill="var(--i-calce2)"/><path d="M${x - 6} ${su - 3}h12v5h-12zM${x - 6.4} ${PIEDI - 6}h12.8v6h-12.8z" fill="var(--i-oro)"/>${luci(tra([x, su + 12], [x, PIEDI - 14], 8), COLORI[(i + 1) % 4]!, on, 3.2)}`;
  }
  // la cupola a spicchi, che si accende un poco alla volta
  const spicchi = [-1, -0.62, -0.22, 0.22, 0.62, 1], quante = tutti ? 6 : presenti.length;
  const cup = (k: number) => `M${195 + 118 * k} 90C${195 + 126 * k} 56 ${195 + 40 * k} 50 ${195 + 7 * k} 22`;
  const cupola = `<path d="M77 90C69 56 155 50 188 22h14C235 50 321 56 313 90z" fill="var(--i-mare)"/>`
    + [1, 3].map((i) => `<path d="${cup(spicchi[i]!)}L${195 + 7 * spicchi[i + 1]!} 22C${195 + 40 * spicchi[i + 1]!} 50 ${195 + 126 * spicchi[i + 1]!} 56 ${195 + 118 * spicchi[i + 1]!} 90z" fill="var(--i-mare2)"/>`).join('')
    + spicchi.map((k, i) => {
      const p: Punto[] = Array.from({ length: 9 }, (_, j) => { const t = 0.06 + j * 0.107, u = 1 - t; return [u ** 3 * (195 + 118 * k) + 3 * u * u * t * (195 + 126 * k) + 3 * u * t * t * (195 + 40 * k) + t ** 3 * (195 + 7 * k), u ** 3 * 90 + 3 * u * u * t * 56 + 3 * u * t * t * 50 + t ** 3 * 22]; });
      return `<path d="${cup(k)}" fill="none" stroke="var(--i-calce)" stroke-width="2"/>${luci(p, COLORI[i % 4]!, i < quante, 3.6)}`;
    }).join('');
  const cima = `<path d="M195 22V7" stroke="var(--i-calce)" stroke-width="2.6"/><path d="M195-6l3.4 7.4 8 .8-6 5.4 1.8 7.8-7.2-4-7 4 1.6-7.8-6-5.4 8-.8z" fill="${tutti ? 'var(--i-lume)' : 'var(--i-calce3)'}"/>`;
  return `<svg class="ill cassarmonica" viewBox="0 -14 390 316" aria-hidden="true" focusable="false">
<path d="M12 290q183 9 366 0l4 8q-186 9-374 0z" fill="var(--i-buio)" opacity=".28"/>
${fondo}${cupola}${cima}
<path d="M30 90h330l4 13H26z" fill="var(--i-rosso)"/><path d="M26 103h338v5H26z" fill="var(--i-rosso2)"/><path d="M30 86h330v5H30z" fill="var(--i-oro)"/>${luci(tra([38, 97], [352, 97], 25), '#FFCB4D', quante > 0, 3.6)}
${gente}${davanti}${colonne}
<path d="M22 250h346l3 17H19z" fill="var(--i-legno)"/><path d="M22 250h346v4H22z" fill="var(--i-oro2)"/><path d="M58 254l-2 13M103 254l-1 13M149 254v13M196 254v13M243 254l1 13M289 254l1 13M333 254l2 13" stroke="var(--i-legno2)" stroke-width="1.6"/>
<path d="M12 267h366l4 13H8z" fill="var(--i-calce2)"/><path d="M4 280h382l3 13H1z" fill="var(--i-calce)"/><path d="M12 267h366v3H12zM4 280h382v3H4z" fill="var(--i-calce3)" opacity=".5"/>
</svg>`;
}
