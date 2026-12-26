/* Si parte in 6: nel widget la media e' su 5 solo se qualcuno ha spento Fabiana */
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
    'prossime', coalesce((select w.prossime from privato.programma_widget w where w.viaggio = c.viaggio), '[]'));
end $$;
