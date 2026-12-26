-- Notifiche push e widget. Le tabelle sono tutte private: dal client si passa solo dalle funzioni.

do $$ begin
  -- presenti su Supabase; il server di sviluppo mette al loro posto schemi finti
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then create extension if not exists pg_cron; end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net with schema extensions; end if;
end $$;

-- ---------------------------------------------------------------- tabelle

create table privato.iscrizioni_push (
  endpoint text primary key check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth text not null check (length(auth) between 20 and 30),
  uid uuid not null references auth.users (id) on delete cascade,
  viaggio text not null,
  persona text not null,
  dal timestamptz not null default now(),
  foreign key (viaggio, persona) references privato.persone
);
create index on privato.iscrizioni_push (viaggio, persona);

create table privato.notifiche (
  id uuid primary key default gen_random_uuid(),
  viaggio text not null references privato.viaggi,
  genere text not null check (genere in ('programma', 'cambio', 'prova')),
  chiave text not null default '',          -- programma: identificativo dell'attività
  quando timestamptz not null,
  titolo text not null,
  testo text not null,
  autori text[] not null default '{}',      -- cambio: chi ha toccato il programma (se è uno solo, a lui non arriva)
  solo text,                                -- prova: arriva solo a chi l'ha chiesta
  creata_il timestamptz not null default now()
);
create unique index on privato.notifiche (viaggio, chiave, quando) where genere = 'programma';
create index on privato.notifiche (quando);

/* La riga si scrive PRIMA di spedire: è ciò che garantisce un solo invio per persona, anche con due giri insieme */
create table privato.notifiche_inviate (
  notifica uuid not null references privato.notifiche on delete cascade,
  persona text not null,
  tentativi integer not null default 1,
  da_riprovare boolean not null default false,
  quando timestamptz not null default now(),
  primary key (notifica, persona)
);

create table privato.codici_widget (
  viaggio text not null,
  persona text not null,
  codice_hash bytea not null unique,        -- sha256 basta: il codice è casuale e lungo, non si indovina
  minuto timestamptz not null default now(),
  richieste integer not null default 0,
  primary key (viaggio, persona),
  foreign key (viaggio, persona) references privato.persone
);

create table privato.programma_widget (
  viaggio text primary key references privato.viaggi,
  prossime jsonb not null
);

alter table privato.iscrizioni_push enable row level security;
alter table privato.notifiche enable row level security;
alter table privato.notifiche_inviate enable row level security;
alter table privato.codici_widget enable row level security;
alter table privato.programma_widget enable row level security;

-- ---------------------------------------------------------------- utilità

/* "2026-12-29T19:45" senza fuso è ora italiana; con Z o +01:00 vale quello che dice */
create function privato.istante(p text) returns timestamptz
language plpgsql stable set search_path = '' as $$
begin
  if p ~ '(Z|[+-]\d\d(:?\d\d)?)$' and p ~ 'T|\d \d' then return p::timestamptz; end if;
  return p::timestamp at time zone 'Europe/Rome';
end $$;

/* L'indirizzo del progetto e il segreto delle funzioni stanno nel Vault. Se mancano o qualcosa va storto non si ferma niente. */
create or replace function privato.chiama_funzione(p_nome text) returns void
language plpgsql security definer set search_path = '' as $$
declare url text; segreto text;
begin
  select decrypted_secret into url from vault.decrypted_secrets where name = 'puglia_url';
  select decrypted_secret into segreto from vault.decrypted_secrets where name = 'puglia_segreto_funzioni';
  if url is null or segreto is null then return; end if;
  perform net.http_post(
    url := rtrim(url, '/') || '/functions/v1/' || p_nome,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segreto', segreto),
    body := '{}'::jsonb);
exception when others then
  raise warning 'chiama_funzione(%): %', p_nome, sqlerrm;
end $$;

create or replace function privato.prima_di_eliminare(v text) returns void
language plpgsql set search_path = '' as $$
begin
  delete from privato.notifiche where viaggio = v;
  delete from privato.iscrizioni_push where viaggio = v;
  delete from privato.codici_widget where viaggio = v;
  delete from privato.programma_widget where viaggio = v;
end $$;

/*
 * "Programma cambiato": una sola notifica per serie di modifiche. Parte dopo due minuti di quiete, al massimo dieci minuti dopo la prima.
 */
create or replace function privato.programma_cambiato(v text, io text) returns void
language plpgsql set search_path = '' as $$
declare n privato.notifiche; nomi text;
begin
  select * into n from privato.notifiche x
    where x.viaggio = v and x.genere = 'cambio' and x.creata_il > now() - interval '10 minutes'
      and not exists (select 1 from privato.notifiche_inviate i where i.notifica = x.id)
    order by x.creata_il desc limit 1 for update;
  if not found then
    insert into privato.notifiche (viaggio, genere, quando, titolo, testo) values (v, 'cambio', now(), 'Programma aggiornato', '') returning * into n;
  end if;
  if not io = any (n.autori) then n.autori := n.autori || io; end if;
  select string_agg(p.nome, ' e ' order by array_position(n.autori, p.persona)) into nomi
    from privato.persone p where p.viaggio = v and p.persona = any (n.autori);
  update privato.notifiche set
    autori = n.autori,
    quando = least(now() + interval '2 minutes', n.creata_il + interval '10 minutes'),
    testo = nomi || case when cardinality(n.autori) = 1 then ' ha' else ' hanno' end || ' cambiato il programma. Apri per vedere le novità.'
  where id = n.id;
end $$;

-- ---------------------------------------------------------------- dal client

create function public.iscrivi_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona();
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  insert into privato.iscrizioni_push (endpoint, p256dh, auth, uid, viaggio, persona)
    values (p_endpoint, p_p256dh, p_auth, auth.uid(), v, io)
    on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, uid = excluded.uid, viaggio = v, persona = io, dal = now();
end $$;

/* Conosce l'endpoint solo il dispositivo che lo ha: basta quello, più essere lo stesso utente */
create function public.cancella_push(p_endpoint text) returns void
language sql security definer set search_path = '' as
$$ delete from privato.iscrizioni_push where endpoint = p_endpoint and uid = (select auth.uid()) $$;

/* Uscendo si smette anche di ricevere */
create or replace function public.esci() returns void
language sql security definer set search_path = '' as $$
  delete from privato.iscrizioni_push where uid = (select auth.uid());
  delete from privato.membri where uid = (select auth.uid());
$$;

/* "superato": qualcuno ha cambiato il programma dopo la versione su cui è stato calcolato l'elenco */
create function privato.programma_superato(v text, p_versione bigint) returns boolean
language sql stable set search_path = '' as
$$ select exists (select 1 from public.record where viaggio = v and tipo = 'attivita' and versione > coalesce(p_versione, 0)) $$;

/*
 * Sostituisce gli avvisi del gruppo ancora da inviare. Un avviso è riconosciuto da attività e ora: se non cambiano resta lo stesso,
 * quindi richiamarla (anche da più telefoni) non fa ripartire ciò che è già arrivato.
 */
create function public.pianifica_notifiche(p_lista jsonb, p_versione bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio();
begin
  if v is null then perform privato.rifiuta('non_membro'); end if;
  if jsonb_typeof(p_lista) is distinct from 'array' or jsonb_array_length(p_lista) > 100 then perform privato.rifiuta('non_valido'); end if;
  perform 1 from privato.viaggi where id = v for update; -- in fila con le modifiche al programma
  if privato.programma_superato(v, p_versione) then return jsonb_build_object('esito', 'superato'); end if;

  delete from privato.notifiche n
    where n.viaggio = v and n.genere = 'programma' and n.quando > now()
      and not exists (select 1 from jsonb_to_recordset(p_lista) as x (attivita text, quando text)
                      where x.attivita = n.chiave and privato.istante(x.quando) = n.quando);
  insert into privato.notifiche (viaggio, genere, chiave, quando, titolo, testo)
    select distinct on (x.attivita, privato.istante(x.quando))
           v, 'programma', left(x.attivita, 150), privato.istante(x.quando), left(x.titolo, 120), left(coalesce(x.testo, ''), 300)
    from jsonb_to_recordset(p_lista) as x (attivita text, quando text, titolo text, testo text)
    where x.attivita is not null and x.titolo is not null and privato.istante(x.quando) > now()
    on conflict (viaggio, chiave, quando) where genere = 'programma' do update set titolo = excluded.titolo, testo = excluded.testo;
  return jsonb_build_object('esito', 'ok');
end $$;

create function public.notifica_di_prova() returns void
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona();
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  if not exists (select 1 from privato.iscrizioni_push where uid = auth.uid()) then
    perform privato.rifiuta('non_trovato', 'Prima attiva le notifiche su questo dispositivo');
  end if;
  -- toccare il pulsante dieci volte non ne manda dieci
  if not exists (select 1 from privato.notifiche where viaggio = v and genere = 'prova' and solo = io and creata_il > now() - interval '20 seconds') then
    insert into privato.notifiche (viaggio, genere, quando, titolo, testo, solo)
      values (v, 'prova', now(), 'Le notifiche funzionano', 'Ti avviseremo mezz''ora prima di ogni tappa.', io);
  end if;
  perform privato.chiama_funzione('invia-notifiche');
end $$;

create function public.crea_codice_widget() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v text := privato.mio_viaggio(); io text := privato.mia_persona();
  codice text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  insert into privato.codici_widget as c (viaggio, persona, codice_hash) values (v, io, extensions.digest(codice, 'sha256'))
    on conflict (viaggio, persona) do update set codice_hash = excluded.codice_hash, richieste = 0;
  return codice;
end $$;

create function public.revoca_codice_widget() returns void
language sql security definer set search_path = '' as
$$ delete from privato.codici_widget where viaggio = privato.mio_viaggio() and persona = privato.mia_persona() $$;

create function public.pubblica_widget(p_lista jsonb, p_versione bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio();
begin
  if v is null then perform privato.rifiuta('non_membro'); end if;
  if jsonb_typeof(p_lista) is distinct from 'array' or jsonb_array_length(p_lista) > 100 then perform privato.rifiuta('non_valido'); end if;
  perform 1 from privato.viaggi where id = v for update;
  if privato.programma_superato(v, p_versione) then return jsonb_build_object('esito', 'superato'); end if;
  insert into privato.programma_widget (viaggio, prossime)
    select v, coalesce(jsonb_agg(jsonb_build_object('titolo', left(x.titolo, 120), 'luogo', left(coalesce(x.luogo, ''), 120),
                                                    'inizio', privato.istante(x.inizio), 'fine', privato.istante(x.fine)) order by privato.istante(x.inizio)), '[]')
    from jsonb_to_recordset(p_lista) as x (titolo text, inizio text, fine text, luogo text)
    where x.titolo is not null and x.inizio is not null and x.fine is not null
    on conflict (viaggio) do update set prossime = excluded.prossime;
  return jsonb_build_object('esito', 'ok');
end $$;

-- ---------------------------------------------------------------- per le Edge Function (solo chiave segreta)

/* Prenota e restituisce ciò che va spedito adesso. Oltre un quarto d'ora di ritardo un avviso non serve più. */
create function public.prendi_notifiche() returns jsonb
language sql volatile security definer set search_path = '' as $$
  with prese as (
    insert into privato.notifiche_inviate as gia (notifica, persona)
      select n.id, p.persona
      from privato.notifiche n join privato.persone p on p.viaggio = n.viaggio
      where n.quando <= now() and n.quando > now() - interval '15 minutes'
        and (n.solo is null or n.solo = p.persona)
        and n.autori <> array[p.persona]
        and exists (select 1 from privato.iscrizioni_push i where i.viaggio = p.viaggio and i.persona = p.persona)
      on conflict (notifica, persona) do update set da_riprovare = false, tentativi = gia.tentativi + 1, quando = now()
        where gia.da_riprovare and gia.tentativi < 3
    returning notifica, persona
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'notifica', n.id, 'persona', x.persona, 'titolo', n.titolo, 'testo', n.testo,
    'genere', n.genere, 'attivita', nullif(n.chiave, ''),
    'iscrizioni', (select jsonb_agg(jsonb_build_object('endpoint', i.endpoint, 'p256dh', i.p256dh, 'auth', i.auth))
                   from privato.iscrizioni_push i where i.viaggio = n.viaggio and i.persona = x.persona))), '[]')
  from prese x join privato.notifiche n on n.id = x.notifica
$$;

/* p_morte: iscrizioni che non esistono più. p_fallite: [{notifica, persona}] mai partite per un guasto passeggero, da riprovare. */
create function public.esito_notifiche(p_morte text[], p_fallite jsonb) returns void
language sql security definer set search_path = '' as $$
  delete from privato.iscrizioni_push where endpoint = any (p_morte);
  update privato.notifiche_inviate i set da_riprovare = true
    from jsonb_to_recordset(p_fallite) as f (notifica uuid, persona text) where i.notifica = f.notifica and i.persona = f.persona;
$$;

/* Solo ciò che serve a mostrare il riquadro di una persona. I conti li fa la funzione con lo stesso codice dell'app. */
create function public.dati_widget(p_codice text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c privato.codici_widget; voci jsonb; sei boolean;
begin
  select * into c from privato.codici_widget where codice_hash = extensions.digest(coalesce(p_codice, ''), 'sha256') for update;
  if not found then return jsonb_build_object('esito', 'sconosciuto'); end if;
  if c.minuto = date_trunc('minute', now()) and c.richieste >= 20 then return jsonb_build_object('esito', 'troppe'); end if;
  update privato.codici_widget set minuto = date_trunc('minute', now()),
      richieste = case when c.minuto = date_trunc('minute', now()) then c.richieste + 1 else 1 end
    where viaggio = c.viaggio and persona = c.persona;

  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'tipo', r.tipo, 'dati', r.dati, 'eliminato', false, 'autore', r.autore, 'aggiornatoIl', r.aggiornato_il)), '[]')
    into voci from public.record r where r.viaggio = c.viaggio and r.tipo in ('spesa', 'rimborso') and not r.eliminato;
  sei := exists (select 1 from public.record r where r.viaggio = c.viaggio and r.tipo = 'impostazioni' and not r.eliminato and r.dati ->> 'scenario' = 'sei');
  return jsonb_build_object(
    'esito', 'ok', 'persona', c.persona, 'voci', voci,
    'persone', (select jsonb_agg(p.persona) from privato.persone p where p.viaggio = c.viaggio and (sei or not p.in_forse)),
    'prossime', coalesce((select w.prossime from privato.programma_widget w where w.viaggio = c.viaggio), '[]'));
end $$;

-- ---------------------------------------------------------------- ogni minuto

/* Chiama le funzioni solo se c'è qualcosa da fare: niente richieste a vuoto */
create function privato.giro() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from privato.notifiche n join privato.iscrizioni_push i on i.viaggio = n.viaggio
    left join privato.notifiche_inviate g on g.notifica = n.id and g.persona = i.persona
    where n.quando <= now() and n.quando > now() - interval '15 minutes' and (n.solo is null or n.solo = i.persona) and n.autori <> array[i.persona]
      and (g.notifica is null or (g.da_riprovare and g.tentativi < 3))
  ) then perform privato.chiama_funzione('invia-notifiche'); end if;
  if exists (select 1 from privato.file_da_cancellare) then perform privato.chiama_funzione('pulisci-file'); end if;
end $$;

do $$ begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('puglia-ogni-minuto', '* * * * *', 'select privato.giro()');
    -- pg_cron tiene un registro di ogni giro: si svuota ogni notte
    perform cron.schedule('puglia-pulizia', '15 3 * * *', $q$delete from cron.job_run_details where end_time < now() - interval '1 day'$q$);
  end if;
end $$;

-- ---------------------------------------------------------------- permessi

revoke execute on all functions in schema privato from public, anon, authenticated;
grant execute on function
  privato.mio_viaggio(), privato.mia_persona(), privato.situazione(), privato.documenti_nascosti(bigint), privato.riga(public.record),
  privato.file_mio(text), privato.file_di_gruppo(text)
to authenticated;

revoke execute on function
  public.iscrivi_push(text, text, text), public.cancella_push(text), public.pianifica_notifiche(jsonb, bigint), public.notifica_di_prova(),
  public.crea_codice_widget(), public.revoca_codice_widget(), public.pubblica_widget(jsonb, bigint),
  public.prendi_notifiche(), public.esito_notifiche(text[], jsonb), public.dati_widget(text), public.esci()
from public, anon, authenticated;
grant execute on function
  public.iscrivi_push(text, text, text), public.cancella_push(text), public.pianifica_notifiche(jsonb, bigint), public.notifica_di_prova(),
  public.crea_codice_widget(), public.revoca_codice_widget(), public.pubblica_widget(jsonb, bigint), public.esci()
to authenticated;
grant execute on function public.prendi_notifiche(), public.esito_notifiche(text[], jsonb), public.dati_widget(text) to service_role;
