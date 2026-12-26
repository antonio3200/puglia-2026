import { AUTO, impostazioni, numeroAuto, persone, viaggio } from './stato';

export function carburantePrevisto(): { centesimi: number; litri: number }[] {
  const c = viaggio.carburante;
  return (['a', 'b'] as const).slice(0, numeroAuto.value).map((k) => {
    const a = impostazioni.value.auto?.[k];
    const prezzo = a?.alimentazione === 'diesel' ? c.prezzoDiesel : a?.alimentazione === 'gpl' && c.prezzoGpl ? c.prezzoGpl : c.prezzoBenzina;
    const litri = (c.kmTotali / 100) * (a?.consumo ?? AUTO[k].consumo);
    return { litri, centesimi: Math.round(litri * prezzo * 100) };
  });
}
export function vociBudget(): { titolo: string; centesimi: number; categoria: string; nota?: string; stato: string }[] {
  const n = persone.value.length, a = numeroAuto.value;
  return [
    ...viaggio.budget.filter((v) => v.categoria !== 'carburante' && (v.perPersona || v.perAuto || v.fisso)).map((v) => ({ titolo: v.titolo, categoria: v.categoria, nota: v.nota, stato: v.stato, centesimi: Math.round(((v.perPersona ?? 0) * n + (v.perAuto ?? 0) * a + (v.fisso ?? 0)) * 100) })),
    { titolo: a === 2 ? 'Carburante, 2 auto' : 'Carburante', categoria: 'carburante', stato: viaggio.carburante.stato, nota: `${viaggio.carburante.kmTotali} km ad auto`, centesimi: carburantePrevisto().reduce((t, x) => t + x.centesimi, 0) },
  ];
}
export const budgetPrevisto = () => vociBudget().reduce((t, v) => t + v.centesimi, 0);
