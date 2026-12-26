-- Puglia in viaggio: tabelle, accesso, modifiche.
--
-- Regole di fondo:
-- 1. Dal client si legge "record" e "operazioni" filtrate riga per riga, e si scrive solo con le funzioni.
-- 2. Tutto ciò che è segreto (codici, iscrizioni, membri) sta nello schema "privato", che l'API non espone.
--    Non aggiungerlo mai agli "Exposed schemas" del progetto.
-- 3. Chi scrive lo decide la sessione (auth.uid), mai un parametro.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema privato;
revoke all on schema privato from public;
grant usage on schema privato to authenticated, service_role;

-- ---------------------------------------------------------------- tabelle private

create table privato.viaggi (
  id text primary key,
  codice_hash text,                         -- bcrypt; null: non entra nessuno
  epoca integer not null default 1,         -- cresce quando si cancella tutto: i telefoni capiscono di svuotarsi
  ultima_versione bigint not null default 0 -- contatore delle modifiche, protetto dal blocco della riga
);

create table privato.persone (
  viaggio text not null references privato.viaggi,
  persona text not null,
  nome text not null,
  in_forse boolean not null default false,  -- conta solo nello scenario da sei
  codice_hash text,                         -- codice personale (bcrypt); null: nome libero
  primary key (viaggio, persona)
);

-- un dispositivo (utente anonimo di Supabase) corrisponde a una persona
create table privato.membri (
  uid uuid primary key references auth.users (id) on delete cascade,
  viaggio text not null,
  persona text not null,
  dal timestamptz not null default now(),
  foreign key (viaggio, persona) references privato.persone
);
create index on privato.membri (viaggio, persona);

create table privato.tentativi (
  id bigint generated always as identity primary key,
  uid uuid not null,
  quando timestamptz not null default now()
);

create table privato.file_da_cancellare (
  percorso text primary key,
  dal timestamptz not null default now()
);

alter table privato.viaggi enable row level security;
alter table privato.persone enable row level security;
alter table privato.membri enable row level security;
alter table privato.tentativi enable row level security;
alter table privato.file_da_cancellare enable row level security;

insert into privato.viaggi (id) values ('puglia-2026');
insert into privato.persone (viaggio, persona, nome, in_forse) values
  ('puglia-2026', 'antonio', 'Antonio', false), ('puglia-2026', 'valentina', 'Valentina', false),
  ('puglia-2026', 'filippo', 'Filippo', false), ('puglia-2026', 'giulio', 'Giulio', false),
  ('puglia-2026', 'raffaella', 'Raffaella', false), ('puglia-2026', 'fabiana', 'Fabiana', true);

-- ---------------------------------------------------------------- chi sono

create function privato.mio_viaggio() returns text
language sql stable security definer set search_path = '' as
$$ select viaggio from privato.membri where uid = (select auth.uid()) $$;

create function privato.mia_persona() returns text
language sql stable security definer set search_path = '' as
$$ select persona from privato.membri where uid = (select auth.uid()) $$;

/* L'app riconosce il codice dell'errore dal suggerimento (hint). PTxyz diventa lo stato HTTP xyz. */
create function privato.rifiuta(p_codice text, p_messaggio text default null) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using
    errcode = case p_codice when 'non_membro' then 'PT403' when 'non_permesso' then 'PT403'
                            when 'non_trovato' then 'PT404' when 'non_valido' then 'PT422' else 'PT409' end,
    message = coalesce(p_messaggio, p_codice),
    hint = p_codice;
end $$;

-- ---------------------------------------------------------------- dati condivisi

create table public.record (
  viaggio text not null references privato.viaggi,
  tipo text not null check (tipo in ('attivita', 'spesa', 'rimborso', 'voto', 'prenotazione', 'bagaglio', 'voceSpesa', 'casa', 'impostazioni', 'profilo', 'documento')),
  id text not null check (length(id) between 1 and 200),
  dati jsonb not null check (jsonb_typeof(dati) = 'object'),
  eliminato boolean not null default false,
  autore text not null,
  creato_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  versione bigint not null,
  nascosto_da bigint, -- versione in cui un documento di gruppo è tornato privato: gli altri devono toglierlo dal telefono
  primary key (viaggio, tipo, id)
);
create index on public.record (viaggio, versione);

create table public.operazioni (
  op_id uuid primary key,          -- lo genera il telefono: un secondo invio non fa niente
  viaggio text not null references privato.viaggi,
  tipo text not null,
  id text not null,
  autore text not null,
  quando timestamptz not null default now(),
  azione text not null check (azione in ('creato', 'modificato', 'eliminato', 'ripristinato')),
  campi text[] not null,
  prima jsonb not null,            -- solo i campi cambiati
  dopo jsonb not null,
  effetto boolean not null,        -- false: arrivata ma non ha cambiato niente, non va nello storico
  riservata boolean not null,      -- il documento era privato: resta del proprietario anche se poi lo condivide
  annulla uuid,
  annullata boolean not null default false,
  versione bigint not null
);
create index on public.operazioni (viaggio, versione desc);

alter table public.record enable row level security;
alter table public.operazioni enable row level security;
-- Supabase concede tutto in automatico sulle tabelle nuove: si toglie tutto e si ridà la sola lettura
revoke all on public.record, public.operazioni from public, anon, authenticated;
grant select on public.record, public.operazioni to authenticated;

create policy "i membri leggono, i documenti privati solo il proprietario" on public.record
  for select to authenticated using (
    viaggio = (select privato.mio_viaggio())
    and (tipo <> 'documento' or dati ->> 'visibilita' = 'gruppo' or dati ->> 'persona' = (select privato.mia_persona()))
  );

create policy "lo storico segue la visibilità della voce" on public.operazioni
  for select to authenticated using (
    viaggio = (select privato.mio_viaggio())
    and (not riservata or autore = (select privato.mia_persona()))
    -- la sottoquery passa a sua volta dalle regole di "record"
    and (tipo <> 'documento' or exists (
      select 1 from public.record r where r.viaggio = operazioni.viaggio and r.tipo = 'documento' and r.id = operazioni.id))
  );

-- ---------------------------------------------------------------- controlli sui dati

/* Intero tra 0 e 100 milioni (un milione di euro), altrimenti null */
create function privato.intero(j jsonb) returns bigint
language plpgsql immutable set search_path = '' as $$
declare n numeric;
begin
  if j is null or jsonb_typeof(j) <> 'number' then return null; end if;
  n := (j #>> '{}')::numeric;
  if n <> trunc(n) or n < 0 or n > 100000000 then return null; end if;
  return n::bigint;
end $$;

create function privato.testo_valido(j jsonb, massimo integer) returns boolean
language sql immutable set search_path = '' as
$$ select coalesce(jsonb_typeof(j) = 'string' and btrim(j #>> '{}') <> '' and length(j #>> '{}') <= massimo, false) $$;

create function privato.data_valida(j jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if j is null or jsonb_typeof(j) <> 'string' or (j #>> '{}') !~ '^\d{4}-\d\d-\d\d$' then return false; end if;
  perform (j #>> '{}')::date;
  return true;
exception when others then return false;
end $$;

create function privato.persona_nota(p_viaggio text, j jsonb) returns boolean
language sql stable security definer set search_path = '' as
$$ select jsonb_typeof(j) = 'string' and exists (select 1 from privato.persone where viaggio = p_viaggio and persona = j #>> '{}') $$;

/* Voti, profili e documenti li tocca solo la persona a cui appartengono */
create function privato.controlla_permesso(p_tipo text, p_id text, d jsonb, io text) returns void
language plpgsql set search_path = '' as $$
begin
  if not coalesce(case p_tipo
    when 'voto' then d ->> 'persona' = io and p_id = (d ->> 'attivita') || ':' || io
    when 'profilo' then p_id = io
    when 'documento' then d ->> 'persona' = io
    else true end, false)
  then perform privato.rifiuta('non_permesso'); end if;
end $$;

create function privato.controlla(v text, p_tipo text, p_id text, d jsonb, prima jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  totale bigint; somma bigint := 0; q record;
begin
  if length(d::text) > 40000 then perform privato.rifiuta('non_valido', 'Il testo è troppo lungo'); end if;

  if p_tipo = 'spesa' then
    if not privato.testo_valido(d -> 'titolo', 200) then perform privato.rifiuta('non_valido', 'Manca il titolo della spesa'); end if;
    totale := privato.intero(d -> 'centesimi');
    if coalesce(totale, 0) = 0 then perform privato.rifiuta('non_valido', 'L''importo non è valido'); end if;
    if not coalesce(privato.persona_nota(v, d -> 'pagatoDa'), false) then perform privato.rifiuta('non_valido', 'Manca chi ha pagato'); end if;
    if coalesce(jsonb_typeof(d -> 'partecipanti'), '') <> 'array' or jsonb_array_length(d -> 'partecipanti') = 0 then
      perform privato.rifiuta('non_valido', 'Scegli almeno una persona tra cui dividere'); end if;
    if exists (select 1 from jsonb_array_elements(d -> 'partecipanti') p where not coalesce(privato.persona_nota(v, p), false))
       or (select count(distinct p) <> count(*) from jsonb_array_elements(d -> 'partecipanti') p) then
      perform privato.rifiuta('non_valido', 'L''elenco dei partecipanti non è valido'); end if;
    if d ->> 'divisione' = 'personalizzata' then
      if coalesce(jsonb_typeof(d -> 'quote'), '') <> 'object' then perform privato.rifiuta('non_valido', 'Mancano le quote'); end if;
      for q in select key, value from jsonb_each(d -> 'quote') loop
        if not (d -> 'partecipanti') ? q.key then perform privato.rifiuta('non_valido', 'Una quota è di chi non partecipa'); end if;
        if privato.intero(q.value) is null then perform privato.rifiuta('non_valido', 'Una quota non è valida'); end if;
        somma := somma + privato.intero(q.value);
      end loop;
      if somma <> totale then perform privato.rifiuta('non_valido', 'Le quote non fanno il totale'); end if;
    elsif coalesce(d ->> 'divisione', '') <> 'uguale' then
      perform privato.rifiuta('non_valido', 'Il tipo di divisione non è valido');
    end if;
    if not coalesce(d ->> 'categoria' in ('casa', 'cibo', 'carburante', 'pedaggi', 'parcheggi', 'ingressi', 'spesa', 'altro'), false) then
      perform privato.rifiuta('non_valido', 'Manca la categoria'); end if;
    if not privato.data_valida(d -> 'data') then perform privato.rifiuta('non_valido', 'La data non è valida'); end if;

  elsif p_tipo = 'rimborso' then
    if not coalesce(privato.persona_nota(v, d -> 'da') and privato.persona_nota(v, d -> 'a') and d -> 'da' <> d -> 'a', false) then
      perform privato.rifiuta('non_valido', 'Scegli due persone diverse'); end if;
    if coalesce(privato.intero(d -> 'centesimi'), 0) = 0 then perform privato.rifiuta('non_valido', 'L''importo non è valido'); end if;
    if not privato.data_valida(d -> 'data') then perform privato.rifiuta('non_valido', 'La data non è valida'); end if;

  elsif p_tipo = 'voto' then
    if not (privato.testo_valido(d -> 'attivita', 150) and privato.testo_valido(d -> 'luogo', 150)) then
      perform privato.rifiuta('non_valido', 'Il voto non è completo'); end if;

  elsif p_tipo in ('casa', 'impostazioni') then
    if p_id <> p_tipo then perform privato.rifiuta('non_valido', 'L''identificativo non è valido'); end if;
    if p_tipo = 'impostazioni' and d ? 'scenario' and not coalesce(d ->> 'scenario' in ('cinque', 'sei'), false) then
      perform privato.rifiuta('non_valido', 'Lo scenario non è valido'); end if;

  elsif p_tipo = 'documento' then
    if not privato.testo_valido(d -> 'titolo', 200) then perform privato.rifiuta('non_valido', 'Manca il titolo del documento'); end if;
    if not coalesce(d ->> 'visibilita' in ('privato', 'gruppo'), false) then perform privato.rifiuta('non_valido', 'Scegli chi può vedere il documento'); end if;
    if not coalesce(d ->> 'mime' in ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/avif', 'application/pdf'), false) then
      perform privato.rifiuta('non_valido', 'Si possono caricare solo immagini e PDF'); end if;
    if not coalesce(privato.intero(d -> 'byte') between 1 and 10485760, false) then perform privato.rifiuta('non_valido', 'Il file supera i 10 MB'); end if;
    if p_id !~ '^[A-Za-z0-9-]{8,64}$' or d ->> 'percorso' is distinct from v || '/' || (d ->> 'persona') || '/' || p_id then
      perform privato.rifiuta('non_valido', 'Il percorso del file non è valido'); end if;
    if prima is not null and (prima - array['titolo', 'visibilita', 'testoQr', 'perSpesa']) is distinct from (d - array['titolo', 'visibilita', 'testoQr', 'perSpesa']) then
      perform privato.rifiuta('non_valido', 'Il file di un documento non si cambia: caricane uno nuovo'); end if;
  end if;
end $$;

-- ---------------------------------------------------------------- modifiche

/* Unione per campo, solo al primo livello. Campo null: rimosso. */
create function privato.unisci(dati jsonb, campi jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select (dati || campi) - coalesce(array(select key from jsonb_each(campi) where jsonb_typeof(value) = 'null'), '{}')
$$;

create function privato.solo(d jsonb, campi text[]) returns jsonb
language sql immutable set search_path = '' as
$$ select coalesce((select jsonb_object_agg(key, value) from jsonb_each(d) where key = any (campi)), '{}') $$;

create function privato.riga(r public.record) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('tipo', r.tipo, 'id', r.id, 'dati', r.dati, 'eliminato', r.eliminato, 'autore', r.autore,
                            'aggiornato_il', r.aggiornato_il, 'versione', r.versione)
$$;

/* Riempita dalla migrazione delle notifiche: avvisa gli altri quando il programma cambia */
create function privato.programma_cambiato(v text, io text) returns void
language plpgsql set search_path = '' as $$ begin end $$;

/*
 * L'unica strada per scrivere. Stesse regole di src/core/unione.ts.
 * Ripetere la stessa op_id restituisce il record com'è, senza rifare niente.
 */
create function public.applica(p_op_id uuid, p_tipo text, p_id text, p_campi jsonb, p_azione text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v text := privato.mio_viaggio();
  io text := privato.mia_persona();
  r public.record;                 -- com'è adesso
  esiste boolean;
  gia public.operazioni;
  bersaglio public.operazioni;     -- solo per "annulla"
  azione text := p_azione;
  campi jsonb := p_campi;
  nuovi jsonb;                     -- come diventa
  via boolean;
  nuovo boolean := false;
  cambiati text[] := '{}';
  prima jsonb := '{}';
  dopo jsonb := '{}';
  fatto text;
  effetto boolean;
  ver bigint;
  vis_prima text;
  vis_dopo text;
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  if p_op_id is null or p_id is null or jsonb_typeof(p_campi) is distinct from 'object' then perform privato.rifiuta('non_valido'); end if;

  -- una modifica alla volta per viaggio: così l'ordine delle versioni è quello in cui diventano visibili,
  -- e chi scarica "tutto dopo la versione N" non può perdersene una
  select ultima_versione into ver from privato.viaggi where id = v for update;

  select * into gia from public.operazioni where op_id = p_op_id;
  if found and (gia.viaggio, gia.autore, gia.tipo, gia.id) is distinct from (v, io, p_tipo, p_id) then
    perform privato.rifiuta('non_valido', 'Operazione già usata');
  end if;
  select * into r from public.record where viaggio = v and tipo = p_tipo and id = p_id;
  esiste := found;
  if gia.op_id is not null then return privato.riga(r); end if;

  if azione = 'annulla' then
    select * into bersaglio from public.operazioni o
      where o.op_id = (p_campi ->> 'op')::uuid and o.viaggio = v and o.tipo = p_tipo and o.id = p_id and o.effetto;
    if not found or not esiste then perform privato.rifiuta('non_trovato'); end if;
    if bersaglio.annullata then perform privato.rifiuta('gia_annullata'); end if;
    campi := '{}';
    if bersaglio.azione in ('creato', 'ripristinato') then
      if r.eliminato then perform privato.rifiuta('modificata_dopo'); end if;
      azione := 'elimina';
    elsif bersaglio.azione = 'eliminato' then
      if not r.eliminato then perform privato.rifiuta('modificata_dopo'); end if;
      azione := 'ripristina';
    else
      if r.eliminato or privato.solo(r.dati, bersaglio.campi) <> bersaglio.dopo then perform privato.rifiuta('modificata_dopo'); end if;
      azione := 'modifica';
      select jsonb_object_agg(k, coalesce(bersaglio.prima -> k, 'null')) into campi from unnest(bersaglio.campi) k;
    end if;
  end if;

  if azione in ('elimina', 'ripristina') then
    if not esiste then perform privato.rifiuta('non_trovato'); end if;
    nuovi := r.dati;
    via := azione = 'elimina';
    fatto := case when via then 'eliminato' else 'ripristinato' end;
    effetto := r.eliminato <> via;
  elsif azione in ('crea', 'modifica') then
    if not esiste or (azione = 'crea' and r.eliminato) then
      -- voce nuova, o tolta e rimessa: riparte da zero
      nuovo := true;
      nuovi := privato.unisci('{}', campi);
      via := false;
      fatto := 'creato';
      cambiati := array(select jsonb_object_keys(nuovi));
      dopo := nuovi;
      effetto := true;
    else
      -- una voce eliminata da altri si aggiorna ma resta eliminata: vince chi elimina
      nuovi := privato.unisci(r.dati, campi);
      via := r.eliminato;
      fatto := 'modificato';
      cambiati := array(select key from jsonb_each(campi) where nuovi -> key is distinct from r.dati -> key);
      prima := privato.solo(r.dati, cambiati);
      dopo := privato.solo(nuovi, cambiati);
      effetto := cardinality(cambiati) > 0;
    end if;
  else
    perform privato.rifiuta('non_valido', 'Azione sconosciuta');
  end if;

  if esiste then perform privato.controlla_permesso(p_tipo, p_id, r.dati, io); end if;
  perform privato.controlla_permesso(p_tipo, p_id, nuovi, io);
  if azione <> 'elimina' then
    perform privato.controlla(v, p_tipo, p_id, nuovi, case when esiste and not nuovo then r.dati end);
  end if;

  vis_prima := case when esiste and p_tipo = 'documento' then r.dati ->> 'visibilita' end;
  vis_dopo := case when p_tipo = 'documento' then nuovi ->> 'visibilita' end;

  if effetto then
    ver := ver + 1;
    update privato.viaggi set ultima_versione = ver where id = v;
    insert into public.record as x (viaggio, tipo, id, dati, eliminato, autore, versione)
      values (v, p_tipo, p_id, nuovi, via, io, ver)
      on conflict (viaggio, tipo, id) do update set
        dati = nuovi, eliminato = via, versione = ver, aggiornato_il = now(),
        autore = case when nuovo then io else x.autore end,
        nascosto_da = case when vis_dopo = 'gruppo' then null when vis_prima = 'gruppo' then ver else x.nascosto_da end
      returning * into r;
  end if;

  insert into public.operazioni (op_id, viaggio, tipo, id, autore, azione, campi, prima, dopo, effetto, riservata, annulla, versione)
    values (p_op_id, v, p_tipo, p_id, io, fatto, cambiati, prima, dopo, effetto,
            coalesce('privato' in (vis_prima, vis_dopo), false), bersaglio.op_id, ver);

  if bersaglio.op_id is not null then
    update public.operazioni set annullata = true where op_id = bersaglio.op_id;
    -- annullare un annullamento rimette in vigore la modifica di partenza
    if bersaglio.annulla is not null then update public.operazioni set annullata = false where op_id = bersaglio.annulla; end if;
  end if;

  if effetto and p_tipo = 'attivita' then perform privato.programma_cambiato(v, io); end if;
  return privato.riga(r);
end $$;

-- ---------------------------------------------------------------- novità e storico

/* Situazione di chi chiama. Chi non è membro riceve solo l'epoca, per capire se il viaggio è stato cancellato. */
create function privato.situazione(out viaggio text, out persona text, out epoca integer, out versione bigint)
language sql stable security definer set search_path = '' as $$
  select m.viaggio, m.persona, t.epoca, case when m.uid is not null then t.ultima_versione end
  from privato.viaggi t left join privato.membri m on m.viaggio = t.id and m.uid = (select auth.uid())
  order by m.uid nulls last limit 1
$$;

create function privato.documenti_nascosti(p_da bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'id', id)), '[]') from public.record
  where viaggio = privato.mio_viaggio() and tipo = 'documento' and nascosto_da > p_da and dati ->> 'persona' <> privato.mia_persona()
$$;

/* Con i permessi di chi chiama: le righe passano dalle regole di "record". */
create function public.cambiamenti(p_da bigint default 0, p_epoca integer default 0) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  s record; da bigint; righe jsonb; quante integer; ultima bigint;
  massimo constant integer := 500;
begin
  select * into s from privato.situazione();
  if s.persona is null then return jsonb_build_object('esito', 'non_membro', 'epoca', s.epoca); end if;
  da := case when p_epoca = s.epoca then coalesce(p_da, 0) else 0 end;
  select coalesce(jsonb_agg(privato.riga(x.r) order by (x.r).versione), '[]'), count(*), max((x.r).versione) into righe, quante, ultima
    from (select r from public.record r where r.versione > da order by r.versione limit massimo) x;
  return jsonb_build_object(
    'esito', 'ok', 'epoca', s.epoca, 'azzera', p_epoca is distinct from s.epoca,
    'altro', quante = massimo, 'versione', case when quante = massimo then ultima else greatest(s.versione, da) end,
    'righe', righe,
    'rimossi', case when da = 0 then '[]'::jsonb else privato.documenti_nascosti(da) end);
end $$;

create function public.storico() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(o) order by o.versione desc), '[]') from (
    select op_id, tipo, id, autore, quando, azione, campi, prima, dopo, annulla, annullata, versione
    from public.operazioni where effetto order by versione desc limit 300) o
$$;

-- ---------------------------------------------------------------- ingresso

/* I codici si dettano a voce: maiuscole, spazi e trattini non contano */
create function privato.normale(p text) returns text
language sql immutable set search_path = '' as $$ select upper(regexp_replace(coalesce(p, ''), '[^[:alnum:]]', '', 'g')) $$;

/* Otto caratteri senza quelli che si confondono (0 O 1 I L): 31^8 combinazioni, provabili solo poche volte */
create function privato.genera_codice() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text := ''; b integer;
begin
  while length(c) < 8 loop
    b := get_byte(extensions.gen_random_bytes(1), 0);
    if b < 248 then c := c || substr(alfabeto, b % 31 + 1, 1); end if; -- 248 = 31*8: nessun carattere più probabile
  end loop;
  return substr(c, 1, 4) || '-' || substr(c, 5);
end $$;

/*
 * Verifica il codice del gruppo contando i tentativi sbagliati: 8 per dispositivo ogni quarto d'ora, 200 in tutto ogni ora
 * (creare dispositivi finti non basta ad aggirare il limite). Chi è già dentro non è toccato dal limite.
 * Restituisce l'esito invece di sollevare un errore, altrimenti il conteggio verrebbe annullato con il resto.
 */
create function privato.verifica_codice(p_codice text, out esito text, out viaggio text)
language plpgsql security definer set search_path = '' as $$
declare io uuid := auth.uid();
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  perform pg_advisory_xact_lock(20261229);
  delete from privato.tentativi t where t.quando < now() - interval '1 hour';
  if (select count(*) from privato.tentativi t where t.uid = io and t.quando > now() - interval '15 minutes') >= 8
     or (select count(*) from privato.tentativi) >= 200 then
    esito := 'troppi_tentativi';
    return;
  end if;
  select t.id into viaggio from privato.viaggi t
    where t.codice_hash is not null and length(p_codice) <= 100 and t.codice_hash = extensions.crypt(privato.normale(p_codice), t.codice_hash);
  if found then esito := 'ok'; return; end if;
  insert into privato.tentativi (uid) values (io);
  esito := 'codice_errato';
end $$;

create function public.persone_libere(p_codice text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select * into c from privato.verifica_codice(p_codice);
  if c.esito <> 'ok' then return jsonb_build_object('esito', c.esito); end if;
  return jsonb_build_object('esito', 'ok', 'persone', (
    select jsonb_agg(jsonb_build_object('id', persona, 'occupata', codice_hash is not null)) from privato.persone where viaggio = c.viaggio));
end $$;

/*
 * Lega questo dispositivo a una persona. Il primo che prende un nome riceve il codice personale;
 * un altro dispositivo entra con lo stesso nome solo presentandolo.
 */
create function public.entra(p_codice text, p_persona text, p_codice_personale text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c record; p privato.persone; codice text; io uuid := auth.uid();
begin
  select * into c from privato.verifica_codice(p_codice);
  if c.esito <> 'ok' then return jsonb_build_object('esito', c.esito); end if;
  select * into p from privato.persone where viaggio = c.viaggio and persona = p_persona for update;
  if not found then perform privato.rifiuta('non_valido', 'Scegli il tuo nome'); end if;

  if p.codice_hash is null
     -- la risposta al primo ingresso si era persa per strada: lo stesso dispositivo può riaverne uno
     or (p_codice_personale is null and exists (select 1 from privato.membri where uid = io and viaggio = c.viaggio and persona = p_persona)) then
    codice := privato.genera_codice();
    update privato.persone set codice_hash = extensions.crypt(privato.normale(codice), extensions.gen_salt('bf', 8))
      where viaggio = c.viaggio and persona = p_persona;
  elsif p_codice_personale is null then
    return jsonb_build_object('esito', 'nome_occupato');
  elsif length(p_codice_personale) <= 100 and p.codice_hash = extensions.crypt(privato.normale(p_codice_personale), p.codice_hash) then
    codice := privato.normale(p_codice_personale);
    codice := substr(codice, 1, 4) || '-' || substr(codice, 5);
  else
    insert into privato.tentativi (uid) values (io);
    return jsonb_build_object('esito', 'codice_personale_errato');
  end if;

  begin
    insert into privato.membri (uid, viaggio, persona) values (io, c.viaggio, p_persona)
      on conflict (uid) do update set viaggio = excluded.viaggio, persona = excluded.persona, dal = now();
  exception when foreign_key_violation then
    -- l'utente anonimo non esiste più (viaggio cancellato): l'app ne crea uno nuovo e riprova
    perform privato.rifiuta('non_membro');
  end;
  return jsonb_build_object('esito', 'ok', 'codice_personale', codice, 'epoca', (select epoca from privato.viaggi where id = c.viaggio));
end $$;

/* Il nome resta occupato: si rientra con il codice personale */
create function public.esci() returns void
language sql security definer set search_path = '' as $$ delete from privato.membri where uid = (select auth.uid()) $$;

-- ---------------------------------------------------------------- file

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documenti', 'documenti', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/avif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

/* Percorso: viaggio/persona/identificativo. Vero solo per la propria cartella. */
create function privato.file_mio(p_nome text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privato.membri where uid = (select auth.uid())
    and p_nome ~ '^[^/]+/[^/]+/[A-Za-z0-9-]{8,64}$' and p_nome like viaggio || '/' || persona || '/%')
$$;

/* Vero se il file appartiene a un documento di gruppo ancora presente */
create function privato.file_di_gruppo(p_nome text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.record where viaggio = privato.mio_viaggio() and tipo = 'documento'
    and id = split_part(p_nome, '/', 3) and dati ->> 'percorso' = p_nome and dati ->> 'visibilita' = 'gruppo' and not eliminato)
$$;

create policy "documenti: legge il proprietario, o il gruppo se condiviso" on storage.objects
  for select to authenticated using (bucket_id = 'documenti' and (privato.file_mio(name) or privato.file_di_gruppo(name)));
create policy "documenti: si carica solo nella propria cartella" on storage.objects
  for insert to authenticated with check (bucket_id = 'documenti' and privato.file_mio(name));
-- niente modifica: un file caricato non si sostituisce. Niente cancellazione dal client: l'eliminazione è reversibile
-- e la pulizia vera la fa la funzione "pulisci-file" dopo "elimina_tutto".

-- ---------------------------------------------------------------- cancellare tutto

/* Riempita dalla migrazione delle notifiche: chiama una Edge Function senza aspettarla */
create function privato.chiama_funzione(p_nome text) returns void
language plpgsql set search_path = '' as $$ begin end $$;

create function privato.prima_di_eliminare(v text) returns void
language plpgsql set search_path = '' as $$ begin end $$;

/* Dati, storico, codici personali e accessi spariscono subito; i file diventano illeggibili subito e vengono rimossi entro un minuto. */
create function public.elimina_tutto(p_codice text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); c record; dispositivi uuid[];
begin
  if v is null then perform privato.rifiuta('non_membro'); end if;
  select * into c from privato.verifica_codice(p_codice);
  if c.esito <> 'ok' then return jsonb_build_object('esito', c.esito); end if;
  if c.viaggio <> v then return jsonb_build_object('esito', 'codice_errato'); end if;

  update privato.viaggi set epoca = epoca + 1 where id = v;
  insert into privato.file_da_cancellare (percorso)
    select name from storage.objects where bucket_id = 'documenti' and starts_with(name, v || '/') on conflict do nothing;
  perform privato.prima_di_eliminare(v);
  delete from public.operazioni where viaggio = v;
  delete from public.record where viaggio = v;
  update privato.persone set codice_hash = null where viaggio = v;
  dispositivi := array(select uid from privato.membri where viaggio = v);
  delete from privato.membri where viaggio = v;
  delete from auth.users where id = any (dispositivi);
  perform privato.chiama_funzione('pulisci-file');
  return jsonb_build_object('esito', 'ok');
end $$;

/* Per la Edge Function "pulisci-file" */
create function public.file_da_cancellare() returns jsonb
language sql security definer set search_path = '' as
$$ select coalesce(jsonb_agg(percorso), '[]') from (select percorso from privato.file_da_cancellare order by dal limit 100) f $$;
create function public.file_cancellati(p_percorsi text[]) returns void
language sql security definer set search_path = '' as
$$ delete from privato.file_da_cancellare where percorso = any (p_percorsi) $$;

-- ---------------------------------------------------------------- amministrazione, solo dall'editor SQL

create function privato.imposta_codice(p_codice text, p_viaggio text default 'puglia-2026', p_costo integer default 10) returns text
language plpgsql set search_path = '' as $$
begin
  if length(privato.normale(p_codice)) < 8 then raise exception 'Il codice deve avere almeno 8 lettere o cifre'; end if;
  update privato.viaggi set codice_hash = extensions.crypt(privato.normale(p_codice), extensions.gen_salt('bf', p_costo)) where id = p_viaggio;
  if not found then raise exception 'Viaggio sconosciuto'; end if;
  return 'Codice impostato';
end $$;

/*
 * Libera un nome (codice personale perso, nome preso per sbaglio): scollega i suoi dispositivi e il prossimo che lo sceglie riceve un codice nuovo.
 * Attenzione: chi prende il nome vede i documenti privati di quel nome. Se non è la stessa persona, passare true per cancellarli.
 */
create function privato.libera_nome(p_persona text, p_cancella_documenti_privati boolean default false, p_viaggio text default 'puglia-2026') returns text
language plpgsql set search_path = '' as $$
declare quanti integer;
begin
  update privato.persone set codice_hash = null where viaggio = p_viaggio and persona = p_persona;
  if not found then raise exception 'Nome sconosciuto: %', p_persona; end if;
  delete from privato.membri where viaggio = p_viaggio and persona = p_persona;
  get diagnostics quanti = row_count;
  if p_cancella_documenti_privati then
    insert into privato.file_da_cancellare (percorso)
      select dati ->> 'percorso' from public.record
      where viaggio = p_viaggio and tipo = 'documento' and dati ->> 'persona' = p_persona and dati ->> 'visibilita' = 'privato' on conflict do nothing;
    delete from public.operazioni o using public.record r
      where o.viaggio = p_viaggio and o.tipo = 'documento' and r.viaggio = o.viaggio and r.tipo = o.tipo and r.id = o.id
        and r.dati ->> 'persona' = p_persona and r.dati ->> 'visibilita' = 'privato';
    delete from public.record where viaggio = p_viaggio and tipo = 'documento' and dati ->> 'persona' = p_persona and dati ->> 'visibilita' = 'privato';
  end if;
  return format('%s è libero, dispositivi scollegati: %s', p_persona, quanti);
end $$;

-- ---------------------------------------------------------------- permessi: niente a nessuno, poi il minimo

revoke execute on all functions in schema privato from public, anon, authenticated;
-- servono alle regole riga per riga e alle funzioni che girano con i permessi di chi chiama
grant execute on function
  privato.mio_viaggio(), privato.mia_persona(), privato.situazione(), privato.documenti_nascosti(bigint), privato.riga(public.record),
  privato.file_mio(text), privato.file_di_gruppo(text)
to authenticated;

revoke execute on function
  public.applica(uuid, text, text, jsonb, text), public.cambiamenti(bigint, integer), public.storico(), public.persone_libere(text),
  public.entra(text, text, text), public.esci(), public.elimina_tutto(text), public.file_da_cancellare(), public.file_cancellati(text[])
from public, anon, authenticated;
grant execute on function
  public.applica(uuid, text, text, jsonb, text), public.cambiamenti(bigint, integer), public.storico(), public.persone_libere(text),
  public.entra(text, text, text), public.esci(), public.elimina_tutto(text)
to authenticated;
grant execute on function public.file_da_cancellare(), public.file_cancellati(text[]) to service_role;

-- ---------------------------------------------------------------- tempo reale

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.record;
  end if;
end $$;
