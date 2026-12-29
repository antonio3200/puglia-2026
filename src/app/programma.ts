import type { Attivita, DataISO, IllustrazioneId, Luogo, ModificaAttivita, Ora, PersonaId, Rec, TipoAttivita, Viaggio } from '../tipi';
import { istante, minuti, mostraOra, oraDa } from './tempo';

export interface Voce {
  id: string; giorno: DataISO; inizio: Ora; durata: number; fine: Ora;
  titolo: string; tipo: TipoAttivita; descrizione: string; illustrazione: IllustrazioneId;
  luogo?: Luogo; alternative: Luogo[]; saltata: boolean; aggiunta: boolean; modificata: boolean;
  nota?: string; autore?: PersonaId; base?: Attivita;
}
export interface AvvisoOrario { livello: 'chiuso' | 'attenzione'; testo: string }

export function calcolaProgramma(v: Viaggio, modifiche: Rec<'attivita'>[]): Voce[] {
  const luoghi = new Map(v.luoghi.map((l) => [l.id, l]));
  const mod = new Map(modifiche.map((m) => [m.id, m]));
  const voci: Voce[] = [];
  const crea = (id: string, base: Attivita | undefined, r: Rec<'attivita'> | undefined) => {
    const m: ModificaAttivita = r?.dati ?? {};
    const giorno = m.giorno ?? base?.giorno, inizio = m.inizio ?? base?.inizio;
    if (!giorno || !inizio) return;
    const durata = m.durata ?? base?.durata ?? 60;
    const idLuogo = m.luogo ?? base?.luogo;
    const luogo = idLuogo ? luoghi.get(idLuogo) : undefined;
    let titolo = m.titolo ?? base?.titolo ?? 'Attività';
    const originale = base?.luogo ? luoghi.get(base.luogo) : undefined;
    if (!m.titolo && luogo && originale && luogo.id !== originale.id && titolo.includes(originale.nome)) titolo = titolo.replace(originale.nome, luogo.nome);
    const alternative = [...(base?.luogo ? [base.luogo] : []), ...(base?.alternative ?? [])]
      .filter((x) => x !== idLuogo).map((x) => luoghi.get(x)).filter((x): x is Luogo => !!x);
    const campi = Object.entries(m).filter(([k, val]) => val != null && !['nota', 'saltata'].includes(k));
    voci.push({
      id, giorno, inizio, durata, fine: oraDa(minuti(inizio) + durata), titolo,
      tipo: m.tipo ?? base?.tipo ?? 'visita', descrizione: m.descrizione ?? base?.descrizione ?? '',
      illustrazione: m.illustrazione ?? base?.illustrazione ?? 'strada', luogo, alternative,
      saltata: !!m.saltata, aggiunta: !base, modificata: !!base && campi.length > 0, nota: m.nota ?? undefined, autore: r?.autore, base,
    });
  };
  for (const a of v.attivita) crea(a.id, a, mod.get(a.id));
  const basi = new Set(v.attivita.map((a) => a.id));
  for (const m of modifiche) if (!basi.has(m.id) && m.dati.aggiunta) crea(m.id, undefined, m);
  return voci.sort((a, b) => a.giorno.localeCompare(b.giorno) || minuti(a.inizio) - minuti(b.inizio) || a.id.localeCompare(b.id));
}

const fasceTesto = (f: [Ora, Ora][]) => f.map(([a, b]) => (minuti(a) === 0 && minuti(b) % 1440 === 0 ? 'sempre aperto' : `${mostraOra(a)}-${mostraOra(b)}`)).join(' e ');
export const orariTesto = (l: Luogo, g: DataISO): string => {
  const o = l.orari[g];
  if (!o) return 'orari da confermare';
  return o.fasce.length ? fasceTesto(o.fasce) : 'chiuso';
};

/** Controlla un luogo contro giorno e ora: null se va bene */
export function controllaOrario(l: Luogo | undefined, g: DataISO, inizio: Ora, durata: number): AvvisoOrario | null {
  const o = l?.orari[g];
  if (!l || !o) return null;
  if (!o.fasce.length) return { livello: 'chiuso', testo: `${l.nome} è chiuso in questa data` };
  const a = minuti(inizio), b = a + durata;
  const f = o.fasce.find(([x, y]) => a >= minuti(x) && a < minuti(y));
  if (!f) {
    const dopo = o.fasce.find(([x]) => minuti(x) > a);
    if (dopo) return { livello: minuti(dopo[0]) - a <= 20 ? 'attenzione' : 'chiuso', testo: `${l.nome} apre alle ${mostraOra(dopo[0])}` };
    return { livello: 'chiuso', testo: `${l.nome} a quell'ora è chiuso (${fasceTesto(o.fasce)})` };
  }
  if (minuti(f[1]) - a < 30) return { livello: 'attenzione', testo: `${l.nome} chiude alle ${mostraOra(f[1])}: arrivereste all'ultimo` };
  if (b > minuti(f[1])) return { livello: 'attenzione', testo: `${l.nome} chiude alle ${mostraOra(f[1])}` };
  return null;
}
export const avviso = (v: Voce) => (v.saltata ? null : controllaOrario(v.luogo, v.giorno, v.inizio, v.durata));

export const inizioMs = (v: Voce) => istante(v.giorno, v.inizio);
export const fineMs = (v: Voce) => istante(v.giorno, v.inizio) + v.durata * 60000;

export function adessoEDopo(voci: Voce[], ora: number): { adesso?: Voce; dopo?: Voce; fase: 'prima' | 'durante' | 'finito' } {
  const attive = voci.filter((v) => !v.saltata);
  const adesso = attive.filter((v) => inizioMs(v) <= ora && ora < fineMs(v)).at(-1);
  const dopo = attive.find((v) => inizioMs(v) > ora);
  const prima = attive[0], ultima = attive.at(-1);
  const fase = prima && ora < inizioMs(prima) ? 'prima' : ultima && ora >= Math.max(...attive.map(fineMs)) ? 'finito' : 'durante';
  return { adesso, dopo, fase };
}

export type Cambio = { id: string; campi: Partial<ModificaAttivita> };

/** Sposta di "min" minuti tutto ciò che nel giorno finisce dopo l'istante dato */
export function ritardo(voci: Voce[], giorno: DataISO, daMin: number, min: number): Cambio[] {
  return voci.filter((v) => v.giorno === giorno && !v.saltata && minuti(v.inizio) + v.durata > daMin)
    .map((v) => (minuti(v.inizio) <= daMin ? { id: v.id, campi: { durata: v.durata + min } } : { id: v.id, campi: { inizio: oraDa(minuti(v.inizio) + min) } }));
}

/** Nuovo ordine della giornata: gli intervalli liberi restano nella loro posizione, la giornata dura uguale */
export function riordina(voci: Voce[], ordine: string[]): Cambio[] {
  const attive = voci.filter((v) => !v.saltata);
  if (!attive.length) return [];
  const pause = attive.map((v, i) => (i ? Math.max(0, minuti(v.inizio) - minuti(attive[i - 1]!.inizio) - attive[i - 1]!.durata) : 0));
  let t = minuti(attive[0]!.inizio);
  const cambi: Cambio[] = [];
  ordine.map((id) => attive.find((v) => v.id === id)).filter((v): v is Voce => !!v).forEach((v, i) => {
    t += pause[i] ?? 0;
    if (minuti(v.inizio) !== t) cambi.push({ id: v.id, campi: { inizio: oraDa(t) } });
    t += v.durata;
  });
  return cambi;
}

/** Chi parte. Chi segue da casa entra nell'app ma non conta in spese, auto e banda */
export const personeDi = (v: Viaggio): PersonaId[] => v.persone.filter((p) => !p.daCasa).map((p) => p.id);
