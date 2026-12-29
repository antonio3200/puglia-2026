import { expect, it } from 'vitest';
import { FOTO } from '../foto';
import { GUIDE } from '../guide';

const FILE = Object.keys(import.meta.glob('/public/foto/*.webp')).map((x) => x.split('/').pop());

it('ogni foto ha la sua sosta, il file, l’autore e la licenza', () => {
  const soste = new Set(Object.entries(GUIDE).flatMap(([t, g]) => g.vedi.map((x) => `${t}:${x.id}`)));
  for (const [k, f] of Object.entries(FOTO)) {
    expect(soste.has(k), k).toBe(true);
    expect(FILE.includes(`${k.replace(':', '-')}.webp`), k).toBe(true);
    expect(f.autore && f.pagina.startsWith('https://commons.wikimedia.org/'), k).toBeTruthy();
    expect(f.licenza === 'pubblico dominio' || /^CC/.test(f.licenza) && f.lurl.startsWith('https://creativecommons.org/'), k).toBe(true);
  }
  expect(FILE).toHaveLength(Object.keys(FOTO).length);
});
