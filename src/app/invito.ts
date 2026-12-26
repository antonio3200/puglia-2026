/** L'invito sta nel link mandato al gruppo (?i=...) e resta su questo telefono: nessuno deve digitare niente */
const CHIAVE = 'puglia-invito', FORMA = /^[A-Za-z0-9-]{6,40}$/;
/** Accetta il link intero oppure il solo invito */
export function estraiInvito(testo: string): string {
  const t = testo.trim(), q = /[?&]i=([^&#\s]+)/.exec(t)?.[1];
  return q ? decodeURIComponent(q) : t;
}
export function invito(): string {
  const q = new URLSearchParams(location.search).get('i') ?? '';
  if (FORMA.test(q)) { salvaInvito(q); return q; }
  try { return localStorage.getItem(CHIAVE) ?? ''; } catch { return ''; }
}
export function salvaInvito(i: string): void { try { localStorage.setItem(CHIAVE, i); } catch { /* resta nel link */ } }
export const linkInvito = () => `${location.origin}${import.meta.env.BASE_URL}?i=${encodeURIComponent(invito())}`;
