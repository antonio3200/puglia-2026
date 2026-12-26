import type { DataISO } from '../tipi';

export interface MeteoGiorno { max: number; min: number; pioggia: number; codice: number; vento: number }
interface Salvato { quando: number; dati: Record<string, Record<DataISO, MeteoGiorno>> }
const CHIAVE = 'puglia-meteo';

export function leggiMeteo(): Salvato | null {
  try { return JSON.parse(localStorage.getItem(CHIAVE) ?? 'null'); } catch { return null; }
}
/** Open-Meteo, senza chiave: riceve solo coordinate di città */
export async function aggiornaMeteo(citta: { nome: string; lat: number; lon: number }[], dal: DataISO, al: DataISO): Promise<Salvato | null> {
  const prima = leggiMeteo();
  if (prima && Date.now() - prima.quando < 30 * 60_000) return prima;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${citta.map((c) => c.lat.toFixed(2)).join(',')}&longitude=${citta.map((c) => c.lon.toFixed(2)).join(',')}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=Europe%2FRome&start_date=${dal}&end_date=${al}`;
    const r = await fetch(u);
    if (!r.ok) return prima;
    const j = await r.json();
    const dati: Salvato['dati'] = {};
    (Array.isArray(j) ? j : [j]).forEach((x: any, i: number) => {
      const d = x.daily;
      dati[citta[i]!.nome] = Object.fromEntries(d.time.map((t: string, k: number) => [t, { max: Math.round(d.temperature_2m_max[k]), min: Math.round(d.temperature_2m_min[k]), pioggia: d.precipitation_probability_max[k] ?? 0, codice: d.weather_code[k], vento: Math.round(d.wind_speed_10m_max[k]) }]));
    });
    const s = { quando: Date.now(), dati };
    localStorage.setItem(CHIAVE, JSON.stringify(s));
    return s;
  } catch { return prima; }
}
export function descriviMeteo(c: number): { testo: string; icona: 'meteo-sole' | 'meteo-nuvole' | 'meteo-pioggia' | 'meteo-temporale' | 'meteo-nebbia' } {
  if (c <= 1) return { testo: 'Sereno', icona: 'meteo-sole' };
  if (c === 2) return { testo: 'Poco nuvoloso', icona: 'meteo-nuvole' };
  if (c === 3) return { testo: 'Coperto', icona: 'meteo-nuvole' };
  if (c <= 48) return { testo: 'Nebbia', icona: 'meteo-nebbia' };
  if (c >= 95) return { testo: 'Temporale', icona: 'meteo-temporale' };
  if (c >= 71 && c <= 77) return { testo: 'Neve', icona: 'meteo-pioggia' };
  return { testo: c <= 57 ? 'Pioviggine' : 'Pioggia', icona: 'meteo-pioggia' };
}
