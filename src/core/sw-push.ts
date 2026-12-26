// Notifiche nel service worker. Uso: import { installaPush } from './core/sw-push'; installaPush(self);

/** Quello che manda la funzione "invia-notifiche". */
interface Messaggio { titolo: string; testo: string; etichetta?: string; attivita?: string | null }

/** Messaggio che riceve l'app già aperta quando si tocca una notifica: { tipo: 'apri-attivita', attivita } */
export interface ApriAttivita { tipo: 'apri-attivita'; attivita: string | null }

export function installaPush(sw: ServiceWorkerGlobalScope, opzioni: { icona?: string; distintivo?: string } = {}): void {
  sw.addEventListener('push', (evento) => {
    let m: Messaggio = { titolo: 'Vacanza Bari 2026', testo: "Apri l'app per vedere le novità" };
    try { m = { ...m, ...(evento.data?.json() as Messaggio) }; } catch { /* messaggio vuoto o illeggibile: si mostra comunque, su iPhone è obbligatorio */ }
    evento.waitUntil(sw.registration.showNotification(m.titolo, {
      body: m.testo, lang: 'it', tag: m.etichetta, icon: opzioni.icona, badge: opzioni.distintivo, data: { attivita: m.attivita ?? null },
    }));
  });

  sw.addEventListener('notificationclick', (evento) => {
    evento.notification.close();
    const attivita = (evento.notification.data as { attivita?: string | null } | null)?.attivita ?? null;
    evento.waitUntil((async () => {
      const finestre = (await sw.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => c.url.startsWith(sw.registration.scope));
      const finestra = finestre.find((c) => c.focused) ?? finestre.find((c) => c.visibilityState === 'visible') ?? finestre[0];
      if (finestra) {
        finestra.postMessage({ tipo: 'apri-attivita', attivita } satisfies ApriAttivita);
        try { await finestra.focus(); return; } catch { /* il browser non lo permette: si apre una finestra nuova */ }
      }
      await sw.clients.openWindow(sw.registration.scope + (attivita ? `#attivita=${encodeURIComponent(attivita)}` : ''));
    })());
  });
}
