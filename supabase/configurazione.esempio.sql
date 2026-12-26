-- Da eseguire UNA volta nell'editor SQL di Supabase, dopo le migrazioni.
-- Copiare il testo nell'editor e sostituire i segnaposto lì, oppure in una copia dentro privato/ (ignorata da git).
-- Non salvare mai qui i valori veri: il repository è pubblico.

-- Codice del gruppo: almeno 8 lettere o cifre, da dettare a voce (maiuscole, spazi e trattini non contano).
select privato.imposta_codice('<CODICE-DEL-GRUPPO>');

-- Per far partire notifiche e pulizia dei file (stesso segreto messo nei "secrets" delle funzioni).
select vault.create_secret('https://<PROGETTO>.supabase.co', 'puglia_url');
select vault.create_secret('<PUGLIA_SEGRETO_FUNZIONI>', 'puglia_segreto_funzioni');
