import type { IllustrazioneId } from '../tipi';
import { costa } from './scene-costa';
import { pietra } from './scene-pietra';
import { tavola } from './scene-tavola';
import { strizza } from './tratti';

const SCENE: Record<IllustrazioneId, () => string> = { ...costa, ...pietra, ...tavola };
export const ILLUSTRAZIONI = Object.keys(SCENE) as IllustrazioneId[];

const pronte = new Map<IllustrazioneId, string>();
let conta = 0;

/** Centro della finestra verticale, per le miniature ad arco */
const FUOCO: Partial<Record<IllustrazioneId, number>> = { strada: 252, trani: 168, bari: 146, casa: 160, polignano: 252, alberobello: 298, colazione: 118, panzerotto: 262, focaccia: 286, monopoli: 196, 'torre-a-mare': 124, tavola: 200 };

/** Ritaglio verticale (62x74) centrato sul soggetto: da usare dentro .tappa-porta */
export function miniatura(id: IllustrazioneId): string {
  const x = Math.max(0, Math.min(206, (FUOCO[id] ?? 195) - 92));
  return illustrazione(id).replace('viewBox="0 0 390 220"', `viewBox="${x} 0 184 220"`);
}

/** SVG in linea, 390x220, colori dal tema. Gli eventuali id interni (ID_) diventano unici a ogni chiamata. */
export function illustrazione(id: IllustrazioneId): string {
  let s = pronte.get(id);
  if (!s) pronte.set(id, (s = strizza((SCENE[id] ?? SCENE.strada)())));
  const n = `i${++conta}_`;
  return `<svg class="ill" viewBox="0 0 390 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${s.replaceAll('ID_', n)}</svg>`;
}
