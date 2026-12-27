-- La banda: ognuno strappa un tagliando e riceve a caso una parte segreta, da svolgere dal vero e consegnare come suono.
-- I testi delle parti non stanno qui: si caricano direttamente nel database, perche' il codice e' pubblico e la sorpresa finirebbe.
-- Finche' la banda non ha suonato, nessuno sa chi ha consegnato cosa.

create table privato.missioni (
  id text primary key,
  strumento text not null check (strumento in ('grancassa', 'rullante', 'piatti', 'clarinetto', 'flicorno', 'bombardino')),
  titolo text not null,
  testo text not null,
  registra text not null
);

create table privato.banda (
  viaggio text not null,
  persona text not null,
  strumento text not null,
  missione text not null references privato.missioni,
  presa_il timestamptz not null default now(),
  suono text check (suono is null or length(suono) <= 240000),
  consegnata_il timestamptz,
  pronta_il timestamptz,
  primary key (viaggio, persona),
  unique (viaggio, strumento),
  foreign key (viaggio, persona) references privato.persone
);

create table privato.concerti (
  viaggio text primary key references privato.viaggi,
  attacco timestamptz not null
);

alter table privato.missioni enable row level security;
alter table privato.banda enable row level security;
alter table privato.concerti enable row level security;

alter table privato.notifiche drop constraint notifiche_genere_check;
alter table privato.notifiche add constraint notifiche_genere_check check (genere in ('programma', 'cambio', 'prova', 'banda'));

create or replace function privato.prima_di_eliminare(v text) returns void
language plpgsql set search_path = '' as $$
begin
  delete from privato.notifiche where viaggio = v;
  delete from privato.iscrizioni_push where viaggio = v;
  delete from privato.codici_widget where viaggio = v;
  delete from privato.programma_widget where viaggio = v;
  delete from privato.banda where viaggio = v;
  delete from privato.concerti where viaggio = v;
end $$;

/* Completa con sei strumenti. Dal pomeriggio del 31 si puo' suonare anche se manca qualcuno: al suo posto c'e' un supplente. */
create function privato.banda_pronta(v text) returns boolean
language sql stable set search_path = '' as $$
  select count(*) = 6 or (count(*) >= 2 and now() >= timestamptz '2026-12-31 13:00:00+01')
  from privato.banda where viaggio = v and consegnata_il is not null
$$;

create function public.banda() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona(); a timestamptz;
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  select attacco into a from privato.concerti where viaggio = v;
  return jsonb_build_object(
    'adesso', now(),
    'mia', (select jsonb_build_object('strumento', b.strumento, 'titolo', m.titolo, 'testo', m.testo, 'registra', m.registra, 'consegnata', b.consegnata_il is not null)
            from privato.banda b join privato.missioni m on m.id = b.missione where b.viaggio = v and b.persona = io),
    'prese', (select count(*) from privato.banda where viaggio = v),
    'suoni', coalesce((select jsonb_object_agg(strumento, extract(epoch from consegnata_il)::bigint) from privato.banda where viaggio = v and consegnata_il is not null), '{}'),
    'pronta', privato.banda_pronta(v),
    'telefoni', (select count(*) from privato.banda where viaggio = v and pronta_il > now() - interval '90 seconds'),
    'attacco', a,
    'chi', case when a <= now() - interval '16 seconds' then -- la marcia dura 18 secondi: prima si ascolta
      (select jsonb_object_agg(b.strumento, jsonb_build_object('persona', b.persona, 'titolo', m.titolo))
       from privato.banda b join privato.missioni m on m.id = b.missione where b.viaggio = v and b.consegnata_il is not null) end);
end $$;

/* Prima lo strumento tra quelli liberi, poi una delle sue missioni: tutto a caso, senza guardare chi arriva prima */
create function public.riscatta_parte() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona(); s text;
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  perform 1 from privato.viaggi where id = v for update;
  if not exists (select 1 from privato.banda where viaggio = v and persona = io) then
    select x.strumento into s from (select distinct m.strumento from privato.missioni m) x
      where not exists (select 1 from privato.banda b where b.viaggio = v and b.strumento = x.strumento) order by random() limit 1;
    if s is null then perform privato.rifiuta('non_valido', 'Le parti sono finite'); end if;
    insert into privato.banda (viaggio, persona, strumento, missione)
      select v, io, s, m.id from privato.missioni m where m.strumento = s order by random() limit 1;
  end if;
  return public.banda();
end $$;

create function public.consegna_parte(p_suono text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona(); prima timestamptz; quante integer;
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  if p_suono is null or length(p_suono) not between 2000 and 240000 or p_suono !~ '^[A-Za-z0-9+/]+=*$' then perform privato.rifiuta('non_valido', 'Il suono non va bene, riprova'); end if;
  select consegnata_il into prima from privato.banda where viaggio = v and persona = io for update;
  if not found then perform privato.rifiuta('non_valido', 'Prima strappa il tagliando'); end if;
  update privato.banda set suono = p_suono, consegnata_il = now() where viaggio = v and persona = io;
  if prima is null then
    select count(*) into quante from privato.banda where viaggio = v and consegnata_il is not null;
    insert into privato.notifiche (viaggio, genere, quando, titolo, testo, autori) values (v, 'banda', now(),
      case when quante = 6 then 'La banda è al completo' else 'È entrato uno strumento' end,
      case when quante = 6 then 'Radunatevi e mettete i telefoni sul tavolo.' else 'Adesso la banda suona in ' || quante || '. Di chi è quel rumore?' end, array[io]);
  end if;
  return public.banda();
end $$;

create function public.suono_banda(p_strumento text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v text := privato.mio_viaggio();
begin
  if v is null then perform privato.rifiuta('non_membro'); end if;
  return (select suono from privato.banda where viaggio = v and strumento = p_strumento and consegnata_il is not null);
end $$;

/* Il telefono e' sul tavolo. Quando ci sono tutti, o quando uno da' il via, l'attacco e' lo stesso istante per tutti. */
create function public.telefono_pronto(p_via boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona(); a timestamptz;
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  perform 1 from privato.viaggi where id = v for update;
  if not privato.banda_pronta(v) then perform privato.rifiuta('non_valido', 'La banda non è ancora al completo'); end if;
  update privato.banda set pronta_il = now() where viaggio = v and persona = io;
  select attacco into a from privato.concerti where viaggio = v;
  if (a is null or a < now() - interval '25 seconds') and (p_via
      or (select count(*) from privato.banda where viaggio = v and pronta_il > now() - interval '90 seconds') = 6) then
    insert into privato.concerti (viaggio, attacco) values (v, now() + interval '9 seconds') on conflict (viaggio) do update set attacco = excluded.attacco;
    update privato.banda set pronta_il = null where viaggio = v;
  end if;
  return public.banda();
end $$;

create or replace function public.dati_widget(p_codice text) returns jsonb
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
  sei := not exists (select 1 from public.record r where r.viaggio = c.viaggio and r.tipo = 'impostazioni' and not r.eliminato and r.dati ->> 'scenario' = 'cinque');
  return jsonb_build_object(
    'esito', 'ok', 'persona', c.persona, 'voci', voci,
    'persone', (select jsonb_agg(p.persona) from privato.persone p where p.viaggio = c.viaggio and (sei or not p.in_forse)),
    'banda', jsonb_build_object('consegnate', (select count(*) from privato.banda b where b.viaggio = c.viaggio and b.consegnata_il is not null),
      'mia', (select case when b.consegnata_il is null then 'presa' else 'fatta' end from privato.banda b where b.viaggio = c.viaggio and b.persona = c.persona)),
    'prossime', coalesce((select w.prossime from privato.programma_widget w where w.viaggio = c.viaggio), '[]'));
end $$;

revoke execute on function privato.banda_pronta(text) from public, anon, authenticated;
revoke execute on function public.banda(), public.riscatta_parte(), public.consegna_parte(text), public.suono_banda(text), public.telefono_pronto(boolean) from public, anon;
grant execute on function public.banda(), public.riscatta_parte(), public.consegna_parte(text), public.suono_banda(text), public.telefono_pronto(boolean) to authenticated;
