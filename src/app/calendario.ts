import type { Voce } from './programma';
import { minuti } from './tempo';

const pulisci = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function piega(riga: string): string {
  const cod = new TextEncoder();
  let out = '', cur = '', n = 0, limite = 74;
  for (const c of riga) {
    const b = cod.encode(c).length;
    if (n + b > limite) { out += cur + '\r\n '; cur = ''; n = 0; limite = 73; }
    cur += c; n += b;
  }
  return out + cur;
}
function dataOra(giorno: string, min: number): string {
  const d = new Date(`${giorno}T00:00:00Z`);
  d.setUTCMinutes(min);
  return d.toISOString().slice(0, 16).replace(/[-:]/g, '') + '00';
}

export function creaIcs(voci: Voce[], nome: string): string {
  const ora = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const righe = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Puglia in viaggio//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${pulisci(nome)}`, 'X-WR-TIMEZONE:Europe/Rome',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Rome',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
  ];
  for (const v of voci.filter((x) => !x.saltata)) {
    const l = v.luogo && v.luogo.tipo !== 'casa' ? v.luogo : undefined;
    righe.push(
      'BEGIN:VEVENT', `UID:${v.id}@puglia-in-viaggio`, `DTSTAMP:${ora}`,
      `DTSTART;TZID=Europe/Rome:${dataOra(v.giorno, minuti(v.inizio))}`,
      `DTEND;TZID=Europe/Rome:${dataOra(v.giorno, minuti(v.inizio) + v.durata)}`,
      `SUMMARY:${pulisci(v.titolo)}`,
      ...(l ? [`LOCATION:${pulisci([l.nome, l.indirizzo, l.citta].filter(Boolean).join(', '))}`] : []),
      `DESCRIPTION:${pulisci([v.descrizione, l?.mappe].filter(Boolean).join('\n'))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT30M', `DESCRIPTION:${pulisci(v.titolo)}`, 'END:VALARM', 'END:VEVENT',
    );
  }
  righe.push('END:VCALENDAR');
  return righe.map(piega).join('\r\n');
}

export function scaricaFile(testo: string, nome: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([testo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
