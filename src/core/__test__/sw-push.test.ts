import { expect, it, vi } from 'vitest';
import { installaPush } from '../sw-push';

function finto(finestre: object[] = []) {
  const ascolta: Record<string, (e: unknown) => void> = {};
  const sw = {
    addEventListener: (n: string, f: (e: unknown) => void) => { ascolta[n] = f; },
    registration: { scope: 'https://x.test/app/', showNotification: vi.fn(async () => {}) },
    clients: { matchAll: async () => finestre, openWindow: vi.fn(async () => null) },
  };
  installaPush(sw as unknown as ServiceWorkerGlobalScope, { icona: 'i.png' });
  const manda = async (n: string, e: object) => { let p: Promise<unknown> = Promise.resolve(); ascolta[n]!({ ...e, waitUntil: (x: Promise<unknown>) => { p = x; } }); await p; };
  const tocca = (attivita: string | null) => manda('notificationclick', { notification: { close: () => {}, data: { attivita } } });
  return { sw, manda, tocca };
}
const finestra = (campi: object = {}) => ({ url: 'https://x.test/app/#oggi', focused: false, visibilityState: 'hidden', postMessage: vi.fn(), focus: vi.fn(async () => {}), ...campi });

it('mostra la notifica, anche quando il messaggio è vuoto o illeggibile', async () => {
  const { sw, manda } = finto();
  await manda('push', { data: { json: () => ({ titolo: 'Tra 30 minuti: Trani', testo: 'Ore 15:30', etichetta: 'attivita-trani', attivita: 'trani' }) } });
  expect(sw.registration.showNotification).toHaveBeenLastCalledWith('Tra 30 minuti: Trani', expect.objectContaining({ body: 'Ore 15:30', tag: 'attivita-trani', icon: 'i.png', data: { attivita: 'trani' } }));
  await manda('push', { data: null });
  await manda('push', { data: { json: () => { throw new SyntaxError('no'); } } });
  expect(sw.registration.showNotification).toHaveBeenCalledTimes(3);
  expect(sw.registration.showNotification).toHaveBeenLastCalledWith('Puglia in viaggio', expect.anything());
});

it('al tocco: porta avanti la finestra aperta, altrimenti ne apre una sull’attività', async () => {
  const altra = finestra({ url: 'https://x.test/altro/' }), nascosta = finestra(), visibile = finestra({ visibilityState: 'visible' });
  const a = finto([altra, nascosta, visibile]);
  await a.tocca('trani');
  expect(visibile.postMessage).toHaveBeenCalledWith({ tipo: 'apri-attivita', attivita: 'trani' });
  expect(visibile.focus).toHaveBeenCalled();
  for (const f of [altra, nascosta]) expect(f.postMessage).not.toHaveBeenCalled();
  expect(a.sw.clients.openWindow).not.toHaveBeenCalled();

  const b = finto([altra]);
  await b.tocca('cena bari');
  expect(b.sw.clients.openWindow).toHaveBeenLastCalledWith('https://x.test/app/#attivita=cena%20bari');
  await b.tocca(null);
  expect(b.sw.clients.openWindow).toHaveBeenLastCalledWith('https://x.test/app/');
});
