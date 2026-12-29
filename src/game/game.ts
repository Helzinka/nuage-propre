import { TUNING } from '../data/tuning';
import { CREW, type CrewId, type UpgradeId } from '../data/upgrades';
import { CrewMember } from './crew';
import { Economy } from './economy';
import { Fishing } from './fishing';
import { junkCount, pickJunk, pickSpot, type Random } from './junkField';
import { Physics, type JunkBody } from './physics';
import type { GameEvent, PointerInput } from './types';

const isCrew = (id: UpgradeId): id is CrewId => id in CREW;

/** Relie les règles, l'économie et la physique. Ne connaît ni l'écran ni la 3D. */
export class Game {
  static async create(halfWidth: number, random: Random = Math.random): Promise<Game> {
    return new Game(await Physics.create(), halfWidth, random);
  }

  readonly fishing = new Fishing();
  readonly economy = new Economy();
  readonly crew: CrewMember<JunkBody>[] = [];
  total = 0;
  held: JunkBody | null = null;

  private constructor(
    readonly physics: Physics,
    private halfWidth: number,
    private readonly random: Random,
  ) {
    this.fill(-halfWidth, halfWidth);
  }

  /** La nappe de déchets suit la largeur visible. */
  resize(halfWidth: number): void {
    const before = this.halfWidth;
    if (halfWidth === before) return;
    this.halfWidth = halfWidth;
    if (halfWidth > before) {
      // On complète seulement les bords découverts.
      this.fill(before, halfWidth);
      return;
    }
    this.physics.stretch(halfWidth / before);
    for (const item of this.physics.junk.values()) {
      if (this.missing() >= 0) break;
      if (!item.taken) this.physics.removeJunk(item);
    }
  }

  buy(id: UpgradeId): GameEvent[] {
    if (!this.economy.buy(id)) return [];
    const level = this.economy.levels[id];
    if (id === 'reel') this.fishing.motor = level;
    if (isCrew(id) && level <= CREW[id].rest.length) this.crew.push(new CrewMember(id, level - 1));
    return [{ type: 'bought', upgrade: id, level }];
  }

  step(input: PointerInput): GameEvent[] {
    const { fishing, physics, economy } = this;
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
    if (signals.deposited && this.held) {
      events.push(this.deposit(this.held, 'player'));
      this.held = null;
    }
    for (const member of this.crew) {
      const dropped = member.update(TUNING.step, economy.levels[member.kind], physics.junk.values(), this.halfWidth);
      if (dropped) events.push(this.deposit(dropped, member.kind));
      // Le déchet pend sous le crochet.
      else member.load?.carryTo(member.hook.x, member.hook.y - 0.45);
    }
    economy.update(TUNING.step);
    this.replenish();

    const canCatch = fishing.phase === 'out' && !this.held;
    const touched = physics.step(fishing.line, fishing.steerX, canCatch, this.halfWidth);
    if (touched && fishing.catch(touched.type, physics.hookCurrent)) {
      physics.attach(touched);
      this.held = touched;
      events.push({ type: 'caught', junk: touched.type, at: { x: touched.current.x, y: touched.current.y } });
    }
    return events;
  }

  private deposit(item: JunkBody, by: 'player' | CrewId): GameEvent {
    this.physics.removeJunk(item);
    this.total += 1;
    return { type: 'deposited', junk: item.type, total: this.total, gain: this.economy.collect(item.type), by };
  }

  private missing(): number {
    return junkCount(this.halfWidth, this.economy.clean) - this.physics.junk.size;
  }

  /** De nouveaux déchets montent de la ville. */
  private replenish(): void {
    if (this.missing() > 0) this.add(() => (this.random() * 2 - 1) * this.halfWidth, true);
  }

  /** Remplit d'un coup la bande située entre deux distances du centre. */
  private fill(from: number, to: number): void {
    const side = () => (from < 0 || this.random() < 0.5 ? 1 : -1);
    while (this.missing() > 0) this.add(() => side() * (from + (to - from) * this.random()), false);
  }

  private add(x: () => number, rising: boolean): void {
    const { driftSpeed, spawnY } = TUNING.field;
    const present = [...this.physics.junk.values()];
    const type = pickJunk(this.random, present.map((j) => j.type));
    const spot = pickSpot(type, x, present.map((j) => j.current), this.random);
    const speed = driftSpeed.min + (driftSpeed.max - driftSpeed.min) * this.random();
    const drift = this.random() < 0.5 ? -speed : speed;
    this.physics.addJunk(type, rising ? { x: spot.x, y: spawnY } : spot, drift, this.random, spot.y);
  }
}
