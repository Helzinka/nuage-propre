import { JUNK_IDS, JUNK_TYPES, type JunkId } from '../data/junk';
import { TUNING } from '../data/tuning';
import type { Vec2 } from './types';

export type Random = () => number;

/** Générateur reproductible (mulberry32), pour des tests stables. */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tirage pondéré ; un type déjà présent devient moins probable, pour garder un ciel varié. */
export function pickJunk(random: Random, present: readonly JunkId[] = []): JunkId {
  const weight = (id: JunkId) => JUNK_TYPES[id].frequency / (1 + present.filter((p) => p === id).length);
  let roll = random() * JUNK_IDS.reduce((sum, id) => sum + weight(id), 0);
  for (const id of JUNK_IDS) {
    roll -= weight(id);
    if (roll < 0) return id;
  }
  return JUNK_IDS[0]!;
}

/** Nombre de déchets visés : le ciel se remplit quand la propreté baisse. */
export function junkCount(halfWidth: number, clean: number): number {
  const [low, high] = TUNING.field.density;
  return Math.min(TUNING.field.maxCount, Math.round(halfWidth * 2 * (high + (low - high) * clean)));
}

/** Hauteur d'apparition : la plus éloignée des voisins parmi quelques essais. */
export function pickSpot(type: JunkId, xs: () => number, others: readonly Vec2[], random: Random): Vec2 {
  const { top, bottom } = TUNING.field;
  const [min, max] = JUNK_TYPES[type].depth;
  let best: Vec2 = { x: 0, y: 0 };
  let bestGap = -1;
  for (let i = 0; i < 8; i++) {
    const spot = { x: xs(), y: top + (bottom - top) * (min + (max - min) * random()) };
    const gap = others.reduce((g, o) => Math.min(g, Math.hypot(o.x - spot.x, o.y - spot.y)), Infinity);
    if (gap > bestGap) {
      best = spot;
      bestGap = gap;
    }
  }
  return best;
}
