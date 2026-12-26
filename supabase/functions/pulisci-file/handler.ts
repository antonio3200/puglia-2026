// Dopo "elimina tutto" i file vanno tolti con l'API dello storage: cancellare le righe dal database non basta.
import { type Ambiente, autorizzata, intestazioni, json, rpc } from '../_shared/ambiente.ts';

export async function gestisci(req: Request, a: Ambiente): Promise<Response> {
  if (req.method !== 'POST' || !(await autorizzata(req, a))) return json({ errore: 'non autorizzata' }, 401);
  let tolti = 0;
  for (let giro = 0; giro < 20; giro++) {
    const percorsi = await rpc<string[]>(a, 'file_da_cancellare');
    if (percorsi.length === 0) break;
    const r = await a.fetch(`${a.url}/storage/v1/object/documenti`, { method: 'DELETE', headers: intestazioni(a), body: JSON.stringify({ prefixes: percorsi }) });
    await r.body?.cancel();
    if (!r.ok) return json({ errore: `storage: stato ${r.status}` }, 502); // restano in elenco, si riprova tra un minuto
    await rpc(a, 'file_cancellati', { p_percorsi: percorsi });
    tolti += percorsi.length;
  }
  return json({ tolti });
}
