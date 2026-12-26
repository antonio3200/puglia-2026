import { SUPABASE_URL } from './config';

/** Script per Scriptable (iPhone), con il codice del widget già inserito */
export const scriptWidget = (codice: string) => `// Vacanza Bari 2026, widget personale
const URL_DATI = ${JSON.stringify(`${SUPABASE_URL}/functions/v1/widget`)};
const CODICE = ${JSON.stringify(codice)};
const fm = FileManager.local(), file = fm.joinPath(fm.documentsDirectory(), "puglia-widget.json");
let d = null, vecchio = false;
try {
  const r = new Request(URL_DATI); r.headers = { "x-codice-widget": CODICE }; r.timeoutInterval = 10;
  d = await r.loadJSON();
  if (r.response.statusCode === 401 || r.response.statusCode === 403) { d = { revocato: true }; if (fm.fileExists(file)) fm.remove(file); }
  else if (r.response.statusCode !== 200) throw new Error("rete");
  else fm.writeString(file, JSON.stringify(d));
} catch (e) { vecchio = true; d = fm.fileExists(file) ? JSON.parse(fm.readString(file)) : null; }
const w = new ListWidget(); w.backgroundColor = new Color("#0b1a33"); w.setPadding(14, 14, 12, 14);
const testo = (p, t, f, c) => { const x = p.addText(t); x.font = f; x.textColor = new Color(c); x.minimumScaleFactor = 0.7; return x; };
const euro = (c) => (c / 100).toFixed(2).replace(".", ",") + " €";
const ora = (s) => { const f = new DateFormatter(); f.locale = "it_IT"; f.dateFormat = "HH:mm"; return f.string(new Date(s)); };
if (!d) testo(w, "Apri il widget con la rete una volta", Font.systemFont(14), "#f4ecdd");
else if (d.revocato) testo(w, "Codice revocato: creane uno nuovo nell'app", Font.systemFont(14), "#f4ecdd");
else {
  if (d.prossima) {
    const mm = Math.round((new Date(d.prossima.inizio) - new Date()) / 60000);
    const tra = mm <= 0 ? "in corso" : mm < 60 ? "tra " + mm + " min" : mm < 1440 ? "tra " + Math.floor(mm / 60) + " h" : "tra " + Math.floor(mm / 1440) + " g";
    testo(w, ora(d.prossima.inizio) + ", " + tra, Font.semiboldSystemFont(12), "#ffd27a");
    testo(w, d.prossima.titolo, Font.boldSystemFont(15), "#ffffff").lineLimit = 2;
    if (d.prossima.luogo && config.widgetFamily !== "small") testo(w, d.prossima.luogo, Font.systemFont(12), "#c9d6ea").lineLimit = 1;
  } else testo(w, "Viaggio finito", Font.boldSystemFont(15), "#ffffff");
  w.addSpacer();
  testo(w, "Pagato " + euro(d.pagato) + ", media " + euro(d.media), Font.systemFont(11), "#c9d6ea");
  testo(w, d.testoSaldo, Font.boldSystemFont(14), d.saldo > 0 ? "#8fd694" : d.saldo < 0 ? "#ff9a86" : "#ffffff");
  testo(w, (vecchio ? "Senza rete, dati delle " : "Aggiornato alle ") + ora(d.aggiornato), Font.systemFont(9), "#93a5c1");
}
w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
Script.setWidget(w); if (!config.runsInWidget) await w.presentSmall(); Script.complete();
`;

/** Formula per un elemento Testo di KWGT (Android): il server risponde con righe già pronte */
export const formulaKwgt = (codice: string) => `$wg("${SUPABASE_URL}/functions/v1/widget?formato=testo&c=${codice}", raw)$`;
