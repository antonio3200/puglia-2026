import { SUPABASE_URL } from './config';

/**
 * Script per Scriptable (iPhone), con il codice del widget già inserito.
 * Tiene sul telefono l'intero programma: anche senza rete passa da solo alla tappa successiva.
 */
export const scriptWidget = (codice: string) => `// Vacanza Bari 2026, widget personale
const URL_DATI = ${JSON.stringify(`${SUPABASE_URL}/functions/v1/widget`)};
const CODICE = ${JSON.stringify(codice)};
const APP = "https://vacanza-bari-2026.vercel.app/";
const fm = FileManager.local(), file = fm.joinPath(fm.documentsDirectory(), "puglia-widget.json");
let d = null, vecchio = false;
try {
  const r = new Request(URL_DATI); r.headers = { "x-codice-widget": CODICE }; r.timeoutInterval = 10;
  d = await r.loadJSON();
  const stato = r.response.statusCode;
  if (stato === 401 || stato === 403) { d = { revocato: true }; if (fm.fileExists(file)) fm.remove(file); }
  else if (stato !== 200) throw new Error("rete");
  else fm.writeString(file, JSON.stringify(d));
} catch (e) { vecchio = true; d = fm.fileExists(file) ? JSON.parse(fm.readString(file)) : null; }

const ORO = "#FFCB52", CHIARO = "#F3F6FA", TENUE = "#BFD0EA", VERDE = "#CFE384", ROSSO = "#FFB9AB";
const taglia = config.widgetFamily || "medium", blocco = taglia.startsWith("accessory"), ora = new Date();
const w = new ListWidget();
w.url = APP;
const testo = (p, t, f, c, righe) => { const x = p.addText(t); x.font = f; if (!blocco) x.textColor = new Color(c); x.minimumScaleFactor = 0.7; if (righe) x.lineLimit = righe; return x; };
const hhmm = (s) => { const f = new DateFormatter(); f.locale = "it_IT"; f.dateFormat = "HH:mm"; return f.string(new Date(s)); };
const giornoDi = (s) => { const f = new DateFormatter(); f.locale = "it_IT"; f.dateFormat = "EEEE d"; return f.string(new Date(s)); };
const euro = (c) => (Math.abs(c) / 100).toFixed(2).replace(".", ",") + " €";

function archi(quanti, accesi, larghi, alti) {
  const g = new DrawContext(); g.size = new Size(larghi, alti); g.opaque = false; g.respectScreenScale = true;
  const n = Math.max(1, quanti), passo = larghi / n, r = Math.min(passo / 2 - 2, alti - 8);
  for (let i = 0; i < n; i++) {
    const cx = passo * (i + 0.5), su = r + 4, on = i < accesi;
    const p = new Path(), k = r * 0.5523;
    p.move(new Point(cx - r, alti)); p.addLine(new Point(cx - r, su));
    p.addCurve(new Point(cx, su - r), new Point(cx - r, su - k), new Point(cx - k, su - r));
    p.addCurve(new Point(cx + r, su), new Point(cx + k, su - r), new Point(cx + r, su - k));
    p.addLine(new Point(cx + r, alti));
    g.setStrokeColor(new Color(on ? ORO : "#7B98C9", on ? 0.55 : 0.8)); g.setLineWidth(1.2); g.addPath(p); g.strokePath();
    if (!on) continue;
    const colori = [ORO, "#FF8A73", "#8FE0F5", "#C5E06A"];
    for (let q = 0; q <= 8; q++) {
      const a = Math.PI * (1 + q / 8), x = cx + r * Math.cos(a), y = su + r * Math.sin(a);
      g.setFillColor(new Color(q === 4 ? colori[i % 4] : ORO)); g.fillEllipse(new Rect(x - 1.7, y - 1.7, 3.4, 3.4));
    }
  }
  return g.getImage();
}

function quando(p, t, corso) {
  const riga = p.addStack(); riga.centerAlignContent();
  const f = Font.semiboldSystemFont(blocco ? 12 : 13), inizio = new Date(t.inizio), oggi = inizio.toDateString() === ora.toDateString();
  if (corso) return testo(riga, "Fino alle " + hhmm(t.fine), f, ORO, 1);
  if (!oggi) return testo(riga, giornoDi(t.inizio) + ", " + hhmm(t.inizio), f, ORO, 1);
  testo(riga, hhmm(t.inizio) + ", tra ", f, ORO, 1);
  const x = riga.addDate(inizio); x.applyRelativeStyle(); x.font = f; if (!blocco) x.textColor = new Color(ORO); x.lineLimit = 1; x.minimumScaleFactor = 0.7;
}

if (!d || d.revocato) testo(w, d ? "Codice cambiato: rifai lo script dall'app" : "Apri una volta con la rete", Font.systemFont(14), CHIARO);
else {
  const tappe = d.tappe || [d.inCorso, d.prossima].filter(Boolean), viaggio = (t) => / km$/.test(t.titolo);
  const corso = tappe.filter((t) => new Date(t.inizio) <= ora && new Date(t.fine) > ora).pop(), dopo = tappe.filter((t) => new Date(t.inizio) > ora);
  const mostra = dopo[0] || corso;
  const giorno = tappe.filter((t) => mostra && new Date(t.inizio).toDateString() === new Date((corso || mostra).inizio).toDateString() && !viaggio(t)), fatte = giorno.filter((t) => new Date(t.fine) <= ora).length;
  const saldo = d.saldo > 0 ? "Ricevi " + euro(d.saldo) : d.saldo < 0 ? "Devi " + euro(d.saldo) : "Sei in pari", colore = d.saldo > 0 ? VERDE : d.saldo < 0 ? ROSSO : CHIARO;
  if (taglia === "accessoryInline") testo(w, mostra ? hhmm(mostra.inizio) + " " + mostra.titolo : saldo, Font.systemFont(12), CHIARO, 1);
  else if (taglia === "accessoryCircular") { w.addAccessoryWidgetBackground = true; const x = testo(w, mostra ? hhmm(mostra.inizio) : "Fine", Font.boldSystemFont(14), CHIARO, 1); x.centerAlignText(); }
  else if (taglia === "accessoryRectangular") { if (mostra) { quando(w, mostra, !dopo[0]); testo(w, mostra.titolo, Font.boldSystemFont(14), CHIARO, 1); } testo(w, saldo, Font.systemFont(12), CHIARO, 1); }
  else {
    const largo = taglia !== "small", fondo = new LinearGradient(); fondo.locations = [0, 1]; fondo.colors = [new Color("#0B4C96"), new Color("#0A2A5E")]; w.backgroundGradient = fondo;
    w.setPadding(14, 14, 0, 14);
    const corpo = w.addStack(); corpo.topAlignContent();
    const sx = corpo.addStack(); sx.layoutVertically();
    if (mostra) { quando(sx, mostra, !dopo[0]); sx.addSpacer(2); testo(sx, mostra.titolo, Font.heavySystemFont(largo ? 19 : 16), CHIARO, largo ? 2 : 3); if (largo && mostra.luogo && !mostra.titolo.includes(mostra.luogo)) testo(sx, mostra.luogo, Font.systemFont(12), TENUE, 1); }
    else testo(sx, "Viaggio finito", Font.heavySystemFont(17), CHIARO, 2);
    sx.addSpacer(6);
    testo(sx, saldo, Font.boldSystemFont(largo ? 15 : 13), colore, 1);
    if (largo) {
      corpo.addSpacer();
      const dx = corpo.addStack(); dx.layoutVertically(); dx.size = new Size(118, 0);
      for (const t of dopo.filter((t) => !viaggio(t) && t !== mostra).slice(0, taglia === "large" ? 6 : 2)) { testo(dx, hhmm(t.inizio), Font.semiboldSystemFont(11), ORO, 1); testo(dx, t.titolo, Font.systemFont(12), CHIARO, taglia === "large" ? 2 : 1); dx.addSpacer(4); }
      if (d.mossa) testo(dx, d.mossa, Font.systemFont(11), TENUE, 2);
      if (d.banda && d.banda.consegnate) testo(dx, "Banda: " + d.banda.consegnate + " su " + (d.banda.posti || 4), Font.systemFont(11), TENUE, 1);
    }
    w.addSpacer();
    if (vecchio) testo(w, "Conti delle " + hhmm(d.aggiornato), Font.systemFont(9), TENUE, 1);
    const im = w.addImage(archi(giorno.length, fatte, largo ? 300 : 130, largo ? 34 : 24)); im.centerAlignImage();
  }
  const cambio = mostra ? new Date(dopo[0] ? dopo[0].inizio : mostra.fine).getTime() : Infinity;
  w.refreshAfterDate = new Date(Math.min(Date.now() + 15 * 60000, Math.max(Date.now() + 60000, cambio)));
}
if (!d || d.revocato) w.backgroundColor = new Color("#0A2A5E");
Script.setWidget(w); if (!config.runsInWidget) await w.presentMedium(); Script.complete();
`;

/** Formula per un elemento Testo di KWGT (Android): il server risponde con righe già pronte */
export const formulaKwgt = (codice: string) => `$wg("${SUPABASE_URL}/functions/v1/widget?formato=testo&c=${codice}", raw)$`;
