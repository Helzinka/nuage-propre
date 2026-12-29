import { JUNK_TYPES, type JunkId } from '../data/junk';
import { TUNING } from '../data/tuning';
import { CREW, type CrewId, type CrewType } from '../data/upgrades';
import type { Vec2 } from './types';

/** Ce qu'une équipe a besoin de savoir d'un déchet : pas de physique ici. */
export interface CrewTarget {
  readonly id: number;
  readonly type: JunkId;
  readonly current: Vec2;
  /** Pris par le joueur ou par une équipe. */
  taken: boolean;
}

type CrewPhase = 'rest' | 'down' | 'up' | 'drop';

const ARRIVED = 0.2;

/** Un collègue ou une grue : descend vers un déchet, le remonte, le jette, recommence. */
export class CrewMember<T extends CrewTarget = CrewTarget> {
  phase: CrewPhase = 'rest';
  previous: Vec2;
  hook: Vec2;
  load: T | null = null;
  /** Avancement du vol vers la benne, de 0 à 1. */
  dropProgress = 0;

  readonly rest: Vec2;
  private readonly spec: CrewType;
  private target: T | null = null;
  private wait: number;
  /** On ne pêche pas hors de l'écran. */
  private halfWidth = Infinity;

  constructor(
    readonly kind: CrewId,
    readonly index: number,
  ) {
    this.spec = CREW[kind];
    const [x, y] = this.spec.rest[index]!;
    this.rest = { x, y };
    this.hook = this.previous = this.rest;
    // Départs décalés, pour ne pas pêcher tous en cadence.
    this.wait = 0.6 + index * 0.7;
  }

  /** Renvoie le déchet qui vient de tomber dans la benne. */
  update(dt: number, level: number, junk: Iterable<T>, halfWidth = Infinity): T | null {
    this.halfWidth = halfWidth;
    this.previous = this.hook;
    const speed = this.spec.speed * (1 + this.spec.levelBonus * (level - 1));
    switch (this.phase) {
      case 'rest':
        this.wait -= dt;
        if (this.wait <= 0 && (this.target = this.choose(junk))) this.phase = 'down';
        return null;
      case 'down':
        // Déchet pris par un autre, disparu ou hors de portée : on en choisit un nouveau.
        if (!this.target || !this.accepts(this.target)) this.target = this.choose(junk);
        if (!this.target) {
          this.phase = 'up';
        } else if (this.moveTo(this.target.current, speed * dt)) {
          this.load = this.target;
          this.load.taken = true;
          this.target = null;
          this.phase = 'up';
        }
        return null;
      case 'up': {
        const drag = this.load ? JUNK_TYPES[this.load.type].drag : 0;
        if (!this.moveTo(this.rest, (speed * 1.3 * dt) / (1 + drag * 0.5))) return null;
        this.phase = this.load ? 'drop' : 'rest';
        this.wait = this.spec.pause;
        return null;
      }
      case 'drop': {
        this.dropProgress += dt / TUNING.depositTime;
        if (this.dropProgress < 1) return null;
        const dropped = this.load;
        this.load = null;
        this.dropProgress = 0;
        this.phase = 'rest';
        return dropped;
      }
    }
  }

  private accepts({ type, current, taken }: T): boolean {
    const [min, max] = this.spec.mass;
    const { mass } = JUNK_TYPES[type];
    return (
      !taken &&
      mass >= min &&
      mass <= max &&
      Math.abs(current.x - this.rest.x) <= this.spec.reach &&
      Math.abs(current.x) <= this.halfWidth &&
      current.y < TUNING.field.top + 1 &&
      current.y > TUNING.field.bottom - 1
    );
  }

  private choose(junk: Iterable<T>): T | null {
    let best: T | null = null;
    let bestDistance = Infinity;
    for (const item of junk) {
      if (!this.accepts(item)) continue;
      const distance = Math.hypot(item.current.x - this.hook.x, item.current.y - this.hook.y);
      if (distance < bestDistance) {
        best = item;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Avance l'hameçon ; vrai une fois arrivé. */
  private moveTo(to: Vec2, step: number): boolean {
    const dx = to.x - this.hook.x;
    const dy = to.y - this.hook.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= Math.max(step, ARRIVED)) {
      this.hook = { x: to.x, y: to.y };
      return true;
    }
    this.hook = { x: this.hook.x + (dx / distance) * step, y: this.hook.y + (dy / distance) * step };
    return false;
  }
}
