// Errori con un codice stabile per l'interfaccia e un messaggio già leggibile da chi usa l'app.

const MESSAGGI = {
  non_entrato: 'Prima entra nel viaggio',
  codice_errato: 'Questo link non è valido: fattelo rimandare',
  troppi_tentativi: 'Troppi tentativi: riprova tra qualche minuto',
  nome_occupato: 'Questo nome è già in uso: serve il codice personale mostrato sul primo dispositivo',
  codice_personale_errato: 'Codice personale sbagliato',
  rete: 'Serve la connessione: riprova quando torna la rete',
  non_membro: "L'accesso di questo dispositivo non è più valido: entra di nuovo con il codice",
  non_valido: 'I dati non sono validi',
  non_permesso: 'Questa voce può cambiarla solo il suo proprietario',
  non_trovato: 'Voce non trovata',
  modificata_dopo: 'Nel frattempo è stata modificata di nuovo: annulla prima la modifica più recente',
  gia_annullata: 'Questa modifica è già stata annullata',
  file_troppo_grande: 'Il file supera i 10 MB',
  file_non_ammesso: 'Si possono caricare solo immagini e PDF',
  spazio: "Sul telefono non c'è abbastanza spazio",
  modifiche_in_attesa: 'Ci sono modifiche non ancora inviate: aspetta la rete prima di uscire',
  non_disponibile: 'Funzione disponibile solo con i dati condivisi',
  server: 'Il server ha risposto in modo inatteso: riprova tra poco',
} as const;

export type CodiceErrore = keyof typeof MESSAGGI;

export class ErroreStore extends Error {
  readonly codice: CodiceErrore;
  constructor(codice: CodiceErrore, messaggio?: string) {
    super(messaggio ?? MESSAGGI[codice]);
    this.name = 'ErroreStore';
    this.codice = codice;
  }
}
export const codiceNoto = (c: unknown): c is CodiceErrore => typeof c === 'string' && Object.hasOwn(MESSAGGI, c);
