import { TERRA } from '../costa';
import { PERCORSI } from '../percorsi';
import { fineMs, inizioMs, type Voce } from '../programma';

const L = 390, M = 48;
type P = [number, number];

/** Tappe con un luogo, senza ripetere due volte di fila lo stesso */
export const tappeDi = (voci: Voce[], g: string): Voce[] => {
  const v = voci.filter((x) => x.giorno === g && !x.saltata && x.luogo && x.tipo !== 'spostamento');
  return v.filter((x, i) => x.luogo!.id !== v[i - 1]?.luogo?.id);
};

/** Mappa schematica: nessuna rete, nessuna libreria */
export function MappaSvg({ tappe, giorno, citta, ora, etichetta }: { tappe: Voce[]; giorno: string; citta?: string; ora: number; etichetta: string }) {
  const viste = citta ? tappe.filter((v) => v.luogo!.citta === citta) : tappe;
  if (!viste.length) return null;
  const punti = viste.map((v) => v.luogo!), kx = Math.cos((41 * Math.PI) / 180);
  const lon = punti.map((p) => p.lon * kx), lat = punti.map((p) => p.lat);
  const x0 = Math.min(...lon), x1 = Math.max(...lon), y0 = Math.min(...lat), y1 = Math.max(...lat);
  const minimo = citta ? 0.006 : 0.25, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const A = Math.round(Math.min(430, Math.max(270, ((L - 2 * M) * Math.max(y1 - y0, minimo * 0.6)) / Math.max(x1 - x0, minimo) + 2 * M)));
  const s = Math.min((L - 2 * M) / Math.max(x1 - x0, minimo), (A - 2 * M) / Math.max(y1 - y0, minimo * 0.6));
  const px = (lo: number, la: number): P => [L / 2 + (lo * kx - cx) * s, A / 2 - (la - cy) * s];
  const linea = (c: P[]) => c.map(([lo, la], i) => { const [x, y] = px(lo, la); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');
  const gruppi: { x: number; y: number; n: number[]; v: Voce[] }[] = [];
  viste.forEach((v) => {
    const [x, y] = px(v.luogo!.lon, v.luogo!.lat), n = tappe.indexOf(v) + 1;
    const q = gruppi.find((k) => Math.hypot(k.x - x, k.y - y) < 34);
    if (q) { q.n.push(n); q.v.push(v); } else gruppi.push({ x, y, n: [n], v: [v] });
  });
  const bollo = (n: number[]) => (n.length === 1 ? `${n[0]}` : n.at(-1)! - n[0]! === n.length - 1 ? `${n[0]}-${n.at(-1)}` : n.join(', '));
  return (
    <figure class="mappa">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={etichetta}>
        <rect width={L} height={A} class={citta ? 'mappa-terra' : 'mappa-mare'} />
        {!citta && TERRA.map((t, i) => <path key={i} class="mappa-terra" d={linea(t) + 'Z'} />)}
        {citta ? <path class="mappa-strada mappa-piedi" d={linea(punti.map((p) => [p.lon, p.lat] as P))} /> : PERCORSI.filter((p) => p.giorno === giorno).map((p, i) => <path key={`${giorno}-${i}`} class="mappa-strada mappa-traccia" pathLength={1} style={{ animationDelay: `${i * .45}s` }} d={linea(p.punti)} />)}
        {!citta && gruppi.map((q) => {
          const nome = [...new Set(q.v.map((v) => (v.luogo!.tipo === 'casa' ? 'Casa' : v.luogo!.citta)))].filter((c, _i, t) => c !== 'Casa' || t.length === 1).join(', ');
          const w = Math.max(30, bollo(q.n).length * 9 + 14), sx = q.x > L * 0.6;
          // se di fianco c'è già un altro numero, il nome va sotto o sopra
          const k = gruppi.indexOf(q), copre = gruppi.some((o) => o !== q && Math.abs(o.y - q.y) < 26 && (sx ? q.x - o.x : o.x - q.x) > 0 && Math.abs(o.x - q.x) < w / 2 + 24 + nome.length * 8.5);
          if (copre) return <text key={nome + q.n[0]} class="mappa-citta" x={q.x} y={q.y + (k % 2 ? -23 : 33)} text-anchor="middle">{nome}</text>;
          return <text key={nome + q.n[0]} class="mappa-citta" x={q.x + (sx ? -1 : 1) * (w / 2 + 6)} y={q.y + 5} text-anchor={sx ? 'end' : 'start'}>{nome}</text>;
        })}
        {gruppi.map((q) => {
          const t = bollo(q.n), w = Math.max(30, t.length * 9 + 14);
          const stato = q.v.every((v) => fineMs(v) <= ora) ? 'fatta' : q.v.some((v) => inizioMs(v) <= ora && ora < fineMs(v)) ? 'corso' : 'attesa';
          return <g key={t} class="mappa-bollo" data-stato={stato} transform={`translate(${q.x} ${q.y})`}><rect x={-w / 2} y={-15} width={w} height={30} rx={15} /><text text-anchor="middle" y={5}>{t}</text></g>;
        })}
      </svg>
    </figure>
  );
}
