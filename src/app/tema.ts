import { effect, signal } from '@preact/signals';
export type Tema = 'auto' | 'giorno' | 'notte';
export const tema = signal<Tema>((localStorage.getItem('puglia-tema') as Tema) ?? 'auto');
const scuro = matchMedia('(prefers-color-scheme: dark)');
const applica = () => {
  const t = tema.value === 'auto' ? (scuro.matches ? 'notte' : 'giorno') : tema.value;
  document.documentElement.dataset.tema = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--sfondo').trim() || '#0b1a33');
};
scuro.addEventListener('change', applica);
effect(applica);
export const cambiaTema = (t: Tema) => { tema.value = t; localStorage.setItem('puglia-tema', t); };
