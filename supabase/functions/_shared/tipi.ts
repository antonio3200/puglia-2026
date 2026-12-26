// COPIA di src/tipi.ts: non modificare qui, eseguire "node supabase/copia-condivisi.mjs"
// Tipi condivisi. Li cambia solo il capo progetto.

export type PersonaId = 'antonio' | 'valentina' | 'filippo' | 'giulio' | 'raffaella' | 'fabiana';
export type Scenario = 'cinque' | 'sei';
export type DataISO = string; // "2026-12-29"
export type Ora = string; // "HH:MM"; dopo mezzanotte si continua: 01:00 della notte = "25:00"
export type Stato = 'verificato' | 'da confermare';

// ---------- Contenuti (src/dati/viaggio.json, sola lettura, pubblici) ----------

export interface Persona { id: PersonaId; nome: string; inForse?: boolean }

export interface OrarioGiorno {
  fasce: [Ora, Ora][]; // vuoto = chiuso
  stato: Stato;
  nota?: string;
}

export type TipoLuogo =
  | 'ristorante' | 'colazione' | 'panificio' | 'pizzeria' | 'monumento' | 'borgo'
  | 'evento' | 'parcheggio' | 'casa' | 'farmacia' | 'distributore' | 'sanita' | 'spesa' | 'altro';

export interface Luogo {
  id: string;
  nome: string;
  tipo: TipoLuogo;
  citta: string;
  indirizzo?: string;
  lat: number;
  lon: number;
  mappe: string; // link a Google Maps (ricerca per nome e indirizzo)
  telefono?: string; // solo numeri pubblici di attività commerciali
  sito?: string;
  orari: Partial<Record<DataISO, OrarioGiorno>>; // 2026-12-29, -30, -31
  prezzo?: string; // "20-30 € a persona"
  prezzoStima?: number; // euro interi a persona, per il budget previsto
  piatti?: string[];
  descrizione?: string; // 1-2 frasi
  prenotazione: 'obbligatoria' | 'consigliata' | 'non serve' | 'da confermare';
  fonte: string; // URL
  verificatoIl: DataISO;
  stato: Stato;
  attenzione?: string; // fonti in contraddizione, avvisi
}

export type IllustrazioneId =
  | 'strada' | 'barletta' | 'trani' | 'bari' | 'casa' | 'polignano' | 'alberobello'
  | 'locorotondo' | 'bari-vecchia' | 'tavola' | 'colazione' | 'panzerotto' | 'focaccia'
  | 'monopoli' | 'castel-del-monte' | 'grotte' | 'torre-a-mare';

export type TipoAttivita = 'spostamento' | 'visita' | 'pasto' | 'evento' | 'casa' | 'serata';

export interface Attivita {
  id: string;
  giorno: DataISO;
  inizio: Ora;
  durata: number; // minuti
  titolo: string;
  tipo: TipoAttivita;
  luogo?: string; // id del luogo principale
  alternative: string[]; // id di luoghi sostitutivi
  descrizione: string;
  consigli?: string[];
  fissa?: boolean; // Fiore e Cosimo
  illustrazione: IllustrazioneId;
  spostamento?: { da: string; a: string; km: number; minuti: number; pedaggio?: number; stato: Stato; fonte?: string }; // solo per tipo "spostamento"
  prenotare?: { entro: DataISO; priorita: 1 | 2 | 3; nota?: string };
}

/** Attività intera sostituibile (es. Castel del Monte al posto di Barletta) */
export interface PianoB {
  id: string;
  giorno: DataISO;
  sostituisce: string; // id attività
  titolo: string;
  luogo?: string;
  descrizione: string;
  durata: number;
  illustrazione: IllustrazioneId;
  perche: string;
}

export interface Giorno { data: DataISO; titolo: string; sottotitolo: string; illustrazione: IllustrazioneId; alba: Ora; tramonto: Ora; serataInCasa: { titolo: string; idee: string[]; spesa: string[] } }

export interface InfoUtile { id: string; categoria: 'emergenza' | 'sanita' | 'farmacia' | 'parcheggio' | 'ztl' | 'carburante' | 'vestiti'; titolo: string; testo: string; telefono?: string; link?: string; fonte: string; stato: Stato; citta?: string }

export interface VoceBudget { id: string; categoria: CategoriaSpesa; titolo: string; perPersona?: number; perAuto?: number; fisso?: number; nota?: string; stato: Stato } // euro

export interface Viaggio {
  id: string;
  titolo: string;
  fuso: 'Europe/Rome';
  persone: Persona[];
  giorni: Giorno[];
  luoghi: Luogo[];
  attivita: Attivita[];
  pianiB: PianoB[];
  info: InfoUtile[];
  budget: VoceBudget[];
  carburante: { kmTotali: number; prezzoBenzina: number; prezzoDiesel: number; prezzoGpl?: number; fonte: string; stato: Stato };
  bagagliConsigliati: { comune: string[]; personale: string[] };
}

// ---------- Dati condivisi (database, privati) ----------

export type CategoriaSpesa = 'casa' | 'cibo' | 'carburante' | 'pedaggi' | 'parcheggi' | 'ingressi' | 'spesa' | 'altro';

/** Importi SEMPRE in centesimi interi */
export interface Spesa {
  titolo: string;
  centesimi: number;
  categoria: CategoriaSpesa;
  pagatoDa: PersonaId;
  /** uguale: diviso tra "partecipanti". personalizzata: "quote" in centesimi, somma = centesimi */
  divisione: 'uguale' | 'personalizzata';
  partecipanti: PersonaId[];
  quote?: Partial<Record<PersonaId, number>>;
  data: DataISO;
  auto?: 'a' | 'b';
  scontrino?: string; // id di un documento
  nota?: string;
}
export interface Rimborso { da: PersonaId; a: PersonaId; centesimi: number; data: DataISO }

/** Modifica a un'attività base (stesso id) oppure attività nuova (aggiunta: true) */
export interface ModificaAttivita {
  giorno?: DataISO; inizio?: Ora; durata?: number; titolo?: string; descrizione?: string; luogo?: string;
  tipo?: TipoAttivita; illustrazione?: IllustrazioneId; saltata?: boolean; aggiunta?: boolean; nota?: string;
}
export interface Voto { attivita: string; persona: PersonaId; luogo: string }
export interface Prenotazione { attivita?: string; luogo?: string; titolo: string; stato: 'da fare' | 'prenotato' | 'pieno'; chi?: PersonaId; persone?: number; entro?: DataISO; ora?: Ora; nota?: string }
export interface Bagaglio { testo: string; di: PersonaId | 'comune'; fatto: boolean; portaChi?: PersonaId }
export interface VoceSpesa { testo: string; preso: boolean; chi?: PersonaId }
export interface Casa { nome?: string; indirizzo?: string; accesso?: string; wifiNome?: string; wifiPassword?: string; checkin?: Ora; checkout?: Ora; regole?: string; telefonoHost?: string; link?: string }
export interface Impostazioni { scenario?: Scenario; equipaggi?: { a: PersonaId[]; b: PersonaId[] }; auto?: { a?: { nome?: string; consumo?: number; alimentazione?: 'benzina' | 'diesel' | 'gpl' }; b?: { nome?: string; consumo?: number; alimentazione?: 'benzina' | 'diesel' | 'gpl' } }; budgetPrevisto?: number }
export interface Profilo { telefono?: string }
export interface Documento { titolo: string; persona: PersonaId; visibilita: 'privato' | 'gruppo'; mime: string; byte: number; percorso: string; testoQr?: string; perSpesa?: boolean }

export interface MappaTipi {
  attivita: ModificaAttivita;
  spesa: Spesa;
  rimborso: Rimborso;
  voto: Voto; // id = `${attivita}:${persona}`
  prenotazione: Prenotazione;
  bagaglio: Bagaglio;
  voceSpesa: VoceSpesa;
  casa: Casa; // id = "casa"
  impostazioni: Impostazioni; // id = "impostazioni"
  profilo: Profilo; // id = persona
  documento: Documento;
}
export type TipoRecord = keyof MappaTipi;

export interface Rec<T extends TipoRecord = TipoRecord> {
  id: string;
  tipo: T;
  dati: MappaTipi[T];
  eliminato: boolean;
  autore: PersonaId;
  aggiornatoIl: string; // ISO
  inAttesa?: boolean; // modifica locale non ancora inviata
}

export interface VoceStorico { op: string; tipo: TipoRecord; id: string; autore: PersonaId; quando: string; azione: 'creato' | 'modificato' | 'eliminato' | 'ripristinato'; campi: string[]; annullata?: boolean }
