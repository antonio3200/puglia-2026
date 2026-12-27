// Il riquadro sulla schermata del telefono: prossima tappa e conti di una persona, in sola lettura.
// Codice in "x-codice-widget" (meglio: non resta nei registri) o in ?c=. Con ?formato=testo risponde a righe, per KWGT.
import { type Ambiente, json, rpc } from '../_shared/ambiente.ts';
import { bonifici, formattaEuro, riepilogo, saldi, testoSaldo } from '../_shared/conti.ts';
import type { PersonaId, Rec } from '../_shared/tipi.ts';

interface Tappa { titolo: string; inizio: string; fine: string; luogo: string }
interface Dati { esito: 'ok' | 'sconosciuto' | 'troppe'; persona: PersonaId; persone: PersonaId[]; voci: Rec[]; prossime: Tappa[]; banda?: { consegnate: number; mia: string | null } }

const nome = (p: string) => p[0]!.toUpperCase() + p.slice(1);

const FUSO = 'Europe/Rome';
const formato = (opz: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('it-IT', { timeZone: FUSO, ...opz });
const ora = (d: Date) => formato({ hour: '2-digit', minute: '2-digit' }).format(d);
const giorno = (d: Date) => formato({ day: 'numeric', month: 'numeric', year: 'numeric' }).format(d);
/** "19:45", oppure "mer 09:00" se non è oggi */
const quando = (d: Date, adesso: Date) => (giorno(d) === giorno(adesso) ? '' : `${formato({ weekday: 'short' }).format(d)} `) + ora(d);

export async function gestisci(req: Request, a: Ambiente, adesso = new Date()): Promise<Response> {
  const url = new URL(req.url);
  const comeTesto = url.searchParams.get('formato') === 'testo';
  const cors: Record<string, string> = a.origine && req.headers.get('Origin') === a.origine
    ? { 'Access-Control-Allow-Origin': a.origine, 'Access-Control-Allow-Headers': 'x-codice-widget', 'Access-Control-Allow-Methods': 'GET', Vary: 'Origin' } : {};
  const rispondi = (corpo: unknown, righe: string[], stato = 200, altre: Record<string, string> = {}) => (comeTesto
    ? new Response(righe.join('\n'), { status: stato, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...cors, ...altre } })
    : json(corpo, stato, { ...cors, ...altre }));

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'GET') return rispondi({ errore: 'solo lettura' }, ['Solo lettura'], 405, { Allow: 'GET' });
  const codice = req.headers.get('x-codice-widget') || url.searchParams.get('c') || '';
  if (!/^[0-9a-f]{48}$/.test(codice)) return rispondi({ errore: 'codice non valido' }, ['Codice non valido'], 401);

  let d: Dati;
  try { d = await rpc<Dati>(a, 'dati_widget', { p_codice: codice }); } catch (e) {
    console.error(e);
    return rispondi({ errore: 'riprova tra poco' }, ['Riprova tra poco'], 503, { 'Retry-After': '60' });
  }
  if (d.esito === 'sconosciuto') return rispondi({ errore: 'codice non valido' }, ['Codice non valido'], 401);
  if (d.esito === 'troppe') return rispondi({ errore: 'troppe richieste' }, ['Troppe richieste'], 429, { 'Retry-After': '60' });

  const spese = d.voci.filter((v) => v.tipo === 'spesa') as Rec<'spesa'>[];
  const rimborsi = d.voci.filter((v) => v.tipo === 'rimborso') as Rec<'rimborso'>[];
  const { pagato, media, saldo } = riepilogo(d.persona, spese, rimborsi, d.persone);
  const pulita = (t?: Tappa): Tappa | null => (t ? { titolo: t.titolo, inizio: t.inizio, fine: t.fine, luogo: t.luogo } : null);
  const t = adesso.getTime();
  const prossima = pulita(d.prossime.find((x) => Date.parse(x.inizio) > t));
  const inCorso = pulita(d.prossime.findLast((x) => Date.parse(x.inizio) <= t && Date.parse(x.fine) > t));
  // il prossimo bonifico che riguarda questa persona
  const mio = bonifici(saldi(spese, rimborsi)).filter((b) => b.da === d.persona || b.a === d.persona).sort((x, y) => y.centesimi - x.centesimi)[0];
  const mossa = !mio ? '' : mio.da === d.persona ? `Dai ${formattaEuro(mio.centesimi)} a ${nome(mio.a)}` : `${nome(mio.da)} ti deve ${formattaEuro(mio.centesimi)}`;
  return rispondi(
    // tutte le tappe: senza rete il widget passa da solo alla successiva
    { tappe: d.prossime.map(pulita), mossa, banda: d.banda ?? null, prossima, inCorso, pagato, media, saldo, testoSaldo: testoSaldo(saldo), aggiornato: adesso.toISOString() },
    [
      prossima ? `${quando(new Date(prossima.inizio), adesso)} ${prossima.titolo}` : 'Nessuna tappa in programma',
      prossima?.luogo ?? '',
      `Pagato ${formattaEuro(pagato)}, media ${formattaEuro(media)}`,
      testoSaldo(saldo),
      `Aggiornato alle ${ora(adesso)}`,
    ]);
}
