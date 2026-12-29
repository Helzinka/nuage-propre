import { describe, expect, it } from 'vitest';
import { JUNK_IDS, type JunkId } from '../src/data/junk';
import { TEXTS } from '../src/data/texts';
import { TUNING } from '../src/data/tuning';
import { castFromPull, Fishing, previewCast, reelSpeed } from '../src/game/fishing';
import type { PointerInput } from '../src/game/types';

const input = (over: Partial<PointerInput> = {}): PointerInput => ({
  down: false, pressId: 0, cancelled: false, pull: { x: 0, y: 0 }, slide: 0, ...over,
});
const top = { x: 0, y: -TUNING.reel.topLine };
const deep = { x: 1, y: -8 };

function castOut(): Fishing {
  const f = new Fishing();
  f.update(0.016, input({ down: true, pressId: 1 }), top);
  f.update(0.016, input({ pressId: 1, pull: { x: 0, y: -0.8 } }), top);
  return f;
}

describe('lancer', () => {
  it('part à l’opposé du geste et toujours vers le bas', () => {
    expect(castFromPull({ x: 0.5, y: 0.5 })!.velocity.x).toBeLessThan(0);
    expect(castFromPull({ x: -0.5, y: -0.5 })!.velocity.x).toBeGreaterThan(0);
    for (const y of [-1, 0, 1]) expect(castFromPull({ x: 0.9, y })!.velocity.y).toBeLessThan(0);
  });

  it('va plus profond quand on tire plus fort, avec un plafond', () => {
    const line = (p: number) => castFromPull({ x: 0, y: -p })!.line;
    expect(line(0.8)).toBeGreaterThan(line(0.3));
    expect(line(5)).toBe(TUNING.cast.line.max);
  });

  it('prévoit une trajectoire qui s’arrête au bout du fil', () => {
    const cast = castFromPull({ x: 0.3, y: -0.6 })!;
    const last = previewCast(cast, 12).at(-1)!;
    expect(Math.hypot(last.x, last.y)).toBeCloseTo(cast.line, 0);
  });
});

describe('règles du geste', () => {
  it('annule un geste trop court ou interrompu', () => {
    const f = new Fishing();
    f.update(0.016, input({ down: true, pressId: 1 }), top);
    expect(f.phase).toBe('aiming');
    expect(f.update(0.016, input({ pressId: 1, pull: { x: 0, y: -0.05 } }), top)).toEqual({});
    expect(f.phase).toBe('ready');
    f.update(0.016, input({ down: true, pressId: 2 }), top);
    f.update(0.016, input({ pressId: 2, cancelled: true, pull: { x: 0, y: -1 } }), top);
    expect(f.phase).toBe('ready');
  });

  it('ne remonte que si on maintient', () => {
    const f = castOut();
    const before = f.line;
    f.update(0.1, input({ pressId: 1 }), deep);
    expect(f.line).toBe(before);
    f.update(0.1, input({ down: true, pressId: 2 }), deep);
    expect(f.line).toBeLessThan(before);
  });

  it('ignore un appui trop rapide après le lancer, puis remonte', () => {
    const f = castOut();
    const line = f.line;
    const hold = input({ down: true, pressId: 2 });
    f.update(0.016, hold, { x: 0, y: -0.2 });
    expect([f.phase, f.line]).toEqual(['out', line]);
    f.update(0.016, hold, deep);
    expect(f.line).toBeLessThan(line);
  });

  it('laisse remonter une prise faite tout près du nuage', () => {
    const f = castOut();
    f.catch('bag', { x: 0, y: -2 });
    f.update(0.1, input({ down: true, pressId: 2 }), { x: 0, y: -2 });
    expect(f.reeling).toBe(true);
  });

  it('dirige l’hameçon depuis sa position au moment de l’appui', () => {
    const f = castOut();
    f.update(0.016, input({ down: true, pressId: 2, slide: 0 }), deep);
    expect(f.steerX).toBe(1);
    f.update(0.016, input({ down: true, pressId: 2, slide: -3 }), deep);
    expect(f.steerX).toBe(-2);
  });

  it('garde la première prise', () => {
    const f = castOut();
    expect(f.catch('can', deep)).toBe(true);
    expect(f.catch('fridge', deep)).toBe(false);
    expect(f.caught).toBe('can');
  });

  it('remonte les objets lourds plus lentement', () => {
    expect(reelSpeed('fridge')).toBeLessThan(reelSpeed('tyre'));
    expect(reelSpeed('tyre')).toBeLessThan(reelSpeed('bag'));
    expect(reelSpeed('bag')).toBeLessThan(reelSpeed(null));
  });

  it('un objet lourd laisse plus de mou et monte par à-coups', () => {
    const speeds = (junk: JunkId) => {
      const f = castOut();
      f.catch(junk, deep);
      const slack = f.line - Math.hypot(deep.x, deep.y);
      const steps = Array.from({ length: 30 }, () => {
        const before = f.line;
        f.update(1 / 60, input({ down: true, pressId: 2 }), { x: 0, y: -before });
        return before - f.line;
      }).slice(1);
      return { slack, spread: Math.max(...steps) / Math.min(...steps) };
    };
    const bag = speeds('bag');
    const fridge = speeds('fridge');
    expect(fridge.slack).toBeGreaterThan(bag.slack * 2);
    expect(fridge.spread).toBeGreaterThan(bag.spread * 2);
  });

  it('dépose la prise, puis exige un nouvel appui pour relancer', () => {
    const f = castOut();
    f.catch('can', deep);
    const hold = input({ down: true, pressId: 2 });
    f.update(0.016, hold, deep);
    f.update(5, hold, { x: 0, y: -1.5 });
    expect(f.update(5, hold, top)).toEqual({ arrived: true });
    expect(f.phase).toBe('depositing');
    expect(f.update(1, hold, top)).toEqual({ deposited: 'can' });
    f.update(0.016, hold, top);
    expect(f.phase).toBe('ready');
    f.update(0.016, input({ down: true, pressId: 3 }), top);
    expect(f.phase).toBe('aiming');
  });
});

it('chaque déchet a un nom', () => {
  for (const id of JUNK_IDS) expect(TEXTS.junk[id]).toBeTruthy();
});
