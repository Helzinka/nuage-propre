import { describe, expect, it } from 'vitest';
import { UPGRADE_IDS, UPGRADES } from '../src/data/upgrades';
import { CrewMember, type CrewTarget } from '../src/game/crew';
import { Economy } from '../src/game/economy';
import { Fishing, reelSpeed } from '../src/game/fishing';

/** Récolte à débit constant et renvoie la propreté finale. */
function clean(e: Economy, seconds: number, perSecond: number): number {
  for (let t = 0; t < seconds; t++) {
    for (let i = 0; i < perSecond; i++) e.collect('bag');
    e.update(1);
  }
  return e.clean;
}

describe('économie', () => {
  it('paie de mieux en mieux', () => {
    const e = new Economy();
    const first = e.collect('fridge');
    let last = e.yield;
    for (let i = 0; i < 40; i++) {
      e.collect('fridge');
      expect(e.yield).toBeGreaterThan(last);
      last = e.yield;
    }
    expect(e.collect('fridge')).toBeGreaterThan(first);
  });

  it('débite le bon prix, par ordre de déblocage et jusqu’au maximum', () => {
    const e = new Economy();
    expect(e.buy('reel')).toBe(false);
    e.collect('bag');
    e.credits = 1e9;
    expect(e.buy('crane')).toBe(false);
    for (const id of UPGRADE_IDS) {
      for (let level = 0; level < UPGRADES[id].maxLevel; level++) {
        const [before, cost] = [e.credits, e.cost(id)];
        expect(e.buy(id)).toBe(true);
        expect(e.credits).toBe(before - cost);
      }
      expect(e.buy(id)).toBe(false);
    }
  });

  it('effet rebond : à débit égal, le ciel finit toujours par se salir', () => {
    const e = new Economy();
    const early = clean(e, 30, 1);
    const late = clean(e, 600, 1);
    expect(late).toBeLessThan(early / 2);
    // Nettoyer plus fort soulage…
    const boosted = clean(e, 20, 8);
    expect(boosted).toBeGreaterThan(late * 1.5);
    // … mais ne tient pas.
    expect(clean(e, 600, 8)).toBeLessThan(boosted / 2);
  });

  it('ne salit pas le ciel avant la première prise', () => {
    const e = new Economy();
    const start = e.clean;
    e.update(60);
    expect(e.clean).toBe(start);
  });
});

it('le moulinet motorisé remonte sans maintenir', () => {
  const f = new Fishing();
  const idle = { down: false, pressId: 1, cancelled: false, pull: { x: 0, y: -0.8 }, slide: 0 };
  f.motor = 1;
  f.update(0.016, { ...idle, down: true }, { x: 0, y: -0.9 });
  f.update(0.016, idle, { x: 0, y: -0.9 });
  const line = f.line;
  f.update(0.016, idle, { x: 0, y: -line / 2 });
  expect(f.line).toBe(line);
  f.update(0.016, idle, { x: 0, y: -line });
  expect(f.line).toBeLessThan(line);
  expect(reelSpeed('can', 3)).toBeGreaterThan(reelSpeed('can', 1));
});

describe('équipes', () => {
  const item = (id: number, type: CrewTarget['type'], x: number): CrewTarget => ({
    id, type, current: { x, y: -7 }, taken: false,
  });
  const run = (member: CrewMember, junk: CrewTarget[], seconds = 30) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      const dropped = member.update(1 / 60, 1, junk);
      if (dropped) return dropped.id;
    }
    return null;
  };

  it('le collègue prend du léger, la grue du lourd', () => {
    const junk = () => [item(1, 'can', -4), item(2, 'fridge', 4), item(3, 'can', 4), item(4, 'fridge', -4)];
    expect(run(new CrewMember('colleague', 0), junk())).toBe(1);
    expect(run(new CrewMember('crane', 0), junk())).toBe(2);
  });

  it('change de cible si on la lui prend', () => {
    const junk = [item(1, 'can', -4), item(2, 'can', -5.5)];
    const member = new CrewMember('colleague', 0);
    run(member, junk, 1);
    junk[0]!.taken = true;
    expect(run(member, junk)).toBe(2);
  });
});
