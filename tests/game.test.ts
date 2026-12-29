import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/data/tuning';
import type { JunkId } from '../src/data/junk';
import { reelSpeed } from '../src/game/fishing';
import { seededRandom } from '../src/game/junkField';
import { start } from './player';

describe('partie simulée', () => {
  it('enchaîne lancer, prise et dépôt', async () => {
    const p = await start(1);
    const count = p.game.physics.junk.size;
    for (let i = 0; i < 10 && p.game.total === 0; i++) {
      p.cast({ x: 0.1, y: -0.8 });
      p.run(1.2);
      p.reel();
    }
    expect(p.game.total).toBe(1);
    const types = p.events.map((e) => e.type).filter((t) => t !== 'empty');
    expect(types.slice(-3)).toEqual(['caught', 'landed', 'deposited']);
    expect(p.game.physics.junk.size).toBe(count);
  });

  it('reste stable : fil tendu, tout dans le plan, positions finies', async () => {
    const p = await start(7, 12);
    for (let i = 0; i < 15; i++) {
      p.cast({ x: i % 2 ? 1 : -1, y: -0.6 });
      p.run(1);
      p.reel(i % 2 ? 6 : -6);
      const { x, y } = p.game.physics.hookCurrent;
      expect(Math.hypot(x, y)).toBeLessThan(TUNING.reel.topLine + 0.6);
    }
    for (const { current } of p.game.physics.junk.values()) {
      expect(Number.isFinite(current.x + current.y)).toBe(true);
      expect(Math.abs(current.x)).toBeLessThan(14);
    }
  });

  it('fait sentir le poids : la remontée réelle suit la vitesse prévue', async () => {
    const climb = async (type: JunkId) => {
      const p = await start(5);
      const { physics } = p.game;
      for (const item of [...physics.junk.values()]) physics.removeJunk(item);
      physics.addJunk(type, { x: 0, y: -11 }, 0.001, seededRandom(1));
      p.cast({ x: 0, y: -1 });
      expect(p.run(3, {}, 'caught')).toBe(true);
      p.run(1);
      const depth = Math.hypot(physics.hookCurrent.x, physics.hookCurrent.y);
      const before = p.elapsed;
      p.reel();
      const seconds = p.elapsed - before - TUNING.depositTime;
      const expected = (depth - TUNING.reel.topLine) / reelSpeed(type);
      expect(seconds / expected).toBeGreaterThan(0.85);
      expect(seconds / expected).toBeLessThan(1.25);
      return seconds;
    };
    const can = await climb('can');
    const tyre = await climb('tyre');
    const fridge = await climb('fridge');
    console.info(`Remontée : canette ${can.toFixed(1)} s, pneu ${tyre.toFixed(1)} s, frigo ${fridge.toFixed(1)} s`);
    expect(tyre).toBeGreaterThan(can * 1.4);
    expect(fridge).toBeGreaterThan(tyre * 1.3);
  });

  it('s’arrête quand on relâche', async () => {
    const p = await start(5);
    for (const item of [...p.game.physics.junk.values()]) p.game.physics.removeJunk(item);
    p.cast({ x: 0, y: -1 });
    p.run(2);
    p.run(1, { down: true, pressId: 50 });
    const depth = p.game.physics.hookCurrent.y;
    p.run(2, { pressId: 50 });
    expect(Math.abs(p.game.physics.hookCurrent.y - depth)).toBeLessThan(0.6);
  });

  it('garde le ciel rempli après une rotation de l’écran', async () => {
    const { game } = await start(3, 4);
    const inside = (half: number) => [...game.physics.junk.values()].filter((j) => Math.abs(j.current.x) <= half + 0.5).length;
    game.resize(18);
    expect(inside(18)).toBe(game.physics.junk.size);
    expect(inside(9)).toBeGreaterThan(game.physics.junk.size * 0.25);
    game.resize(4);
    expect(inside(4)).toBe(game.physics.junk.size);
  });

  it('rétrécir l’écran pendant qu’une équipe pêche ne casse rien', async () => {
    for (let seed = 0; seed < 8; seed++) {
      const p = await start(seed, 9);
      const { game } = p;
      game.economy.collect('bag');
      for (const id of ['reel', 'colleague', 'colleague', 'crane'] as const) {
        game.economy.credits = 1e6;
        expect(game.buy(id)).toHaveLength(1);
      }
      p.run(1.5 + seed * 0.3);
      expect(game.crew.some((c) => c.phase === 'down')).toBe(true);
      game.resize(4);
      p.run(8);
      expect(game.total).toBeGreaterThan(0);
    }
  }, 20_000);

  it('suit la largeur visible', async () => {
    const { game } = await start(3, 4);
    const narrow = game.physics.junk.size;
    game.resize(12);
    expect(game.physics.junk.size).toBeGreaterThan(narrow);
    expect(game.physics.junk.size).toBeLessThanOrEqual(TUNING.field.maxCount);
    game.resize(4);
    expect(game.physics.junk.size).toBe(narrow);
  });
});
