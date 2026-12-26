import { randomUUID } from 'node:crypto';
import { avviaServer } from '../dev-server.mjs';

export type Server = Awaited<ReturnType<typeof avviaServer>>;
export interface Risposta { stato: number; corpo: any }

/** Chiamate nude, senza la nostra app di mezzo: quello che farebbe chi prova a entrare con curl e la chiave pubblica. */
export function chiamate(s: Server) {
  const manda = async (percorso: string, opz: { metodo?: string; token?: string; corpo?: unknown; byte?: Uint8Array; tipo?: string } = {}): Promise<Risposta> => {
    const r = await fetch(s.url + percorso, {
      method: opz.metodo ?? 'POST',
      headers: { apikey: s.chiave, Authorization: `Bearer ${opz.token ?? s.chiave}`, 'Content-Type': opz.tipo ?? 'application/json' },
      ...(opz.byte ? { body: opz.byte as BodyInit } : opz.corpo !== undefined ? { body: JSON.stringify(opz.corpo) } : {}),
    });
    const t = await r.text();
    let corpo: unknown = t;
    try { corpo = t ? JSON.parse(t) : null; } catch { /* file */ }
    const interno = Number((corpo as { statusCode?: string } | null)?.statusCode);
    return { stato: interno || r.status, corpo };
  };
  const rpc = (token: string | undefined, nome: string, corpo: Record<string, unknown> = {}) => manda(`/rest/v1/rpc/${nome}`, { token, corpo });
  const straniero = async () => (await manda('/auth/v1/signup', { corpo: {} })).corpo.access_token as string;
  const membro = async (persona: string, codice_personale: string | null = null) => {
    const token = await straniero();
    const r = await rpc(token, 'entra', { p_codice: s.codice, p_persona: persona, p_codice_personale: codice_personale });
    if (r.corpo?.esito !== 'ok') throw new Error(`ingresso di ${persona}: ${JSON.stringify(r)}`);
    return { token, codice: r.corpo.codice_personale as string };
  };
  const applica = (token: string | undefined, tipo: string, id: string, campi: object, azione = 'crea', op = randomUUID() as string) =>
    rpc(token, 'applica', { p_op_id: op, p_tipo: tipo, p_id: id, p_campi: campi, p_azione: azione });
  const leggi = (token: string | undefined, percorso: string) => manda(`/rest/v1/${percorso}`, { metodo: 'GET', token });
  const carica = (token: string | undefined, nome: string, byte: Uint8Array = PDF, tipo = 'application/pdf') => manda(`/storage/v1/object/documenti/${nome}`, { token, byte, tipo });
  const scarica = (token: string | undefined, nome: string) => manda(`/storage/v1/object/documenti/${nome}`, { metodo: 'GET', token });
  return { manda, rpc, straniero, membro, applica, leggi, carica, scarica };
}
export const PDF = new TextEncoder().encode('%PDF-1.4 finto');
export const CINQUE = ['antonio', 'valentina', 'filippo', 'giulio', 'raffaella'];
export const spesa = (campi: object = {}) => ({ titolo: 'Cena', centesimi: 5000, categoria: 'cibo', pagatoDa: 'antonio', divisione: 'uguale', partecipanti: CINQUE, data: '2026-12-29', ...campi });
export const documento = (persona: string, id: string, campi: object = {}) =>
  ({ titolo: 'Carta', persona, visibilita: 'privato', mime: 'application/pdf', byte: 14, percorso: `puglia-2026/${persona}/${id}`, testoQr: 'QR-SEGRETO', ...campi });
export { avviaServer, randomUUID };
