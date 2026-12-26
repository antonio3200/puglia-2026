// Spedisce gli avvisi arrivati a scadenza. Il database li "prenota" prima di darli: due chiamate insieme non mandano doppioni.
import { type Ambiente, autorizzata, json, rpc } from '../_shared/ambiente.ts';
import { type Iscrizione, spedisci } from '../_shared/webpush.ts';

interface DaInviare { notifica: string; persona: string; titolo: string; testo: string; genere: 'programma' | 'cambio' | 'prova'; attivita: string | null; iscrizioni: Iscrizione[] }

export async function gestisci(req: Request, a: Ambiente): Promise<Response> {
  if (req.method !== 'POST' || !(await autorizzata(req, a))) return json({ errore: 'non autorizzata' }, 401);
  if (!a.vapidPubblica || !a.vapidPrivata || !a.vapidContatto) return json({ errore: 'chiavi VAPID mancanti' }, 500);
  const vapid = { pubblica: a.vapidPubblica, privata: a.vapidPrivata, contatto: a.vapidContatto };

  const lista = await rpc<DaInviare[]>(a, 'prendi_notifiche');
  const morte: string[] = [], fallite: { notifica: string; persona: string }[] = [];
  let inviate = 0;
  await Promise.all(lista.map(async (n) => {
    // stessa etichetta: sul telefono la nuova prende il posto della vecchia
    const etichetta = n.genere === 'programma' ? `attivita-${n.attivita}` : n.genere;
    const messaggio = JSON.stringify({ titolo: n.titolo, testo: n.testo, etichetta, attivita: n.attivita });
    const esiti = await Promise.all((n.iscrizioni ?? []).map(async (i) => {
      const e = await spedisci(i, messaggio, vapid, { durata: 1800, ...(n.genere === 'cambio' ? { argomento: 'programma-cambiato' } : {}) }, a.fetch);
      if (e === 'morta') morte.push(i.endpoint);
      return e;
    }));
    if (esiti.includes('ok')) inviate++;
    else if (esiti.includes('guasto')) fallite.push({ notifica: n.notifica, persona: n.persona });
  }));
  if (morte.length || fallite.length) await rpc(a, 'esito_notifiche', { p_morte: morte, p_fallite: fallite });
  return json({ inviate, scadute: morte.length, fallite: fallite.length });
}
