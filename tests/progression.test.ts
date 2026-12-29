import { expect, it } from 'vitest';
import { TUNING } from '../src/data/tuning';
import { UPGRADE_IDS } from '../src/data/upgrades';
import { start } from './player';

/** Joueur moyen : lance, remonte, souffle un peu, achète dès qu'il peut le moins cher. */
it('une partie avance au bon rythme', async () => {
  const p = await start(2);
  const { game } = p;
  const bought: { name: string; at: number; before: number }[] = [];
  const skies: number[] = [];
  while (p.elapsed < 720 && !UPGRADE_IDS.every((id) => game.economy.isMaxed(id))) {
    p.cast({ x: Math.sin(p.elapsed) * 0.4, y: -0.8 });
    p.run(0.9);
    p.reel();
    p.run(0.5);
    skies.push(game.economy.clean);
    const next = UPGRADE_IDS.filter((id) => game.economy.canBuy(id)).sort((a, b) => game.economy.cost(a) - game.economy.cost(b))[0];
    if (next) {
      bought.push({ name: `${next} ${game.economy.levels[next] + 1}`, at: p.elapsed, before: game.economy.clean });
      if (game.buy(next).length === 0) throw new Error('Achat refusé');
      if (next !== 'reel') game.resize(5.4);
    }
  }
  const { economy } = game;
  console.info(
    bought.map((b) => `${b.name} à ${Math.round(b.at)} s (ciel ${Math.round(b.before * 100)} %)`).join('\n') +
      `\nFin ${Math.round(p.elapsed)} s, rendement x${economy.yield.toFixed(1)}, ciel ${Math.round(economy.clean * 100)} %, ` +
      `max ${Math.round(Math.max(...skies) * 100)} %, ${game.total} déchets, ${economy.credits} crédits`,
  );
  const at = (name: string) => bought.find((b) => b.name === name)?.at ?? Infinity;
  expect(at('reel 1')).toBeGreaterThan(25);
  expect(at('reel 1')).toBeLessThan(90);
  expect(at('colleague 1')).toBeLessThan(200);
  expect(at('crane 1')).toBeLessThan(360);
  expect(Math.max(...skies)).toBeLessThan(0.9);
  expect(economy.clean).toBeLessThan(0.45);
  expect(game.physics.junk.size).toBeLessThanOrEqual(TUNING.field.maxCount);
}, 40_000);
