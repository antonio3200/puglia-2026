import { expect, it } from 'vitest';
import { estraiInvito } from './invito';
it('dal link intero o dal solo invito', () => {
  expect(estraiInvito(' https://esempio.vercel.app/?i=PROVA-2026 ')).toBe('PROVA-2026');
  expect(estraiInvito('https://esempio.vercel.app/?ora=x&i=PROVA-2026#/oggi')).toBe('PROVA-2026');
  expect(estraiInvito('prova 2026')).toBe('prova 2026');
});
