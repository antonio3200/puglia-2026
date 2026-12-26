import type { PGlite } from '@electric-sql/pglite';

export interface ServerDiProva {
  url: string;
  chiave: string;
  codice: string;
  /** fa le veci della chiave segreta del progetto: solo per i test */
  chiaveSegreta: string;
  segreto: string;
  pg: PGlite;
  azzera(): Promise<void>;
  /** aspetta che le funzioni chiamate dal database abbiano finito */
  quiete(): Promise<void>;
  chiudi(): Promise<void>;
}
export function avviaServer(opzioni?: { porta?: number; codice?: string; durataToken?: number; ambiente?: object; silenzioso?: boolean }): Promise<ServerDiProva>;
