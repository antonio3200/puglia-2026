-- Comandi utili, solo dall'editor SQL di Supabase.

-- Chi ha preso quale nome, e con quanti dispositivi
select p.nome, p.codice_hash is not null as occupato, count(m.uid) as dispositivi
from privato.persone p left join privato.membri m using (viaggio, persona) group by p.viaggio, p.persona, p.nome, p.codice_hash order by p.nome;

-- Liberare un nome: codice personale perso, o nome preso per sbaglio. I dispositivi collegati escono.
-- select privato.libera_nome('giulio');
-- Se il nome passa a un'altra persona, cancellare anche i documenti privati di chi lo aveva:
-- select privato.libera_nome('giulio', true);

-- Cambiare il codice del gruppo (chi è già dentro resta dentro)
-- select privato.imposta_codice('<NUOVO-CODICE>');

-- Sbloccare subito chi ha sbagliato troppe volte
-- delete from privato.tentativi;

-- Le notifiche partono? Ultime chiamate fatte dal database alle funzioni
-- select id, status_code, content, created from net._http_response order by id desc limit 10;
