import { TUNING } from '../src/data/tuning';
import { Game } from '../src/game/game';
import { seededRandom } from '../src/game/junkField';
import type { GameEvent, PointerInput, Vec2 } from '../src/game/types';

/** Joue sans écran, avec la vraie physique. */
export class Player {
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

export const start = async (seed: number, halfWidth = 4.6) =>
  new Player(await Game.create(halfWidth, seededRandom(seed)));
