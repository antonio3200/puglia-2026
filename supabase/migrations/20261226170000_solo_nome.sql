-- Si entra scegliendo il proprio nome, da qualunque telefono. I codici non servono piu' per entrare:
-- i parametri restano per le app gia' installate. Il codice del gruppo serve solo per eliminare tutto.
create or replace function public.entra(p_codice text, p_persona text, p_codice_personale text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text; io uuid := auth.uid();
begin
  if io is null then perform privato.rifiuta('non_membro'); end if;
  select viaggio into v from privato.persone where persona = p_persona order by viaggio limit 1;
  if v is null then perform privato.rifiuta('non_valido', 'Scegli il tuo nome'); end if;
  begin
    insert into privato.membri (uid, viaggio, persona) values (io, v, p_persona)
      on conflict (uid) do update set viaggio = excluded.viaggio, persona = excluded.persona, dal = now();
  exception when foreign_key_violation then
    perform privato.rifiuta('non_membro');
  end;
  return jsonb_build_object('esito', 'ok', 'epoca', (select epoca from privato.viaggi where id = v));
end $$;
