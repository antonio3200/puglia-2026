// Icone a tratto su griglia 24, disegnate per l'app. Colore: currentColor.
const punto = (x: number, y: number, r = 1.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const p = (d: string) => `<path d="${d}"/>`;
const c = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const nuvola = 'M7 17.5a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 8.6a4.5 4.5 0 0 1 .3 8.9z';
const nuvolaAlta = 'M7 14a3.7 3.7 0 0 1-.4-7.4A5.3 5.3 0 0 1 16.8 5.8 4.1 4.1 0 0 1 17 14z';

const DISEGNI = {
  // barra: oggi e' un arco di luminaria con la lampadina in chiave
  oggi: p('M5 21V11a7 7 0 0 1 14 0v10M9 21v-9.5a3 3 0 0 1 6 0V21M3 21h18') + punto(12, 6.3, 1.3),
  itinerario: p('M6 3v18M11 6h9M11 12h6M11 18h9') + punto(6, 6, 2.3) + punto(6, 12, 2.3) + punto(6, 18, 2.3),
  spese: p('M4 8.5 16.5 5v3.5M4 8.5h15a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 20.5H5.5A1.5 1.5 0 0 1 4 19zM20.5 12.5H16a2 2 0 0 0 0 4h4.5') + punto(16.4, 14.5, 1),
  mappa: p('M9 4 3.5 6.5v13.5L9 17.5l6 2.5 5.5-2.5V4L15 6.5zM9 4v13.5M15 6.5V20'),
  altro: punto(5, 12, 1.9) + punto(12, 12, 1.9) + punto(19, 12, 1.9),
  piu: p('M12 5v14M5 12h14'),
  meno: p('M5 12h14'),
  chiudi: p('M6 6l12 12M18 6 6 18'),
  indietro: p('M15 5l-7 7 7 7'),
  avanti: p('M9 5l7 7-7 7'),
  modifica: p('M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19zM14 6.5 17.5 10'),
  trascina: [6, 12, 18].map((y) => punto(9, y, 1.6) + punto(15, y, 1.6)).join(''),
  salta: p('M4 16a8 8 0 0 1 14.5-4.5M19 6v6h-6') + punto(11, 18, 2),
  scambia: p('M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4'),
  naviga: p('M20.5 3.5 3.5 10.5l7 3 3 7z'),
  telefono: p('M5 4h3.5l1.8 4.5-2.3 1.7a12 12 0 0 0 5.8 5.8l1.7-2.3L20 15.5V19a1.8 1.8 0 0 1-2 1.8A15.8 15.8 0 0 1 3.2 6 1.8 1.8 0 0 1 5 4z'),
  sito: c(12, 12, 8.5) + p('M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17'),
  orologio: c(12, 12, 8.5) + p('M12 7v5l3.5 2'),
  'meteo-sole': c(12, 12, 4) + p('M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1l-1.4 1.4'),
  'meteo-nuvole': p(nuvola),
  'meteo-pioggia': p(nuvolaAlta) + p('M8 17.5l-1 3M12.5 17.5l-1 3M17 17.5l-1 3'),
  'meteo-vento': p('M3 9h10.5a2.7 2.7 0 1 0-2.6-3.5M3 13h15a2.7 2.7 0 1 1-2.6 3.5M3 17h7.5a2 2 0 1 1-1.9 2.6'),
  'meteo-temporale': p(nuvolaAlta) + p('M12.5 11.5 9.5 16.5h4l-2 4.5'),
  'meteo-nebbia': p('M6.5 11.5A4.5 4.5 0 0 1 8 5.5a5 5 0 0 1 9 1.5 3.5 3.5 0 0 1 1.5 4.5M3.5 14.5h13M7 18h13.5M4 21h9'),
  biglietto: p('M3.5 7h17v3.3a1.8 1.8 0 0 0 0 3.5V17h-17v-3.2a1.8 1.8 0 0 0 0-3.5zM14.5 7v2M14.5 11v2M14.5 15v2'),
  qr: p('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5M20 14v3M14 20h2.5M20 20h-.010') + punto(7, 7, 1) + punto(17, 7, 1) + punto(7, 17, 1),
  foto: p('M4 8h3.5L9 5.5h6L16.5 8H20v11.5H4z') + c(12, 13.3, 3.4),
  file: p('M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5M9 13h6M9 16.5h4'),
  lucchetto: p('M5.5 10.5h13v10h-13zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5') + punto(12, 15.5, 1.5),
  gruppo: c(9, 8.5, 3.2) + p('M3 20c0-4 2.5-6 6-6s6 2 6 6M15.5 5.7a3 3 0 0 1 0 5.6M17.5 14.5c2.3.700 3.5 2.6 3.5 5.5'),
  prenotazione: p('M5 5.5h14v15H5zM9 3.5h6v3.5H9zM8.8 14l2.2 2.2 4.3-4.4'),
  auto: p('M3.5 17v-4.5L6 6.5h10l3.5 5.5 1.5.8V17zM4.5 12h15M11 6.5V12') + `<circle cx="7.5" cy="17.3" r="2.1" fill="var(--superficie,none)"/><circle cx="16.5" cy="17.3" r="2.1" fill="var(--superficie,none)"/>`,
  valigia: p('M4 8.5h16V20H4zM9 8.5V5h6v3.5M8.5 8.5V20M15.5 8.5V20'),
  casa: p('M4 20.5V9.5h9v11M13 13h7v7.5M2.5 20.5h19M4 9.5V6h2v3.5M7 20.5v-4.5a1.7 1.7 0 0 1 3.4 0v4.5M20 13v-2'),
  wifi: p('M3 9.5a13 13 0 0 1 18 0M6.2 13a8.3 8.3 0 0 1 11.6 0M9.3 16.3a4 4 0 0 1 5.4 0') + punto(12, 19.3, 1.4),
  chiave: c(8, 8.5, 4) + p('M11 11.3l8.5 8.5M16 16.3l2-2M13.5 13.8l1.5-1.5') + punto(8, 8.5, 1),
  info: c(12, 12, 8.5) + p('M12 11.5v5') + punto(12, 8, 1.2),
  farmacia: p('M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z'),
  parcheggio: p('M4 4h16v16H4zM9.5 17V7.5h3.3a2.9 2.9 0 0 1 0 5.8H9.5'),
  carburante: p('M5 20.5v-15A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5v15M3.5 20.5h12M7.5 7.5h4v3.5h-4zM14 13h1.5a1.5 1.5 0 0 1 1.5 1.5v2.7a1.7 1.7 0 0 0 3.4 0V9.5L17 6'),
  avviso: p('M12 4 2.8 20h18.4zM12 10v4.5') + punto(12, 17.2, 1.2),
  spunta: p('M4.5 12.5l5 5L19.5 7'),
  nota: p('M9 17.5V5.5l10-2v12M9 9.5l10-2M9 17.5a2.8 2.3 0 1 1-5.6 0a2.8 2.3 0 0 1 5.6 0zM19 15.5a2.8 2.3 0 1 1-5.6 0a2.8 2.3 0 0 1 5.6 0z'),
  campanella: p('M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2.2 2.2 0 0 0 4 0M12 5V3'),
  calendario: p('M4 5.5h16v15H4zM4 10h16M8 3.5v4M16 3.5v4') + punto(8.5, 14.8, 1.3),
  'whatsapp-messaggio': p('M4 20.5l1.2-4A8 8 0 1 1 8 19.2zM8.7 10.5h6.6M8.7 13.8h4'),
  condividi: p('M12 15V3.5M7.5 7.5 12 3.5l4.5 4M6 11.5H4.5v9h15v-9H18'),
  storico: p('M3.8 9.5A8.5 8.5 0 1 1 3.5 13M3.5 4.5v5h5M12 7.5V12l3 2'),
  annulla: p('M8.5 5 4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11H9'),
  cestino: p('M4 6.5h16M9 6.5V4h6v2.5M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6'),
  voto: p('M4 12.5h11.5v8H4zM7 12.5l2-9h7.5l-1.7 9M10.5 8l1.5 1.5 2.5-3M15.5 15.5h5v5h-5'),
  sole: c(12, 12, 4.5) + p('M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4'),
  luna: p('M19.5 14.5A8.3 8.3 0 0 1 9.5 4.5a8.3 8.3 0 1 0 10 10z'),
  offline: p('M4 4l16 16M6.2 13a8.3 8.3 0 0 1 4.3-2.2M3 9.5A13 13 0 0 1 7.5 6.7M11.5 6a13 13 0 0 1 9.5 3.5M15.5 11.4a8 8 0 0 1 2.3 1.6') + punto(12, 18.5, 1.4),
  sincronia: p('M4.5 10.5a8 8 0 0 1 14-3.5l1.5 2M20 4v5h-5M19.5 13.5a8 8 0 0 1-14 3.5L4 15M4 20v-5h5'),
  ritardo: c(11, 12.5, 7.5) + p('M11 8.5v4l2.5 2M9 2.8h4M18.5 4.5v3M18.5 10.3v-.010') ,
  euro: p('M18 6.5A7.3 7.3 0 0 0 6.5 12 7.3 7.3 0 0 0 18 17.5M4 10.3h9.5M4 13.7h8'),
  ristorante: p('M7 3.5v17M4.5 3.5v4a2.5 2.5 0 0 0 5 0v-4M17 20.5V3.5c-2.7 1.5-3.5 5-3.5 9.5H17'),
  caffe: p('M4.5 9h12v5.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM16.5 10.5h1.3a2.6 2.6 0 0 1 0 5.2h-1.5M8.5 3.5V6M12.5 3.5V6'),
  monumento: p('M4 20.5h16M6 20.5V11a6 6 0 0 1 12 0v9.5M10 20.5V16a2 2 0 0 1 4 0v4.5') + c(12, 10.3, 1.9),
  luce: p('M9 17.5v-1.8a6 6 0 1 1 6 0v1.8zM10 20.5h4M12 14v-3.5'),
  copia: p('M8.5 8.5h11v12h-11zM15.5 8.5v-5h-11v12h4'),
  scarica: p('M12 3.5V15M7 10.5l5 5 5-5M4.5 20.5h15'),
  stella: p('M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 17.1 6.7 20l1.1-6L3.4 9.8l6-.8z'),
  persona: c(12, 8, 3.8) + p('M4.5 20.5c0-4.5 3-6.5 7.5-6.5s7.5 2 7.5 6.5'),
} as const;

export type NomeIcona = keyof typeof DISEGNI;
export const NOMI_ICONE = Object.keys(DISEGNI) as NomeIcona[];

export function icona(nome: NomeIcona, misura = 24): string {
  return `<svg class="icona" width="${misura}" height="${misura}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${DISEGNI[nome]}</svg>`;
}
