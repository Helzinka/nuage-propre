import { expect, it } from 'vitest';
import { catchRate } from './catchRate';

// Réparti en trois fichiers pour tourner en parallèle.
it('remonter à vide reste rare, même sans viser (3/3)', async () => {
  const rate = await catchRate([10, 11, 12, 13, 14]);
  console.info(`Prises sans viser : ${Math.round(rate * 100)} %`);
  expect(rate).toBeGreaterThan(0.8);
}, 20_000);
