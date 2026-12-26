import { cerchio, lampade, linea, petalo, polare, suArco, volta, type Punto } from './luminaria';

// Galleria di luminarie in prospettiva: si accende dal fondo verso chi guarda, poi ci si passa sotto.
const FUGA: Punto = [195, 372];
const SCALE = [1, 0.7, 0.49, 0.343, 0.24];
const TINTE = ['#FF7A63', '#8FE0F5', '#C5E06A', '#FF7A63', '#8FE0F5'];

function campata(tinta: string): { telaio: string; luci: string } {
  const R = 172, r = 146, cy = -118, base = 330;
  let t = volta(0, cy, R) + volta(0, cy, r) + `M${-R} ${cy}h${R - r}M${r} ${cy}h${R - r}`;
  const gialle: Punto[] = [], tinte: Punto[] = [], bianche: Punto[] = [];
  for (const s of [-1, 1]) {
    t += `M${s * R} ${base}V${cy}M${s * r} ${base}V${cy}`;
    for (let y = base; y > cy + 20; y -= 64) {
      t += `M${s * R} ${y}L${s * r} ${y - 32}L${s * R} ${y - 64}M${s * r} ${y}L${s * R} ${y - 32}L${s * r} ${y - 64}`;
      tinte.push([s * (R + r) / 2, y - 16], [s * (R + r) / 2, y - 48]);
    }
    for (let k = 0; k < 14; k++) gialle.push([s * R, base - 8 - k * 32], [s * r, base - 8 - k * 32]);
    t += `M${s * R} ${cy}l${s * 40} -70`; // tirante
  }
  gialle.push(...suArco(0, cy, R, 180, 360, 25), ...suArco(0, cy, r, 180, 360, 21));
  for (let g = 187.5; g < 360; g += 15) {
    const a = polare(0, cy, r, g - 7.5), b = polare(0, cy, R, g), c = polare(0, cy, r, g + 7.5);
    t += linea(a, b) + linea(b, c);
    tinte.push(polare(0, cy, (R + r) / 2 - 3, g));
  }
  // smerlo interno: sette archetti pendenti con goccia
  for (let k = 0; k < 9; k++) {
    const g = 190 + k * 20, p = polare(0, cy, r - 15, g), a = polare(0, cy, r, g - 10), b = polare(0, cy, r, g + 10);
    t += `M${a.map(Math.round).join(' ')}Q${p.map(Math.round).join(' ')} ${b.map(Math.round).join(' ')}`;
    bianche.push(polare(0, cy, r - 13, g));
  }
  // frontone: rosone in chiave con due volute
  const y0 = cy - R - 21;
  t += cerchio(0, y0, 21) + cerchio(0, y0, 7);
  for (let g = 0; g < 360; g += 45) { t += petalo(0, y0, 7, 21, g); tinte.push(polare(0, y0, 21, g + 22.5)); }
  bianche.push([0, y0]);
  for (const s of [-1, 1]) {
    t += `M${s * 21} ${y0 + 8}c${s * 34} -10 ${s * 58} 12 ${s * 86} 44M${s * 60} ${y0 + 19}a9 9 0 1 ${s > 0 ? 1 : 0} ${s * 14} 9`;
    for (let k = 1; k < 6; k++) gialle.push([s * (21 + k * 16), y0 + 4 + k * k * 1.55]);
  }
  const strato = (p: Punto[], colore: string, w: number) => `<path d="${lampade(p)}" stroke="${colore}" stroke-width="${w}"/>`;
  return {
    telaio: `<path d="${t}" stroke-width="1.8"/>`,
    luci: `<path d="${t}" stroke="#FFE9B0" stroke-opacity=".5" stroke-width="1.6"/>` +
      `<g opacity=".2">${strato(gialle, '#FFD261', 17)}${strato(tinte, tinta, 17)}</g>` +
      strato(gialle, '#FFDC82', 6.4) + strato(tinte, tinta, 6.4) + strato(bianche, '#FFF8E4', 6),
  };
}

const svg = (dentro: string, classe: string) =>
  `<svg class="${classe}" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dentro}</svg>`;

function strada(): string {
  const [x, y] = FUGA;
  let chianche = '';
  for (const q of [-330, -190, -95, -32, 32, 95, 190, 330]) chianche += linea([x + q * 0.1, y + 40], [x + q * 1.7, 844]);
  for (let k = 0, yy = y + 52; yy < 844; k++, yy += 9 + k * 7) chianche += `M${x - (yy - y) * 1.1} ${Math.round(yy)}h${Math.round((yy - y) * 2.2)}`;
  // case di calce ai lati, tetti piatti, finestre chiuse
  return `<path d="M-300 844V150h96V96h110v60h54v70l78 62v60h22v44l-60 88zM690 844V120h-90V70H490v96h-62v64l-68 58v62h-20v42l60 88z" fill="#12295A"/>` +
    `<path d="M-40 156v400M38 226v300M428 166v400M362 288v220" stroke="#1D3B78" stroke-width="2"/>` +
    `<path d="M4 262h16v34H4zM8 330h14v44H8zM404 250h16v36h-16zM372 330h12v32h-12z" fill="#0A1A3E"/>` +
    `<path d="M${x - 40} ${y + 36}h80L700 844H-310z" fill="#0E2350"/><path d="${chianche}" stroke="#1D3B78" stroke-width="1.6"/>`;
}

export function apertura(contenitore: HTMLElement, opz: { titolo: string; sottotitolo: string }): Promise<void> {
  const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const radice = document.createElement('div');
  radice.className = 'apertura';
  radice.setAttribute('data-tema', 'notte');
  const pezzi = SCALE.map((s, i) => ({ ...campata(TINTE[i]!), trasforma: `translate(${FUGA[0]} ${FUGA[1]}) scale(${s})` }));
  let fondo = '';
  for (let g = 0; g < 360; g += 30) fondo += petalo(FUGA[0], FUGA[1] - 24, 4, 17, g);
  radice.innerHTML =
    `<div class="apertura-galleria">` +
    svg(strada() + `<g stroke="#4D6DA8">${[...pezzi].reverse().map((p) => `<g transform="${p.trasforma}">${p.telaio}</g>`).join('')}</g>`, 'apertura-telaio') +
    svg(`<path d="${fondo}" stroke="#FFE9B0" stroke-width="1"/><path d="${lampade(suArco(FUGA[0], FUGA[1] - 24, 17, 0, 330, 12))}" stroke="#FFDC82" stroke-width="3"/>`, 'apertura-luce') +
    [...pezzi].reverse().map((p) => svg(`<g transform="${p.trasforma}">${p.luci}</g>`, 'apertura-luce')).join('') +
    `</div><div class="apertura-testo"><h1></h1><p></p></div><button class="apertura-salta">Entra</button>`;
  const titolo = radice.querySelector('h1')!, sotto = radice.querySelector('p')!;
  // una parola per volta, come le lettere di un'insegna
  opz.titolo.split(/\s+/).forEach((parola, i) => {
    if (i) titolo.append(' ');
    const s = document.createElement('span');
    s.textContent = parola;
    titolo.append(s);
  });
  sotto.textContent = opz.sottotitolo;
  contenitore.append(radice);

  return new Promise<void>((fatto) => {
    const animazioni: Animation[] = [];
    let chiuso = false, uscita = 0;
    const chiudi = () => {
      if (chiuso) return;
      chiuso = true;
      clearTimeout(uscita);
      removeEventListener('keydown', tasto);
      const fine = () => { radice.remove(); fatto(); };
      if (fermo) return fine();
      const galleria = radice.querySelector<HTMLElement>('.apertura-galleria')!;
      galleria.animate({ transform: ['none', 'scale(2.5)'] }, { duration: 460, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' });
      radice.animate({ opacity: [1, 1, 0] }, { duration: 460, easing: 'ease-in', fill: 'forwards' });
      setTimeout(fine, 460);
    };
    const tasto = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); chiudi(); } };
    addEventListener('keydown', tasto);
    radice.addEventListener('pointerup', chiudi);
    radice.addEventListener('click', chiudi);
    if (fermo) { uscita = window.setTimeout(chiudi, 1800); return; }

    radice.querySelectorAll('svg.apertura-luce').forEach((l, i) => {
      animazioni.push(l.animate(
        [{ opacity: 0 }, { opacity: 0.85, offset: 0.12 }, { opacity: 0.15, offset: 0.26 }, { opacity: 1, offset: 0.42 }, { opacity: 0.6, offset: 0.56 }, { opacity: 1 }],
        { duration: 420, delay: 180 + i * 275, fill: 'both' }));
    });
    titolo.querySelectorAll('span').forEach((s, i) => {
      animazioni.push(s.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.2 }, { opacity: 0.2, offset: 0.35 }, { opacity: 1 }], { duration: 360, delay: 1560 + i * 170, fill: 'both' }));
    });
    animazioni.push(sotto.animate({ opacity: [0, 1] }, { duration: 300, delay: 2150, fill: 'both' }));
    uscita = window.setTimeout(chiudi, 2980);
  });
}
