// Gli accessi che devono fallire.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PDF, avviaServer, chiamate, documento, randomUUID, spesa, type Server } from './aiuti';

let s: Server;
let c: ReturnType<typeof chiamate>;
beforeAll(async () => { s = await avviaServer({ porta: 0, silenzioso: true }); c = chiamate(s); }, 60_000);
afterAll(() => s.chiudi());
beforeEach(() => s.azzera());

const FUNZIONI_APP = ['applica', 'cambiamenti', 'storico', 'persone_libere', 'entra', 'esci', 'elimina_tutto', 'iscrivi_push', 'cancella_push',
  'pianifica_notifiche', 'notifica_di_prova', 'crea_codice_widget', 'revoca_codice_widget', 'pubblica_widget', 'banda', 'riscatta_parte', 'consegna_parte', 'suono_banda', 'telefono_pronto'];
const FUNZIONI_SERVIZIO = ['file_da_cancellare', 'file_cancellati', 'prendi_notifiche', 'esito_notifiche', 'dati_widget'];

describe('permessi, letti dal catalogo del database', () => {
  it('ogni tabella ha le regole per riga attive', async () => {
    const { rows } = await s.pg.query<{ t: string }>(`select n.nspname || '.' || c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'privato') and c.relkind = 'r' and not c.relrowsecurity`);
    expect(rows).toEqual([]);
  });
  it('chi non ha un accesso non può eseguire né leggere niente; chi lo ha, solo le funzioni previste', async () => {
    const puo = async (ruolo: string) => (await s.pg.query<{ f: string }>(`select p.proname as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname not like 'pg\\_%' and has_function_privilege($1, p.oid, 'execute') and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') order by 1`, [ruolo])).rows.map((r) => r.f);
    expect(await puo('anon')).toEqual([]);
    expect(await puo('authenticated')).toEqual([...FUNZIONI_APP].sort());
    const { rows } = await s.pg.query(`select grantee, table_schema, table_name, privilege_type from information_schema.role_table_grants
      where table_schema in ('public', 'privato') and grantee in ('anon', 'authenticated', 'PUBLIC') order by table_name`);
    expect(rows).toEqual(['operazioni', 'record'].map((t) => ({ grantee: 'authenticated', table_schema: 'public', table_name: t, privilege_type: 'SELECT' })));
  });
  it('dello schema privato si possono eseguire solo le funzioni che servono alle regole', async () => {
    const { rows } = await s.pg.query<{ f: string }>(`select p.proname as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'privato' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')) order by 1`);
    expect(rows.map((r) => r.f)).toEqual(['documenti_nascosti', 'file_di_gruppo', 'file_mio', 'mia_persona', 'mio_viaggio', 'riga', 'situazione']);
  });
  it('le funzioni con i permessi del proprietario hanno un percorso di ricerca fisso', async () => {
    const { rows } = await s.pg.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'privato') and p.prosecdef and not coalesce(p.proconfig::text like '%search_path=%', false)`);
    expect(rows).toEqual([]);
  });
});

describe('senza accesso, o con un accesso ma senza codice', () => {
  it('con la sola chiave pubblica: tutto negato', async () => {
    const { token } = await c.membro('antonio');
    await c.applica(token, 'spesa', 's1', spesa());
    for (const t of ['record', 'operazioni']) expect((await c.leggi(undefined, `${t}?select=*`)).stato).toBe(401);
    expect((await c.applica(undefined, 'spesa', 's2', spesa())).stato).toBe(401);
    for (const f of ['cambiamenti', 'storico', 'esci', ...FUNZIONI_SERVIZIO.filter((x) => x === 'prendi_notifiche' || x === 'file_da_cancellare')]) expect([f, (await c.rpc(undefined, f)).stato]).toEqual([f, 401]);
    expect((await c.rpc(undefined, 'entra', { p_codice: s.codice, p_persona: 'giulio' })).stato).toBe(401);
    expect((await c.carica(undefined, `puglia-2026/antonio/${randomUUID()}`)).stato).toBe(403);
  });
  it('un accesso anonimo senza codice non vede e non scrive niente', async () => {
    const { token } = await c.membro('antonio');
    await c.applica(token, 'spesa', 's1', spesa());
    const estraneo = await c.straniero();
    for (const t of ['record', 'operazioni']) expect(await c.leggi(estraneo, `${t}?select=*`)).toEqual({ stato: 200, corpo: [] });
    expect((await c.applica(estraneo, 'spesa', 's2', spesa())).corpo).toMatchObject({ hint: 'non_membro' });
    expect((await c.rpc(estraneo, 'cambiamenti')).corpo).toEqual({ esito: 'non_membro', epoca: expect.any(Number) });
    expect((await c.rpc(estraneo, 'storico')).corpo).toEqual([]);
    for (const f of ['crea_codice_widget', 'notifica_di_prova']) expect((await c.rpc(estraneo, f)).corpo).toMatchObject({ hint: 'non_membro' });
    expect((await c.rpc(estraneo, 'elimina_tutto', { p_codice: s.codice })).corpo).toMatchObject({ hint: 'non_membro' });
    expect((await c.carica(estraneo, `puglia-2026/antonio/${randomUUID()}`)).stato).toBe(403);
    expect((await c.leggi(token, 'record?select=id')).corpo).toEqual([{ id: 's1' }]);
  });
  it('si entra col nome, anche due volte; nome inventato o nessun accesso no', async () => {
    const t = await c.straniero();
    expect((await c.rpc(t, 'cambiamenti')).corpo.esito).toBe('non_membro');
    expect((await c.rpc(t, 'entra', { p_codice: '', p_persona: 'pippo' })).corpo).toMatchObject({ hint: 'non_valido' });
    await c.membro('antonio');
    const r = (await c.rpc(t, 'entra', { p_codice: '', p_persona: 'antonio' })).corpo;
    expect(r.esito).toBe('ok');
    expect(r).not.toHaveProperty('codice_personale');
  });
  it('eliminare tutto chiede ancora il codice, e cambiare telefono non aggira il limite', async () => {
    const { token } = await c.membro('antonio');
    for (const p of ['SBAGLIATO', '', '%', 'x'.repeat(5000)]) expect((await c.rpc(token, 'elimina_tutto', { p_codice: p })).corpo).toEqual({ esito: 'codice_errato' });
    await s.pg.exec("insert into privato.tentativi (uid) select gen_random_uuid() from generate_series(1, 200)");
    expect((await c.rpc((await c.membro('giulio')).token, 'elimina_tutto', { p_codice: s.codice })).corpo).toEqual({ esito: 'troppi_tentativi' });
  });
  it('un token contraffatto non passa', async () => {
    const { token } = await c.membro('antonio');
    const [a, b, f] = token.split('.');
    const altro = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(b!, 'base64url').toString()), sub: randomUUID() })).toString('base64url');
    expect((await c.rpc(`${a}.${altro}.${f}`, 'cambiamenti')).stato).toBe(401);
  });
});

describe('dentro il gruppo, ma non dappertutto', () => {
  it('niente scritture dirette, nemmeno per i membri', async () => {
    const { token } = await c.membro('antonio');
    await c.applica(token, 'spesa', 's1', spesa());
    const riga = { viaggio: 'puglia-2026', tipo: 'spesa', id: 'x', dati: {}, eliminato: false, autore: 'giulio', creato_il: new Date(), aggiornato_il: new Date(), versione: 99 };
    expect((await c.manda('/rest/v1/record', { token, corpo: riga })).stato).toBe(403);
    for (const t of ['record', 'operazioni']) for (const metodo of ['PATCH', 'DELETE']) expect((await c.manda(`/rest/v1/${t}`, { token, metodo })).stato).toBe(403);
    for (const f of FUNZIONI_SERVIZIO.filter((x) => x === 'prendi_notifiche' || x === 'file_da_cancellare')) expect((await c.rpc(token, f)).stato).toBe(403);
    expect((await c.rpc(token, 'dati_widget', { p_codice: 'x' })).stato).toBe(403);
    for (const t of ['persone', 'membri', 'viaggi', 'iscrizioni_push', 'codici_widget', 'notifiche', 'tentativi']) {
      await expect(s.pg.transaction(async (tx) => { await tx.exec('set local role authenticated'); await tx.query(`select * from privato.${t}`); })).rejects.toThrow(/permission denied/);
    }
  });

  it('documento privato altrui: né scheda, né storico, né novità, né file', async () => {
    const a = (await c.membro('antonio')).token, v = (await c.membro('valentina')).token;
    const id = randomUUID(), nome = `puglia-2026/antonio/${id}`;
    expect((await c.carica(a, nome)).stato).toBe(200);
    expect((await c.applica(a, 'documento', id, documento('antonio', id))).stato).toBe(200);
    await c.applica(a, 'documento', id, { titolo: 'Carta nuova' }, 'modifica');
    expect((await c.leggi(a, 'record?select=id')).corpo).toHaveLength(1);
    expect((await c.leggi(a, 'operazioni?select=op_id')).corpo).toHaveLength(2);

    const visto = [
      await c.leggi(v, 'record?select=*'), await c.leggi(v, `record?id=eq.${id}`), await c.leggi(v, 'operazioni?select=*'),
      await c.rpc(v, 'cambiamenti'), await c.rpc(v, 'storico'), await c.scarica(v, nome),
    ];
    expect(JSON.stringify(visto)).not.toMatch(new RegExp(`${id}|SEGRETO|Carta|finto`));
    expect(visto[5]!.stato).toBe(404);
    expect((await c.scarica(a, nome)).corpo).toContain('%PDF');
    // né modificarlo, eliminarlo o annullarne le modifiche
    const [op] = (await c.leggi(a, 'operazioni?select=op_id&order=versione.desc')).corpo;
    for (const r of [await c.applica(v, 'documento', id, { visibilita: 'gruppo' }, 'modifica'), await c.applica(v, 'documento', id, {}, 'elimina'),
      await c.applica(v, 'documento', id, { op: op.op_id }, 'annulla')]) expect(r.corpo).toMatchObject({ hint: 'non_permesso' });
  });

  it('documento prima privato e poi condiviso: si vede il documento, non lo storico di quando era privato', async () => {
    const a = (await c.membro('antonio')).token, v = (await c.membro('valentina')).token;
    const id = randomUUID();
    await c.applica(a, 'documento', id, documento('antonio', id));
    await c.applica(a, 'documento', id, { testoQr: null, titolo: 'Grotte' }, 'modifica');
    await c.applica(a, 'documento', id, { visibilita: 'gruppo' }, 'modifica');
    await c.applica(a, 'documento', id, { titolo: 'Grotte di Castellana' }, 'modifica');
    expect((await c.leggi(v, 'record?select=dati')).corpo[0].dati.titolo).toBe('Grotte di Castellana');
    const storico = (await c.rpc(v, 'storico')).corpo;
    expect(storico).toHaveLength(1);
    expect(JSON.stringify(storico)).not.toContain('SEGRETO');
    expect((await c.rpc(a, 'storico')).corpo).toHaveLength(4);
  });

  it('documento di gruppo: tutti lo aprono, solo chi lo ha caricato lo cambia; eliminato, il file non si apre più', async () => {
    const a = (await c.membro('antonio')).token, v = (await c.membro('valentina')).token;
    const id = randomUUID(), nome = `puglia-2026/antonio/${id}`;
    await c.carica(a, nome);
    await c.applica(a, 'documento', id, documento('antonio', id, { visibilita: 'gruppo' }));
    expect((await c.scarica(v, nome)).stato).toBe(200);
    expect((await c.applica(v, 'documento', id, { visibilita: 'privato' }, 'modifica')).corpo).toMatchObject({ hint: 'non_permesso' });
    await c.applica(a, 'documento', id, {}, 'elimina');
    expect((await c.scarica(v, nome)).stato).toBe(404);
  });

  it('file: solo nella propria cartella, mai sostituiti, solo immagini e PDF, massimo 10 MB', async () => {
    const a = (await c.membro('antonio')).token;
    const id = randomUUID();
    for (const nome of [`puglia-2026/valentina/${id}`, `altro/antonio/${id}`, id, `puglia-2026/antonio/x/${id}`, `puglia-2026/antonio/../valentina/${id}`, 'puglia-2026/antonio/']) {
      expect([nome, (await c.carica(a, encodeURIComponent(nome))).stato]).toEqual([nome, 403]);
    }
    expect((await c.carica(a, `puglia-2026/antonio/${id}`)).stato).toBe(200);
    expect((await c.carica(a, `puglia-2026/antonio/${id}`)).stato).toBe(409);
    expect((await c.carica(a, `puglia-2026/antonio/${randomUUID()}`, PDF, 'text/html')).stato).toBe(415);
    expect((await c.carica(a, `puglia-2026/antonio/${randomUUID()}`, new Uint8Array(10485761))).stato).toBe(413);
  });

  it('non ci si può spacciare per un altro', async () => {
    const v = (await c.membro('valentina')).token;
    const id = randomUUID();
    for (const r of [
      await c.applica(v, 'voto', 'cena:antonio', { attivita: 'cena', persona: 'antonio', luogo: 'x' }),
      await c.applica(v, 'voto', 'cena:antonio', { attivita: 'cena', persona: 'valentina', luogo: 'x' }),
      await c.applica(v, 'profilo', 'antonio', { telefono: '1' }),
      await c.applica(v, 'documento', id, documento('antonio', id)),
    ]) expect(r.corpo).toMatchObject({ hint: 'non_permesso' });
    // "autore" nei campi è solo un dato qualsiasi: chi ha scritto lo decide la sessione
    await c.applica(v, 'voceSpesa', 'pane', { testo: 'Pane', preso: false, autore: 'antonio' });
    expect((await c.leggi(v, 'record?select=autore')).corpo).toEqual([{ autore: 'valentina' }]);
    expect((await c.leggi(v, 'operazioni?select=autore')).corpo).toEqual([{ autore: 'valentina' }]);
  });

  it("l'identificativo di un'operazione altrui non si può riusare", async () => {
    const a = (await c.membro('antonio')).token, v = (await c.membro('valentina')).token;
    const op = randomUUID();
    await c.applica(a, 'spesa', 's1', spesa(), 'crea', op);
    expect((await c.applica(v, 'spesa', 's1', spesa(), 'crea', op)).corpo).toMatchObject({ hint: 'non_valido' });
    expect((await c.applica(a, 'spesa', 's9', spesa(), 'crea', op)).corpo).toMatchObject({ hint: 'non_valido' });
    expect((await c.applica(a, 'spesa', 's1', spesa({ titolo: 'altro' }), 'crea', op)).corpo.dati.titolo).toBe('Cena');
  });

  it('uscito, o con il nome liberato: subito fuori, anche con il token ancora valido', async () => {
    const a = (await c.membro('antonio')).token, g = (await c.membro('giulio')).token;
    const id = randomUUID();
    await c.carica(g, `puglia-2026/giulio/${id}`);
    await c.applica(g, 'documento', id, documento('giulio', id));
    await c.rpc(a, 'esci');
    expect((await c.applica(a, 'spesa', 's1', spesa())).corpo).toMatchObject({ hint: 'non_membro' });
    await s.pg.query("select privato.libera_nome('giulio', true)");
    expect((await c.leggi(g, 'record?select=*')).corpo).toEqual([]);
    expect((await c.scarica(g, `puglia-2026/giulio/${id}`)).stato).toBe(404);
    // chi prende il nome dopo non trova i documenti privati di prima
    const nuovo = (await c.membro('giulio')).token;
    expect((await c.leggi(nuovo, 'record?select=*')).corpo).toEqual([]);
    expect((await c.rpc(nuovo, 'storico')).corpo).toEqual([]);
  });
});
