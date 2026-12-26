// Verifica 6: accesso, documenti privati, nome occupato. Chiamate dirette alle API del server di prova.
const S = 'http://127.0.0.1:55001';
const ok = (n, v, x = '') => console.log(`${v ? 'OK ' : 'NO '} ${n} ${x}`);
const info = (...a) => console.log('..  ', ...a);
await fetch(`${S}/__reset`, { method: 'POST' });
const h = (t, extra = {}) => ({ apikey: 'prova', ...(t ? { authorization: `Bearer ${t}` } : {}), 'content-type': 'application/json', ...extra });
const req = async (t, m, p, body, extra) => { const r = await fetch(S + p, { method: m, headers: h(t, extra), body: body === undefined ? undefined : typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body) }); const x = await r.text(); let j; try { j = JSON.parse(x); } catch { j = x; } return { s: r.status, j, x: x.slice(0, 160) }; };
const rpc = (t, n, a = {}) => req(t, 'POST', `/rest/v1/rpc/${n}`, a);
const nuovo = async () => (await req(null, 'POST', '/auth/v1/signup', {})).j.access_token;
const vuoto = (r) => r.s >= 400 || (Array.isArray(r.j) && !r.j.length);

// membro A (Antonio) con spesa, casa e un documento privato
const a = await nuovo();
let r = await rpc(a, 'entra', { p_codice: 'PROVA-2026', p_persona: 'antonio' });
const codA = r.j?.codicePersonale ?? r.j?.codice_personale ?? r.j?.codice; info('entra antonio', r.s, Object.keys(r.j));
const u = () => crypto.randomUUID();
const op = (t, tipo, id, campi, azione = 'crea') => rpc(t, 'applica', { p_op_id: u(), p_tipo: tipo, p_id: id, p_campi: campi, p_azione: azione });
await op(a, 'casa', 'casa', { wifiPassword: 'segreto-finto', indirizzo: 'Via Finta 1' });
await op(a, 'spesa', u(), { titolo: 'Finta', centesimi: 100, categoria: 'cibo', pagatoDa: 'antonio', divisione: 'uguale', partecipanti: ['antonio'], data: '2026-12-29' });
const viaggio = 'puglia-2026';
const docId = u(); const percorso = `${viaggio}/antonio/${docId}`;
r = await req(a, 'POST', `/storage/v1/object/documenti/${percorso}`, new Uint8Array([137, 80, 78, 71, 1, 2, 3]), { 'content-type': 'image/png' }); info('A carica file', r.s, r.x);
r = await op(a, 'documento', docId, { titolo: 'Privato di A', persona: 'antonio', visibilita: 'privato', mime: 'image/png', byte: 7, percorso }); info('A crea documento privato', r.s, r.x);
r = await req(a, 'GET', `/storage/v1/object/documenti/${percorso}`); ok('A legge il proprio file privato', r.s === 200, String(r.s));

// senza alcuna sessione (solo chiave pubblica) e con sessione anonima non ammessa
for (const [chi, t] of [['solo chiave', null], ['anonimo senza ingresso', await nuovo()]]) {
  for (const [n, p] of [['record', () => req(t, 'GET', '/rest/v1/record?select=*')], ['operazioni', () => req(t, 'GET', '/rest/v1/operazioni?select=*')], ['cambiamenti', () => rpc(t, 'cambiamenti', {})], ['storico', () => rpc(t, 'storico')], ['file', () => req(t, 'GET', `/storage/v1/object/documenti/${percorso}`)], ['scrittura applica', () => op(t, 'voceSpesa', u(), { testo: 'intruso', preso: false })], ['elimina_tutto senza codice giusto', () => rpc(t, 'elimina_tutto', { p_codice: 'SBAGLIATO' })], ['dati_widget', () => rpc(t, 'dati_widget', { p_codice: 'x' })], ['prendi_notifiche', () => rpc(t, 'prendi_notifiche')], ['notifica_di_prova', () => rpc(t, 'notifica_di_prova')], ['crea_codice_widget', () => rpc(t, 'crea_codice_widget')], ['file_da_cancellare', () => rpc(t, 'file_da_cancellare')]]) {
    const x = await p();
    const passa = vuoto(x) || (n === 'cambiamenti' && x.s === 200 && !/segreto-finto|Finta|Privato/.test(JSON.stringify(x.j)));
    ok(`${chi}: ${n} non dà dati`, passa, `${x.s} ${x.x.slice(0, 90)}`);
  }
}
r = await rpc(null, 'persone_libere', { p_codice: 'SBAGLIATO' }); ok('codice del gruppo sbagliato: nessun elenco', !Array.isArray(r.j), `${r.s} ${r.x}`);

// membro B
const b = await nuovo();
r = await rpc(b, 'entra', { p_codice: 'PROVA-2026', p_persona: 'giulio' }); info('entra giulio', r.s);
r = await req(b, 'GET', '/rest/v1/record?select=*&tipo=eq.documento'); ok('B: record del documento privato invisibile (REST)', !/Privato di A/.test(r.x) && !JSON.stringify(r.j).includes(percorso), `${r.s} ${r.x}`);
r = await rpc(b, 'cambiamenti', { p_da: 0, p_epoca: 0 }); ok('B: cambiamenti non contiene il documento privato né il percorso', !JSON.stringify(r.j).includes(percorso) && !JSON.stringify(r.j).includes('Privato di A'), `${r.s}`);
r = await rpc(b, 'storico'); ok('B: storico non lo cita', !JSON.stringify(r.j).includes(percorso) && !JSON.stringify(r.j).includes('Privato di A'));
r = await req(b, 'GET', `/rest/v1/operazioni?select=*`); ok('B: tabella operazioni non lo cita', !JSON.stringify(r.j).includes('Privato di A') && !JSON.stringify(r.j).includes(percorso), String(r.s));
r = await req(b, 'GET', `/storage/v1/object/documenti/${percorso}`); ok('B: file privato non leggibile dallo storage anche conoscendo il percorso', r.s >= 400, `${r.s} ${r.x}`);
for (const [n, f] of [['modifica visibilità', () => op(b, 'documento', docId, { visibilita: 'gruppo' }, 'modifica')], ['elimina', () => op(b, 'documento', docId, {}, 'elimina')], ['ripristina/ricrea con lo stesso id', () => op(b, 'documento', docId, { titolo: 'mio', persona: 'giulio', visibilita: 'gruppo', mime: 'image/png', byte: 7, percorso }, 'crea')], ['nuovo documento di B che punta al file di A', () => op(b, 'documento', u(), { titolo: 'furbo', persona: 'giulio', visibilita: 'gruppo', mime: 'image/png', byte: 7, percorso }, 'crea')], ['nuovo documento a nome di A', () => op(b, 'documento', u(), { titolo: 'furbo2', persona: 'antonio', visibilita: 'gruppo', mime: 'image/png', byte: 7, percorso }, 'crea')]]) {
  const x = await f(); ok(`B respinto: ${n}`, x.s >= 400, `${x.s} ${x.x.slice(0, 110)}`);
}
r = await req(b, 'GET', `/storage/v1/object/documenti/${percorso}`); ok('dopo i tentativi il file resta illeggibile per B', r.s >= 400, String(r.s));
r = await req(b, 'POST', `/storage/v1/object/documenti/${viaggio}/antonio/${u()}.png`, new Uint8Array([1]), { 'content-type': 'image/png' }); ok('B non carica nella cartella di A', r.s >= 400, String(r.s));
r = await req(b, 'DELETE', `/storage/v1/object/documenti`, { prefixes: [percorso] }); info('B prova a cancellare il file di A', r.s, r.x); r = await req(a, 'GET', `/storage/v1/object/documenti/${percorso}`); ok('il file di A esiste ancora', r.s === 200);
r = await req(b, 'PATCH', `/rest/v1/record?id=eq.${docId}`, { eliminato: true }); ok('B: scrittura diretta sulla tabella respinta', r.s >= 400, `${r.s}`);

// nome occupato
const c = await nuovo();
r = await rpc(c, 'entra', { p_codice: 'PROVA-2026', p_persona: 'antonio' }); ok('nome occupato senza codice personale: respinto', r.j?.esito === 'nome_occupato', `${r.s} ${r.x}`);
r = await rpc(c, 'entra', { p_codice: 'PROVA-2026', p_persona: 'antonio', p_codice_personale: 'AAAA-AAAA' }); ok('codice personale sbagliato: respinto', r.j?.esito === 'codice_personale_errato', `${r.s} ${r.x}`);
r = await rpc(c, 'cambiamenti', {}); ok('dopo il rifiuto ancora nessun dato', !JSON.stringify(r.j).includes('segreto-finto'), `${r.s}`);
r = await rpc(c, 'entra', { p_codice: 'PROVA-2026', p_persona: 'antonio', p_codice_personale: codA }); ok('codice personale giusto: entra', r.j?.esito === 'ok', `${r.s}`);

// tentativi a raffica sul codice del gruppo
const d = await nuovo(); const esiti = [];
for (let i = 0; i < 25; i++) { const x = await rpc(d, 'persone_libere', { p_codice: 'NO' + i }); esiti.push(x.s + ':' + (x.j?.errore ?? x.j?.message ?? '')); }
info('25 codici sbagliati:', [...new Set(esiti)].join(' | ').slice(0, 300));
r = await rpc(d, 'persone_libere', { p_codice: 'PROVA-2026' }); info('subito dopo, codice giusto stesso utente:', r.s, r.x.slice(0, 120));
const e = await nuovo(); r = await rpc(e, 'persone_libere', { p_codice: 'PROVA-2026' }); info('codice giusto da un utente nuovo:', r.s, r.x.slice(0, 120));

// blocco generale: 200 tentativi sbagliati da utenti diversi
await fetch(S+'/__reset',{method:'POST'});
for (let k=0;k<26;k++){const t=await nuovo(); for(let i=0;i<8;i++) await rpc(t,'persone_libere',{p_codice:'NO'+k+i});}
const z = await nuovo(); r = await rpc(z,'persone_libere',{p_codice:'PROVA-2026'}); info('dopo 208 errori di estranei, un amico col codice giusto:', r.s, r.x.slice(0,80));
