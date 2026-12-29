import { seededRandom } from '../src/game/junkField';
import { start } from './player';

/** Part des lancers qui rapportent quelque chose quand on ne vise pas. */
export async function catchRate(seeds: number[], castsPerSeed = 20): Promise<number> {
  let caught = 0;
  for (const seed of seeds) {
    const p = await start(seed);
    const random = seededRandom(seed + 100);
    for (let i = 0; i < castsPerSeed; i++) {
      p.cast({ x: random() * 0.8 - 0.4, y: -0.5 - random() * 0.5 });
      p.run(0.8);
      if (p.reel()) caught++;
    }
  }
  return caught / (seeds.length * castsPerSeed);
}
