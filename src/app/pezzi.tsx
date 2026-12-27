import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { icona, type NomeIcona } from '../design/icone';
import { illustrazione, miniatura } from '../design/illustrazioni';
import { luminaria } from '../design/luminaria';
import { contaFino } from '../design/effetti';
import type { IllustrazioneId, Luogo, PersonaId } from '../tipi';
import { formattaEuro } from '../core';
import { apri, chiudi, foglio, messaggio, nomeDi, pagina, statoRete, store, uno, viaggio, type Pagina } from './stato';

export const Icona = ({ n, m = 22 }: { n: NomeIcona; m?: number }) => <span class="ico" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icona(n, m) }} />;
export const Illustra = ({ id, alt, classe = 'scena' }: { id: IllustrazioneId; alt?: string; classe?: string }) => <div class={classe} role={alt ? 'img' : undefined} aria-label={alt} aria-hidden={alt ? undefined : true} dangerouslySetInnerHTML={{ __html: illustrazione(id) }} />;
export const Luci = ({ archi, accese }: { archi?: number; accese?: number }) => <div class="luci" aria-hidden="true" dangerouslySetInnerHTML={{ __html: luminaria({ archi, accese }) }} />;

export function Euro({ c, segno }: { c: number; segno?: boolean }) {
  const r = useRef<HTMLSpanElement>(null), prima = useRef(c);
  const formato = (x: number) => (segno && x > 0 ? '+' : '') + formattaEuro(Math.round(x));
  useEffect(() => {
    if (r.current && prima.current !== c) contaFino(r.current, prima.current, c, formato);
    prima.current = c;
  }, [c]);
  return <span class="importo" ref={r}>{formato(c)}</span>;
}

export function Foglio() {
  const f = foglio.value, r = useRef<HTMLDivElement>(null);
  const giu = useRef<{ y: number } | null>(null);
  useEffect(() => {
    if (!f) return;
    const prima = document.activeElement as HTMLElement | null;
    r.current?.focus();
    document.body.classList.add('bloccato');
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return chiudi();
      if (e.key !== 'Tab' || !r.current) return;
      const t = [...r.current.querySelectorAll<HTMLElement>('button,a[href],input,select,textarea,summary')].filter((x) => !x.hasAttribute('disabled') && x.checkVisibility()), a = document.activeElement;
      const [primo, ultimo] = [t[0], t.at(-1)];
      if (!primo || !ultimo) return;
      if (e.shiftKey ? a === primo || a === r.current : a === ultimo) { e.preventDefault(); (e.shiftKey ? ultimo : primo).focus(); }
    };
    addEventListener('keydown', k);
    return () => { removeEventListener('keydown', k); document.body.classList.remove('bloccato'); prima?.focus?.(); };
  }, [f]);
  if (!f) return null;
  return (
    <div class="velo" onClick={(e) => e.target === e.currentTarget && chiudi()}>
      <div class="foglio" role="dialog" aria-modal="true" aria-label={f.titolo} tabIndex={-1} ref={r}>
        <button class="foglio-maniglia" aria-label="Chiudi" onClick={() => !giu.current && chiudi()}
          onPointerDown={(e) => { giu.current = { y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (giu.current && r.current) r.current.style.translate = `0 ${Math.max(0, e.clientY - giu.current.y)}px`; }}
          onPointerUp={(e) => { const d = giu.current ? e.clientY - giu.current.y : 0; giu.current = null; if (r.current) r.current.style.translate = ''; if (d > 90) chiudi(); }}
          onPointerCancel={() => { giu.current = null; if (r.current) r.current.style.translate = ''; }} />
        <div class="foglio-corpo"><div class="foglio-titolo"><h2>{f.titolo}</h2><button class="btn-icona" aria-label="Chiudi" onClick={chiudi}><Icona n="chiudi" /></button></div>{f.corpo}</div>
      </div>
    </div>
  );
}

export function Brindisi() {
  const m = messaggio.value;
  if (!m) return null;
  return (
    <div class="brindisi" role="status" key={m.n}>
      <span>{m.testo}</span>
      {m.annulla && <button onClick={() => { messaggio.value = null; m.annulla!(); }}>{m.tasto ?? 'Annulla'}</button>}
    </div>
  );
}

export function Scelta<T extends string>({ voci, valore, cambia, nome }: { voci: [T, ComponentChildren][]; valore: T; cambia: (v: T) => void; nome: string }) {
  return (
    <div class="scelta" role="tablist" aria-label={nome}>
      {voci.map(([k, t]) => <button type="button" role="tab" aria-selected={k === valore} onClick={() => cambia(k)} key={k}>{t}</button>)}
    </div>
  );
}
export function Persone({ scelte, cambia, tra, una, nome }: { scelte: PersonaId[]; cambia: (p: PersonaId[]) => void; tra: PersonaId[]; una?: boolean; nome: string }) {
  return (
    <div class="fila" role="group" aria-label={nome}>
      {tra.map((p) => <button type="button" class="chip" key={p} aria-pressed={scelte.includes(p)} onClick={() => cambia(una ? [p] : scelte.includes(p) ? scelte.filter((x) => x !== p) : [...scelte, p])}>{nomeDi(p)}</button>)}
    </div>
  );
}
export const Campo = ({ e, children, aiuto }: { e: string; children: ComponentChildren; aiuto?: string }) => <label class="campo"><span>{e}</span>{children}{aiuto && <small>{aiuto}</small>}</label>;
/** La finestra ad arco in testa a ogni sezione */
const FIGURE: Partial<Record<Pagina, IllustrazioneId>> = {
  spese: 'tavola', mappa: 'torre-a-mare', altro: 'bari-vecchia', guida: 'polignano', biglietti: 'castel-del-monte', prenotazioni: 'panzerotto',
  auto: 'strada', casa: 'casa', info: 'bari', storico: 'locorotondo', giochi: 'focaccia', impostazioni: 'alberobello',
};
export const Testata = ({ t, s, children, indietro }: { t: string; s?: ComponentChildren; children?: ComponentChildren; indietro?: boolean }) => (
  <header class="testata" data-foto={!!FIGURE[pagina.value]}>
    {indietro && <a class="btn-icona" href="#/altro" aria-label="Torna ad Altro"><Icona n="indietro" /></a>}
    <div class="testata-testo"><h1>{t}</h1>{s && <p>{s}</p>}</div>
    {children}
    {FIGURE[pagina.value] && <div class="testata-figura" aria-hidden="true" dangerouslySetInnerHTML={{ __html: miniatura(FIGURE[pagina.value]!) }} />}
  </header>
);
export const Vuoto = ({ icona: i, t, children }: { icona: NomeIcona; t: string; children?: ComponentChildren }) => <div class="vuoto"><Luci archi={3} accese={0} /><h3>{t}</h3>{children && <p>{children}</p>}</div>;

export const tel = (t: string) => `tel:${t.replace(/[^\d+]/g, '')}`;
/** La casa usa l'indirizzo vero, che sta solo nei dati privati del gruppo */
export const naviga = (l: Luogo) => {
  const privato = l.tipo === 'casa' ? uno('casa', 'casa')?.dati.indirizzo : undefined;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(l.tipo === 'casa' ? privato ?? `${l.lat},${l.lon}` : [l.nome, l.indirizzo, l.citta].filter(Boolean).join(', '))}`;
};
export const whatsapp = (testo: string, numero?: string) => `https://wa.me/${numero ? numero.replace(/\D/g, '').replace(/^(3\d{8,9})$/, '39$1') : ''}?text=${encodeURIComponent(testo)}`;
/** I link inseriti da chi usa l'app possono contenere di tutto: passano solo questi */
export const sicuro = (h: string) => (/^(https?:\/\/|tel:\+?\d|mailto:|geo:)/i.test(h.trim()) ? h.trim() : undefined);
export const Esterno = ({ h, children, ...p }: { h: string; children: ComponentChildren; class?: string; 'aria-label'?: string }) => <a href={sicuro(h)} target={h.startsWith('http') ? '_blank' : undefined} rel="noopener" {...p}>{children}</a>;

export function useModulo<T extends object>(iniziale: T) {
  const [v, set] = useState<T>(iniziale);
  return { v, set, m: <K extends keyof T>(k: K, x: T[K]) => set((p) => ({ ...p, [k]: x })) };
}
export const Tondo = ({ p }: { p: PersonaId }) => <span class="persona" data-n={String(viaggio.persone.findIndex((x) => x.id === p) + 1)} aria-hidden="true">{nomeDi(p)[0]}</span>;
function Rifiutate() {
  const l = store.rifiutate();
  return <><ul class="lista">{l.map((r) => <li class="riga" key={r.op}><span class="riga-testo"><strong>{r.messaggio}</strong><small>{(() => { const d = store.uno(r.tipo, r.id)?.dati as Record<string, unknown> | undefined; return String(d?.descrizione ?? d?.titolo ?? d?.testo ?? r.tipo); })()}. Riprova, oppure riapri la voce e correggila.</small></span></li>)}</ul>
    <div class="foglio-azioni"><button class="btn" onClick={async () => { await store.scartaRifiutate(); chiudi(); }}>Lascia perdere</button><button class="btn btn-primario" onClick={async () => { await store.riprovaRifiutate().catch(() => {}); chiudi(); }}>Riprova</button></div></>;
}
export function StatoRete() {
  const s = statoRete.value;
  const t = s.errore ?? (s.inCoda ? `${s.inCoda} ${s.inCoda === 1 ? 'modifica' : 'modifiche'} da inviare` : !s.rete ? 'Offline' : store.modalita === 'locale' ? 'Solo su questo telefono' : 'Aggiornato');
  return <button class="stato-rete" data-stato={s.errore ? 'errore' : s.inCoda ? 'coda' : s.rete ? 'ok' : 'offline'} onClick={() => (store.rifiutate().length ? apri('Modifiche non accettate', <Rifiutate />) : void store.sincronizza().catch(() => {}))} aria-label={`${t}. Tocca per sincronizzare`}>{t}</button>;
}
