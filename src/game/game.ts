import { TUNING } from '../data/tuning';
import { Fishing } from './fishing';
import { junkCount, pickJunk, pickSpot, type Random } from './junkField';
import { Physics, type JunkBody } from './physics';
import type { GameEvent, PointerInput } from './types';

/** Relie les règles du geste et la physique. Ne connaît ni l'écran ni la 3D. */
export class Game {
  static async create(halfWidth: number, random: Random = Math.random): Promise<Game> {
    return new Game(await Physics.create(), halfWidth, random);
  }

  readonly fishing = new Fishing();
  total = 0;
  held: JunkBody | null = null;

  private constructor(
    readonly physics: Physics,
    private halfWidth: number,
    private readonly random: Random,
  ) {
    this.populate(true);
  }

  /** La nappe de déchets suit la largeur visible. */
  resize(halfWidth: number): void {
    if (halfWidth === this.halfWidth) return;
    this.physics.stretch(halfWidth / this.halfWidth);
    this.halfWidth = halfWidth;
    this.populate(true);
  }

  step(input: PointerInput): GameEvent[] {
    const { fishing, physics } = this;
    const events: GameEvent[] = [];
    const signals = fishing.update(TUNING.step, input, physics.hookCurrent);

    if (signals.cast) {
      physics.launch(signals.cast.velocity);
      events.push({ type: 'cast', power: signals.cast.power });
    }
    if (signals.arrived) {
      if (this.held) {
        physics.release();
        events.push({ type: 'landed', junk: this.held.type });
      } else {
        events.push({ type: 'empty' });
      }
    }
    if (signals.deposited) {
      if (this.held) physics.removeJunk(this.held);
      this.held = null;
      this.total += 1;
      this.populate(false);
      events.push({ type: 'deposited', junk: signals.deposited, total: this.total });
    }

    const canCatch = fishing.phase === 'out' && !this.held;
    const touched = physics.step(fishing.line, fishing.steerX, canCatch, this.halfWidth);
    if (touched && fishing.catch(touched.type, physics.hookCurrent)) {
      physics.attach(touched);
      this.held = touched;
      events.push({ type: 'caught', junk: touched.type, at: { x: touched.current.x, y: touched.current.y } });
    }
    return events;
  }

  /** filling : couvrir tout le ciel ; sinon les nouveaux déchets entrent par les bords. */
  private populate(filling: boolean): void {
    const { junk } = this.physics;
    const target = junkCount(this.halfWidth);
    for (const item of junk.values()) {
      if (junk.size <= target) break;
      if (item !== this.held) this.physics.removeJunk(item);
    }
    while (junk.size < target) {
      const { min, max } = TUNING.field.driftSpeed;
      const direction = this.random() < 0.5 ? -1 : 1;
      const present = [...junk.values()];
      const type = pickJunk(this.random, present.map((j) => j.type));
      const others = present.map((j) => j.current);
      const x = filling
        ? () => (this.random() * 2 - 1) * this.halfWidth
        : () => -direction * (this.halfWidth + 1);
      const spot = pickSpot(type, x, others, this.random);
      this.physics.addJunk(type, spot, direction * (min + (max - min) * this.random()), this.random);
    }
  }
}
