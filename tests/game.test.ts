import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/data/tuning';
import type { JunkId } from '../src/data/junk';
import { reelSpeed } from '../src/game/fishing';
import { Game } from '../src/game/game';
import { seededRandom } from '../src/game/junkField';
import type { GameEvent, PointerInput, Vec2 } from '../src/game/types';

/** Joue sans écran, avec la vraie physique. */
class Player {
  events: GameEvent[] = [];
  elapsed = 0;
  private press = 0;
  constructor(readonly game: Game) {}

  run(seconds: number, input: Partial<PointerInput> = {}, until?: GameEvent['type']): boolean {
    for (let i = 0; i < seconds / TUNING.step; i++) {
      this.elapsed += TUNING.step;
      const events = this.game.step({
        down: false, pressId: this.press, cancelled: false, pull: { x: 0, y: 0 }, slide: 0, ...input,
      });
      this.events.push(...events);
      if (until && events.some((e) => e.type === until)) return true;
    }
    return false;
  }

  cast(pull: Vec2): void {
    this.press++;
    this.run(0.2, { down: true, pull });
    this.run(TUNING.step, { pull });
  }

  /** Maintient jusqu'en haut ; vrai si une prise est déposée. */
  reel(slide = 0): boolean {
    this.press++;
    for (let i = 0; i < 40 / TUNING.step; i++) {
      this.run(TUNING.step, { down: true, slide });
      const last = this.events.at(-1)?.type;
      if (last === 'empty') return false;
      if (last === 'deposited') return true;
    }
    throw new Error('La ligne n’est jamais remontée');
  }
}

const start = async (seed: number, halfWidth = 4.6) =>
  new Player(await Game.create(halfWidth, seededRandom(seed)));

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

  it('remonter à vide reste rare, même sans viser', async () => {
    let caught = 0;
    const casts = 100;
    for (let seed = 0; seed < 10; seed++) {
      const p = await start(seed);
      const random = seededRandom(seed + 100);
      for (let i = 0; i < casts / 10; i++) {
        p.cast({ x: random() * 0.8 - 0.4, y: -0.5 - random() * 0.5 });
        p.run(0.8);
        if (p.reel()) caught++;
      }
    }
    const rate = caught / casts;
    console.info(`Prises sans viser : ${Math.round(rate * 100)} %`);
    expect(rate).toBeGreaterThan(0.85);
    expect(rate).toBeLessThan(1);
  }, 20_000);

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
