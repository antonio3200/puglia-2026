-- Il 29 mattina: Antonio e Valentina restano a casa, partono in quattro.
-- Chi resta entra ancora nell'app, ma non conta nelle spese del widget e non ha una parte nella banda.

alter table privato.persone add column parte boolean not null default true;
update privato.persone set parte = false where viaggio = 'puglia-2026' and persona in ('antonio', 'valentina');
update privato.persone set in_forse = false where viaggio = 'puglia-2026' and persona = 'fabiana';
delete from privato.banda b using privato.persone p where p.viaggio = b.viaggio and p.persona = b.persona and not p.parte;

/* La banda e' al completo quando ha consegnato chi e' in viaggio; gli altri strumenti li suona un supplente */
create function privato.posti_banda(v text) returns bigint
language sql stable set search_path = '' as $$
  select least(count(*), 6) from privato.persone where viaggio = v and parte
$$;
revoke execute on function privato.posti_banda(text) from public, anon, authenticated;

create or replace function privato.banda_pronta(v text) returns boolean
language sql stable set search_path = '' as $$
  select count(*) >= privato.posti_banda(v) or (count(*) >= 2 and now() >= timestamptz '2026-12-31 13:00:00+01')
  from privato.banda where viaggio = v and consegnata_il is not null
$$;

create or replace function public.banda() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona(); a timestamptz;
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  select attacco into a from privato.concerti where viaggio = v;
  return jsonb_build_object(
    'adesso', now(),
    'posti', privato.posti_banda(v),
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

create or replace function public.riscatta_parte() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona(); s text;
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  if not exists (select 1 from privato.persone where viaggio = v and persona = io and parte) then perform privato.rifiuta('non_valido', 'Le parti sono di chi è in viaggio'); end if;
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

create or replace function public.consegna_parte(p_suono text) returns jsonb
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
      case when quante >= privato.posti_banda(v) then 'La banda è al completo' else 'È entrato uno strumento' end,
      case when quante >= privato.posti_banda(v) then 'Radunatevi e mettete i telefoni sul tavolo.' else 'Adesso la banda suona in ' || quante || '. Di chi è quel rumore?' end, array[io]);
  end if;
  return public.banda();
end $$;

create or replace function public.telefono_pronto(p_via boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := privato.mio_viaggio(); io text := privato.mia_persona(); a timestamptz;
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  if not exists (select 1 from privato.persone where viaggio = v and persona = io and parte) then perform privato.rifiuta('non_valido', 'Suona chi è in viaggio'); end if;
  perform 1 from privato.viaggi where id = v for update;
  if not privato.banda_pronta(v) then perform privato.rifiuta('non_valido', 'La banda non è ancora al completo'); end if;
  update privato.banda set pronta_il = now() where viaggio = v and persona = io;
  select attacco into a from privato.concerti where viaggio = v;
  if (a is null or a < now() - interval '25 seconds') and (p_via
      or (select count(*) from privato.banda where viaggio = v and pronta_il > now() - interval '90 seconds') >= privato.posti_banda(v)) then
    insert into privato.concerti (viaggio, attacco) values (v, now() + interval '9 seconds') on conflict (viaggio) do update set attacco = excluded.attacco;
    update privato.banda set pronta_il = null where viaggio = v;
  end if;
  return public.banda();
end $$;

create or replace function public.dati_widget(p_codice text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c privato.codici_widget; voci jsonb;
begin
  select * into c from privato.codici_widget where codice_hash = extensions.digest(coalesce(p_codice, ''), 'sha256') for update;
  if not found then return jsonb_build_object('esito', 'sconosciuto'); end if;
  if c.minuto = date_trunc('minute', now()) and c.richieste >= 20 then return jsonb_build_object('esito', 'troppe'); end if;
  update privato.codici_widget set minuto = date_trunc('minute', now()),
      richieste = case when c.minuto = date_trunc('minute', now()) then c.richieste + 1 else 1 end
    where viaggio = c.viaggio and persona = c.persona;

  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'tipo', r.tipo, 'dati', r.dati, 'eliminato', false, 'autore', r.autore, 'aggiornatoIl', r.aggiornato_il)), '[]')
    into voci from public.record r where r.viaggio = c.viaggio and r.tipo in ('spesa', 'rimborso') and not r.eliminato;
  return jsonb_build_object(
    'esito', 'ok', 'persona', c.persona, 'voci', voci,
    'persone', (select jsonb_agg(p.persona) from privato.persone p where p.viaggio = c.viaggio and p.parte),
    'banda', jsonb_build_object('posti', privato.posti_banda(c.viaggio), 'consegnate', (select count(*) from privato.banda b where b.viaggio = c.viaggio and b.consegnata_il is not null),
      'mia', (select case when b.consegnata_il is null then 'presa' else 'fatta' end from privato.banda b where b.viaggio = c.viaggio and b.persona = c.persona)),
    'prossime', coalesce((select w.prossime from privato.programma_widget w where w.viaggio = c.viaggio), '[]'));
end $$;
