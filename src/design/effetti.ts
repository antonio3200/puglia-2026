// Movimento e scherzi. Nessuno blocca mai l'interfaccia.
const fermo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function vibra(ms: number | number[] = 12): void {
  try { navigator.vibrate?.(ms); } catch { /* non disponibile */ }
}

const inCorso = new WeakMap<Element, number>();
/** Porta il numero da "da" ad "a" in 0,6 s; un nuovo conteggio sullo stesso elemento sostituisce il precedente. */
export function contaFino(el: HTMLElement, da: number, a: number, formato: (n: number) => string = (n) => String(Math.round(n))): void {
  cancelAnimationFrame(inCorso.get(el) ?? 0);
  if (fermo() || da === a || document.hidden) { el.textContent = formato(a); return; }
  const inizio = performance.now(), durata = 620;
  const passo = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - inizio) / durata)), e = 1 - (1 - k) ** 4;
    el.textContent = formato(k === 1 ? a : da + (a - da) * e);
    if (k < 1) inCorso.set(el, requestAnimationFrame(passo));
  };
  inCorso.set(el, requestAnimationFrame(passo));
}

/** Coriandoli biancazzurri. Senza origine partono dal centro in basso. */
export function coriandoli(origine?: { x: number; y: number } | Element | null): void {
  if (fermo()) return;
  let x = innerWidth / 2, y = innerHeight * 0.72;
  if (origine instanceof Element) { const r = origine.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
  else if (origine) ({ x, y } = origine);
  const strato = document.createElement('div');
  strato.className = 'coriandoli';
  strato.setAttribute('aria-hidden', 'true');
  const colori = ['#FFFFFF', '#4FB4E6', '#8FD3F2', '#1F86C2'];
  for (let i = 0; i < 44; i++) {
    const c = document.createElement('i');
    const tondo = i % 5 === 0, l = 6 + Math.random() * 6;
    c.style.cssText = `left:${x}px;top:${y}px;width:${l}px;height:${tondo ? l : l * 1.7}px;background:${colori[i % 4]};border-radius:${tondo ? '50%' : '1px'}`;
    strato.append(c);
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.1, v = 150 + Math.random() * 300;
    const dx = Math.cos(ang) * v, dy = Math.sin(ang) * v, giro = (Math.random() - 0.5) * 1100;
    c.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1, easing: 'cubic-bezier(.1,.7,.4,1)' },
      { transform: `translate(${dx}px,${dy}px) rotate(${giro * 0.5}deg) rotateX(${giro}deg)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(.4,0,.8,.6)' },
      { transform: `translate(${dx * 1.35}px,${dy + 520}px) rotate(${giro}deg) rotateX(${giro * 2.4}deg)`, opacity: 0 },
    ], { duration: 1700 + Math.random() * 900, fill: 'forwards' });
  }
  document.body.append(strato);
  setTimeout(() => strato.remove(), 2700);
}

const GALLO = `<svg viewBox="0 0 96 104" width="76" height="82" aria-hidden="true">
<path d="M20 70C4 66 2 44 12 32c2 8 6 10 9 10-3-8 0-16 6-20 0 9 4 14 9 16l6 24z" fill="#C9252B"/><path d="M14 38c-2 12 2 22 12 28M27 28c0 12 4 20 10 26" fill="none" stroke="#7E1219" stroke-width="2" stroke-linecap="round"/>
<path d="M24 62c0-10 14-10 20-20 5-9 6-24 20-24 12 0 16 9 15 20-1 9 2 14 1 24-1 16-14 25-28 25S24 78 24 62z" fill="#FFF9EF"/>
<path d="M31 50c12 9 32 12 48 4l1 8c-16 9-38 6-54-3zM26 68c14 9 36 12 52 4-2 4-4 7-7 9-14 4-30 2-42-5z" fill="#C9252B"/>
<path d="M33 60c4 12 18 15 27 7-5 1-7-1-8-4-6 2-13 1-19-3z" fill="#EFE3D0" stroke="#7E1219" stroke-width="1.6"/>
<path d="M56 20c-4-7 1-12 5-9 0-7 8-8 9-2 5-3 9 3 5 10-5-3-13-3-19 1z" fill="#D9322F"/>
<path d="M78 31l13 4-13 6z" fill="#F0A92E"/><path d="M78 42c5 1 6 8 2 11-4-1-5-7-2-11z" fill="#D9322F"/>
<circle cx="70" cy="30" r="6" fill="#fff" stroke="#17223F" stroke-width="1.6"/><circle class="gallo-occhio" cx="71.5" cy="31" r="2.6" fill="#17223F"/><path d="M62 22l8-2" stroke="#17223F" stroke-width="2.2" stroke-linecap="round"/>
<path d="M46 86v13m-7 2 7-3 7 3M60 86v13m-7 2 7-3 7 3" fill="none" stroke="#F0A92E" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const DELFINO = `<svg viewBox="0 0 170 110" width="170" height="110" aria-hidden="true">
<path d="M8 84C14 44 48 14 92 16c22 1 38 12 46 26 10 1 20 5 25 10-6 5-17 6-28 4-14 8-34 7-50 9C60 68 42 74 32 90c4 5 6 11 5 17-8-1-14-5-18-10-7 2-14 1-19-3 2-5 5-8 8-10z" fill="#2B97D3"/>
<path d="M135 56c-14 8-34 7-50 9-22 3-38 8-49 20 6-22 22-34 44-37 20-3 40 4 55 8z" fill="#fff"/>
<path d="M78 18C80 6 88 0 100 0c-2 7-1 13 4 19z" fill="#1B78B4"/><path d="M92 56c0 14-8 24-22 29-1-11 3-22 9-29z" fill="#1B78B4"/>
<path d="M14 80C24 48 52 26 88 25" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
<circle cx="128" cy="39" r="3.2" fill="#17223F"/><path d="M136 53c8 1 16 1 23-1" fill="none" stroke="#17223F" stroke-width="1.8" stroke-linecap="round"/></svg>`;

const BATTUTE = [
  'Scusate, per lo stadio San Nicola?',
  'Sono di qui. Però mi sono perso.',
  'Avete visto la mia zona alta di classifica?',
  'Quello laggiù nel mare... è un delfino?',
];

/**
 * Galletto biancorosso spaesato: spunta dal bordo del contenitore. Al quinto tocco un delfino biancazzurro lo caccia.
 * Restituisce la funzione per toglierlo.
 */
export function galletto(contenitore: HTMLElement): () => void {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'galletto';
  b.setAttribute('aria-label', 'Galletto spaesato');
  b.innerHTML = `<span class="galletto-corpo">${GALLO}</span>`;
  const dice = document.createElement('span');
  dice.className = 'galletto-dice';
  dice.setAttribute('role', 'status');
  dice.hidden = true;
  contenitore.classList.add('ha-galletto');
  contenitore.append(b, dice);
  const corpo = b.firstElementChild as HTMLElement;
  let tocchi = 0, zitto = 0;
  const togli = () => { clearTimeout(zitto); b.remove(); dice.remove(); contenitore.classList.remove('ha-galletto'); };
  if (!fermo()) corpo.animate({ transform: ['translateY(100%)', 'translateY(100%)', 'translateY(38%)', 'translateY(44%)', 'translateY(0)'] }, { duration: 1500, easing: 'cubic-bezier(.2,.8,.2,1)' });

  b.addEventListener('click', () => {
    if (tocchi >= 5) return;
    tocchi++;
    vibra();
    clearTimeout(zitto);
    if (tocchi < 5) {
      dice.textContent = BATTUTE[tocchi - 1]!;
      dice.hidden = false;
      zitto = window.setTimeout(() => { dice.hidden = true; }, 2600);
      if (!fermo()) corpo.animate({ transform: ['none', `translateY(-16px) rotate(${tocchi % 2 ? -9 : 9}deg)`, 'none'] }, { duration: 340, easing: 'cubic-bezier(.3,.7,.3,1)' });
      return;
    }
    dice.hidden = true;
    const r = b.getBoundingClientRect();
    vibra([20, 40, 60]);
    if (fermo()) { togli(); return; }
    const d = document.createElement('div');
    d.className = 'delfino';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = DELFINO;
    document.body.append(d);
    const y = Math.min(innerHeight - 120, Math.max(90, r.top - 30)), meta = r.left - 110;
    d.animate([
      { transform: `translate(-190px,${y + 90}px) rotate(-34deg)`, easing: 'cubic-bezier(.3,.6,.6,1)' },
      { transform: `translate(${meta}px,${y - 40}px) rotate(4deg)`, offset: 0.46, easing: 'cubic-bezier(.4,0,.7,.4)' },
      { transform: `translate(${innerWidth + 60}px,${y + 170}px) rotate(48deg)` },
    ], { duration: 1500, fill: 'forwards' });
    corpo.animate([
      { transform: 'none', offset: 0 }, { transform: 'none', offset: 0.38 },
      { transform: 'translate(20px,-34px) rotate(24deg)', offset: 0.55 },
      { transform: `translate(${innerWidth - r.left + 80}px,-150px) rotate(560deg)` },
    ], { duration: 1500, fill: 'forwards' });
    setTimeout(() => coriandoli({ x: r.left + r.width / 2, y: r.top + 20 }), 620);
    setTimeout(() => { d.remove(); togli(); }, 1520);
  });
  return togli;
}

/** Fa uscire il foglio verso il basso; dopo la promessa si può smontare il velo. */
export function chiudiFoglio(velo: HTMLElement): Promise<void> {
  if (fermo()) return Promise.resolve();
  velo.dataset.chiude = '';
  return new Promise((fatto) => setTimeout(fatto, 210));
}

/** Trascinamento del foglio dalla maniglia. Restituisce la funzione per scollegarlo. */
export function trascinaFoglio(foglio: HTMLElement, suChiudi: () => void): () => void {
  const presa = foglio.querySelector<HTMLElement>('.foglio-testa,.foglio-maniglia');
  if (!presa) return () => {};
  let y0 = 0, t0 = 0, attivo = false, dy = 0;
  const giu = (e: PointerEvent) => {
    if ((e.target as Element).closest('.btn-icona')) return;
    attivo = true; y0 = e.clientY; t0 = e.timeStamp; dy = 0;
    presa.setPointerCapture(e.pointerId);
  };
  const muovi = (e: PointerEvent) => {
    if (!attivo) return;
    dy = e.clientY - y0;
    foglio.style.translate = `0 ${dy > 0 ? dy : dy / 6}px`;
  };
  const su = (e: PointerEvent) => {
    if (!attivo) return;
    attivo = false;
    const veloce = dy / Math.max(1, e.timeStamp - t0) > 0.55;
    if (e.type === 'pointerup' && (dy > 110 || (veloce && dy > 24))) { suChiudi(); return; }
    foglio.style.translate = '';
    if (!fermo() && dy) foglio.animate({ translate: [`0 ${dy}px`, '0 0'] }, { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  presa.addEventListener('pointerdown', giu);
  presa.addEventListener('pointermove', muovi);
  presa.addEventListener('pointerup', su);
  presa.addEventListener('pointercancel', su);
  return () => {
    presa.removeEventListener('pointerdown', giu); presa.removeEventListener('pointermove', muovi);
    presa.removeEventListener('pointerup', su); presa.removeEventListener('pointercancel', su);
  };
}
