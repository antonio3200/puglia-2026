// La banda: sei suoni raccolti per strada diventano strumenti e suonano il galoppo del Guglielmo Tell (Rossini, 1829).
// Ogni suono è PCM a 16 bit, mono, 16 kHz: si ascolta uguale su qualunque telefono, senza formati da convertire.

export const STRUMENTI = ['grancassa', 'rullante', 'piatti', 'clarinetto', 'flicorno', 'bombardino'] as const;
export type Strumento = (typeof STRUMENTI)[number];
export const INTONATI: Strumento[] = ['clarinetto', 'flicorno', 'bombardino'];

const CAMPIONI = 16_000;
export const MASSIMO_SECONDI = 2.5;

let ctx: AudioContext | undefined;
/** Da chiamare dentro un tocco: iPhone fa partire l'audio solo così */
export function accendiAudio(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') void ctx.resume();
  return ctx;
}

// ------------------------------------------------------------ registrare

/** Taglia il silenzio, tiene al massimo due secondi e mezzo, alza il volume, toglie il "clic" in coda */
export function ripulisci(x: Float32Array, sr: number): Float32Array {
  let picco = 0;
  for (const v of x) picco = Math.max(picco, Math.abs(v));
  if (picco < 0.004) throw new Error('Non si sente niente: riprova più vicino');
  let da = x.findIndex((v) => Math.abs(v) > picco * 0.12);
  da = Math.max(0, da - Math.round(sr * 0.012));
  let a = x.length;
  while (a > da && Math.abs(x[a - 1]!) < picco * 0.03) a--;
  a = Math.min(a, da + Math.round(sr * MASSIMO_SECONDI));
  if (a - da < sr * 0.08) a = Math.min(x.length, da + Math.round(sr * 0.3));
  const r = x.slice(da, a), coda = Math.min(r.length, Math.round(sr * 0.03));
  for (let i = 0; i < r.length; i++) r[i] = (r[i]! / picco) * 0.92 * Math.min(1, (r.length - i) / coda);
  return r;
}

/** Da una registrazione, o da un file audio o video, al suono pronto da consegnare */
export async function preparaSuono(b: Blob): Promise<string> {
  const audio = await accendiAudio().decodeAudioData(await b.arrayBuffer());
  const off = new OfflineAudioContext(1, Math.ceil(Math.min(audio.duration, 20) * CAMPIONI), CAMPIONI);
  const s = off.createBufferSource(); s.buffer = audio; s.connect(off.destination); s.start();
  return codifica(ripulisci((await off.startRendering()).getChannelData(0), CAMPIONI));
}

export function codifica(x: Float32Array): string {
  const p = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) p[i] = Math.round(Math.max(-1, Math.min(1, x[i]!)) * 32767);
  const b = new Uint8Array(p.buffer);
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}
export function decodifica(t: string): Float32Array {
  const s = atob(t), n = s.length >> 1, x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = (((s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8)) << 16) >> 16) / 32768;
  return x;
}

/** Registra finché non si ferma, al massimo cinque secondi */
export async function registra(suLivello: (v: number) => void): Promise<{ ferma: () => void; fatto: Promise<Blob> }> {
  const c = accendiAudio();
  const flusso = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  const m = new MediaRecorder(flusso), pezzi: Blob[] = [];
  const an = c.createAnalyser(), dati = new Uint8Array(an.fftSize = 512), da = c.createMediaStreamSource(flusso);
  da.connect(an);
  let attivo = true;
  const passo = () => {
    if (!attivo) return;
    an.getByteTimeDomainData(dati);
    suLivello(dati.reduce((t, v) => Math.max(t, Math.abs(v - 128)), 0) / 128);
    requestAnimationFrame(passo);
  };
  const fatto = new Promise<Blob>((ok) => {
    m.ondataavailable = (e) => { if (e.data.size) pezzi.push(e.data); };
    m.onstop = () => { attivo = false; clearTimeout(t); da.disconnect(); flusso.getTracks().forEach((x) => x.stop()); ok(new Blob(pezzi, { type: m.mimeType })); };
  });
  const ferma = () => { if (m.state !== 'inactive') m.stop(); };
  const t = setTimeout(ferma, 5000);
  m.start(); passo();
  return { ferma, fatto };
}

// ------------------------------------------------------------ partitura

const SEDICESIMO = 60 / 138 / 4;
export interface Nota { chi: Strumento; quando: number; durata: number; altezza?: number; forza?: number }

/** Sedicesimi: [nota MIDI, durata]. Due battute per riga, in do maggiore. */
const G = 67, C = 72, D = 74, E = 76, F = 77, B = 71, G5 = 79;
const CORSA: [number, number][] = [[G, 2], [G, 1], [G, 1], [G, 2], [G, 1], [G, 1]];
const MELODIA: [number, number][] = [
  ...CORSA, [C, 2], [D, 2], [E, 2], [G, 1], [G, 1],
  [G, 2], [G, 1], [G, 1], [G, 2], [C, 1], [E, 1], [D, 2], [B, 2], [G, 2], [G, 1], [G, 1],
  ...CORSA, [C, 2], [D, 2], [E, 2], [C, 1], [E, 1],
  [G5, 5], [F, 1], [E, 1], [D, 1], [C, 2], [E, 2], [C, 2],
];
/** Fondamentale di ogni quarto, per il bombardino */
const BASSI = [48, 43, 48, 43, 48, 48, 43, 43, 48, 43, 48, 48, 52, 43, 48, 48];
/** Seconda voce del clarinetto al primo giro */
const TERZE: Record<number, number> = { [G]: C, [C]: E, [D]: F, [E]: G5, [B]: D };

export const DURATA_BATTUTA = 8 * SEDICESIMO;
/** Tutto il pezzo: quattro colpi di bacchetta, il galoppo due volte, l'accordo finale */
export function partitura(): { note: Nota[]; bacchetta: number[]; durata: number } {
  const note: Nota[] = [], inizio = 16 * SEDICESIMO, giro = 64 * SEDICESIMO;
  for (const g of [0, 1]) {
    const da = inizio + g * giro;
    // la melodia parte in levare
    const m = (chi: Strumento, sposta: number, forza: number) => {
      let t = da - 2 * SEDICESIMO;
      for (const [a, d] of [[G, 1], [G, 1], ...MELODIA] as [number, number][]) { note.push({ chi, quando: t, durata: d * SEDICESIMO * (d > 1 ? 0.8 : 0.95), altezza: a + sposta, forza }); t += d * SEDICESIMO; }
    };
    m('flicorno', -12, 0.62);
    if (g === 1) m('clarinetto', 0, 0.6);
    else MELODIA.reduce((t, [a, d]) => { if (d === 2) note.push({ chi: 'clarinetto', quando: da + t * SEDICESIMO, durata: d * SEDICESIMO * 0.8, altezza: TERZE[a] ?? a, forza: 0.45 }); return t + d; }, 0);
    BASSI.forEach((a, i) => note.push({ chi: 'bombardino', quando: da + i * 4 * SEDICESIMO, durata: SEDICESIMO * 2, altezza: a, forza: 0.7 }));
    for (let q = 0; q < 16; q++) {
      const t = da + q * 4 * SEDICESIMO;
      note.push({ chi: 'grancassa', quando: t, durata: 0.5, forza: q % 2 ? 0.7 : 1 });
      for (const [s, f] of [[0, 0.5], [2, 0.32], [3, 0.36]] as const) note.push({ chi: 'rullante', quando: t + s * SEDICESIMO, durata: 0.12, forza: f });
      if (q % 4 === 3 || (g === 1 && q % 2)) note.push({ chi: 'piatti', quando: t + 2 * SEDICESIMO, durata: 0.5, forza: 0.4 });
    }
  }
  // "tan, ta-ta-tan": finale con tutti
  let t = inizio + 2 * giro;
  for (const [d, lunga] of [[4, 0.3], [2, 0.16], [2, 0.16], [4, 1.8]] as const) {
    note.push({ chi: 'grancassa', quando: t, durata: 1, forza: 1 }, { chi: 'piatti', quando: t, durata: lunga > 1 ? 2.4 : 0.3, forza: 0.6 }, { chi: 'rullante', quando: t, durata: 0.3, forza: 0.6 },
      { chi: 'clarinetto', quando: t, durata: lunga, altezza: E, forza: 0.6 }, { chi: 'flicorno', quando: t, durata: lunga, altezza: 60, forza: 0.65 }, { chi: 'bombardino', quando: t, durata: lunga, altezza: 48, forza: 0.8 });
    t += d * SEDICESIMO;
  }
  return { note, bacchetta: [0, 4, 8, 12].map((s) => s * SEDICESIMO), durata: t + 2 };
}

// ------------------------------------------------------------ suonare

/** Altezza del suono in hertz (autocorrelazione sul punto più forte), o undefined se è un rumore */
export function altezzaDi(x: Float32Array, sr = CAMPIONI): { hz?: number; da: number } {
  const n = Math.min(x.length, Math.round(sr * 0.1));
  let da = 0, max = 0;
  for (let i = 0; i + n <= x.length; i += Math.max(1, n >> 1)) { let e = 0; for (let k = i; k < i + n; k += 4) e += x[k]! ** 2; if (e > max) { max = e; da = i; } }
  const f = x.subarray(da, da + n);
  const corr = (l: number) => { let s = 0, a = 0, b = 0; for (let i = 0; i + l < f.length; i++) { s += f[i]! * f[i + l]!; a += f[i]! ** 2; b += f[i + l]! ** 2; } return s / (Math.sqrt(a * b) || 1); };
  const minimo = Math.floor(sr / 1000), massimo = Math.min(n - 32, Math.ceil(sr / 70));
  const c: number[] = [];
  for (let l = minimo; l <= massimo; l++) c.push(corr(l));
  const alto = Math.max(...c);
  if (!(alto > 0.6)) return { da };
  // il primo picco quasi alto quanto il massimo: evita di scambiare la nota per la sua ottava sotto
  const i = c.findIndex((v, k) => v > alto * 0.92 && v >= (c[k - 1] ?? -1) && v >= (c[k + 1] ?? -1));
  return { hz: sr / (i + minimo), da };
}

/** Quando manca qualcuno suona il supplente: un kazoo di plastica o un colpo su una scatola */
function supplente(chi: Strumento): Float32Array {
  const n = Math.round(CAMPIONI * (chi === 'piatti' ? 0.5 : 0.9)), x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / CAMPIONI;
    x[i] = chi === 'grancassa' ? Math.sin(2 * Math.PI * (52 * t + 9 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 9)
      : chi === 'rullante' ? (Math.random() * 2 - 1) * Math.exp(-t * 34)
      : chi === 'piatti' ? (Math.random() * 2 - 1) * Math.exp(-t * 7) * 0.6
      : (((220 * t) % 1) * 2 - 1 + 0.5 * (((221.7 * t) % 1) * 2 - 1)) * 0.5 * Math.min(1, t * 40);
  }
  return x;
}

interface Voce { buffer: AudioBuffer; hz?: number; da: number }
export type Suoni = Partial<Record<Strumento, Float32Array>>;
const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function voce(c: BaseAudioContext, x: Float32Array, intonata: boolean): Voce {
  const buffer = c.createBuffer(1, x.length, CAMPIONI);
  buffer.getChannelData(0).set(x);
  if (!intonata) return { buffer, da: 0 };
  const { hz, da } = altezzaDi(x);
  return { buffer, hz, da: da / CAMPIONI };
}

/** Prepara tutte le note nel contesto dato. Restituisce come fermarle e quanto dura. */
function programma(c: BaseAudioContext, suoni: Suoni, inizio: number, opz: { solo?: readonly Strumento[]; supplenti?: boolean }): { ferma: () => void; durata: number } {
  const p = partitura(), uscita = c.createGain(), limite = c.createDynamicsCompressor();
  uscita.gain.value = opz.solo ? 1.1 : 0.8;
  uscita.connect(limite).connect(c.destination);
  const voci: Partial<Record<Strumento, Voce>> = {};
  for (const s of STRUMENTI) {
    if (opz.solo && !opz.solo.includes(s)) continue;
    const x = suoni[s] ?? (opz.supplenti ? supplente(s) : undefined);
    if (x) voci[s] = voce(c, x, INTONATI.includes(s));
  }
  for (const q of p.bacchetta) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = 1900;
    g.gain.setValueAtTime(0.22, inizio + q); g.gain.exponentialRampToValueAtTime(0.001, inizio + q + 0.05);
    o.connect(g).connect(uscita); o.start(inizio + q); o.stop(inizio + q + 0.06);
  }
  for (const n of p.note) {
    const v = voci[n.chi];
    if (!v) continue;
    const s = c.createBufferSource(), g = c.createGain(), t = inizio + n.quando;
    s.buffer = v.buffer;
    if (n.altezza !== undefined) {
      // si accorda all'ottava più vicina alla voce vera: un muggito resta un muggito
      let r = v.hz ? hertz(n.altezza) / v.hz : 2 ** ((n.altezza - (n.chi === 'bombardino' ? 46 : n.chi === 'flicorno' ? 60 : 72)) / 12);
      while (r > 2.4) r /= 2;
      while (r < 0.42) r *= 2;
      s.playbackRate.value = r;
      const resta = v.buffer.duration - v.da;
      if (n.durata * r > resta) { s.loop = true; s.loopStart = v.da; s.loopEnd = Math.max(v.da + 0.05, v.da + Math.min(resta, 0.1)); }
    } else if (n.chi === 'grancassa') s.playbackRate.value = 0.7;
    const f = n.forza ?? 0.6;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(f, t + 0.006);
    g.gain.setValueAtTime(f, t + Math.max(0.01, n.durata - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + n.durata + 0.02);
    s.connect(g).connect(uscita);
    s.start(t, v.da); s.stop(t + n.durata + 0.04);
  }
  return { ferma: () => { uscita.gain.value = 0; uscita.disconnect(); }, durata: p.durata };
}

/** Suona tra "tra" secondi. "suNota" serve a far saltare i musicisti a tempo. */
export function suona(suoni: Suoni, opz: { tra?: number; solo?: readonly Strumento[]; supplenti?: boolean; suNota?: (s: Strumento) => void; fine?: () => void } = {}): () => void {
  const c = accendiAudio(), tra = opz.tra ?? 0.15;
  const { ferma, durata } = programma(c, suoni, c.currentTime + tra, opz);
  const timer: number[] = [];
  if (opz.suNota) {
    const visti = new Set<string>();
    for (const n of partitura().note) {
      const k = `${n.chi}${Math.round(n.quando / (4 * SEDICESIMO))}`; // un salto per quarto: di più diventa un tremolio
      if (visti.has(k) || (opz.solo && !opz.solo.includes(n.chi)) || (!suoni[n.chi] && !opz.supplenti)) continue;
      visti.add(k);
      timer.push(window.setTimeout(() => opz.suNota!(n.chi), (tra + n.quando) * 1000));
    }
  }
  timer.push(window.setTimeout(() => opz.fine?.(), (tra + durata) * 1000));
  return () => { timer.forEach(clearTimeout); ferma(); opz.fine?.(); };
}

/** Il suono da solo, com'è */
export function ascolta(x: Float32Array): void {
  const c = accendiAudio(), s = c.createBufferSource();
  s.buffer = voce(c, x, false).buffer; s.connect(c.destination); s.start();
}

/** Il ricordo: la marcia intera in un file WAV */
export async function marciaWav(suoni: Suoni): Promise<Blob> {
  const sr = 32_000, off = new OfflineAudioContext(1, Math.ceil(partitura().durata * sr), sr);
  programma(off, suoni, 0, { supplenti: true });
  const x = (await off.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + x.length * 2));
  const scrivi = (p: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  scrivi(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); scrivi(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  scrivi(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i]!)) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
