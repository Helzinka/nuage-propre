import { impactOf, JUNK_TYPES, type JunkId } from '../data/junk';
import { scaled, TUNING } from '../data/tuning';
import { ECONOMY } from '../data/upgrades';
import type { PointerInput, Vec2 } from './types';

/** ready : au repos ; aiming : on tire ; out : fil dehors ; depositing : la prise vole vers la benne. */
export type Phase = 'ready' | 'aiming' | 'out' | 'depositing';

export interface Cast {
  velocity: Vec2;
  line: number;
  power: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Comme une fronde : on part à l'opposé du geste, mais toujours vers le bas. */
export function castFromPull(pull: Vec2): Cast | null {
  const { minPull, line, speed, maxAngle } = TUNING.cast;
  const power = Math.min(1, Math.hypot(pull.x, pull.y));
  if (power < minPull) return null;
  const angle = clamp(Math.atan2(-pull.x, Math.abs(pull.y)), -maxAngle, maxAngle);
  const v = lerp(speed.min, speed.max, power);
  return {
    power,
    line: lerp(line.min, line.max, power),
    velocity: { x: Math.sin(angle) * v, y: -Math.cos(angle) * v },
  };
}

/** Trajectoire prévue, du bout de la canne jusqu'au fil tendu. */
export function previewCast(cast: Cast, count: number): Vec2[] {
  const path: Vec2[] = [];
  const { step, gravity, hook } = TUNING;
  let x = 0;
  let y = 0;
  let { x: vx, y: vy } = cast.velocity;
  for (let i = 0; i < 600 && Math.hypot(x, y) < cast.line; i++) {
    const damping = 1 / (1 + step * hook.linearDamping);
    vx *= damping;
    vy = (vy - gravity * step) * damping;
    x += vx * step;
    y += vy * step;
    path.push({ x, y });
  }
  return Array.from({ length: count }, (_, i) => path[Math.floor(((i + 1) / count) * (path.length - 1))]!);
}

export const reelSpeed = (junk: JunkId | null, motor = 0) =>
  (TUNING.reel.speed * (1 + ECONOMY.reelBonus * motor)) / (1 + (junk ? JUNK_TYPES[junk].drag : 0));

export interface FishingSignals {
  cast?: Cast;
  /** La ligne vient d'arriver en haut. */
  arrived?: boolean;
  /** Le dépôt vient de se terminer. */
  deposited?: JunkId;
}

/** Règles du geste, sans physique ni rendu. */
export class Fishing {
  phase: Phase = 'ready';
  /** Niveau du moulinet motorisé ; à partir de 1, il remonte sans qu'on maintienne. */
  motor = 0;
  line: number = TUNING.reel.topLine;
  caught: JunkId | null = null;
  pull: Vec2 = { x: 0, y: 0 };
  reeling = false;
  /** Position horizontale visée pendant la remontée. */
  steerX: number | null = null;
  depositProgress = 0;
  /** Avancement dans le coup de moulinet, de 0 à 1. */
  stroke = 0;

  private dived = false;
  private motorOn = false;
  private usedPress = 0;
  private steerPress = 0;
  private steerFrom = 0;

  update(dt: number, input: PointerInput, hook: Vec2): FishingSignals {
    if (this.phase === 'ready') {
      // Un appui qui a servi à remonter ne déclenche pas un nouveau lancer.
      if (input.down && input.pressId !== this.usedPress) {
        this.phase = 'aiming';
        this.usedPress = input.pressId;
      }
    }

    switch (this.phase) {
      case 'aiming':
        return this.aim(input);
      case 'out':
        return this.reel(dt, input, hook);
      case 'depositing':
        return this.deposit(dt);
      default:
        return {};
    }
  }

  /** Une seule prise à la fois ; le fil se tend là où l'objet a été touché. */
  catch(junk: JunkId, hook: Vec2): boolean {
    if (this.phase !== 'out' || this.caught) return false;
    this.caught = junk;
    this.line = Math.hypot(hook.x, hook.y) + scaled(TUNING.feel.catchSlack, impactOf(junk));
    this.stroke = 0;
    return true;
  }

  private aim(input: PointerInput): FishingSignals {
    if (input.pressId !== this.usedPress || input.cancelled) {
      this.reset();
      return {};
    }
    this.pull = { ...input.pull };
    if (input.down) return {};
    const cast = castFromPull(this.pull);
    this.reset();
    if (!cast) return {};
    this.phase = 'out';
    this.dived = false;
    this.motorOn = false;
    this.line = cast.line;
    return { cast };
  }

  private reel(dt: number, input: PointerInput, hook: Vec2): FishingSignals {
    const distance = Math.hypot(hook.x, hook.y);
    this.dived ||= this.caught !== null || distance > TUNING.reel.minDive;
    // Le moteur attend une prise ou le bout du fil.
    this.motorOn ||= this.motor > 0 && (this.caught !== null || distance > this.line - 0.4);
    this.reeling = this.dived && (input.down || this.motorOn);
    if (input.down) this.usedPress = input.pressId;
    if (!this.reeling) {
      this.steerX = null;
      return {};
    }
    if (input.down && input.pressId !== this.steerPress) {
      this.steerPress = input.pressId;
      this.steerFrom = hook.x;
      this.line = Math.min(this.line, Math.max(distance, TUNING.reel.topLine));
    }
    // Un objet lourd monte par à-coups ; la vitesse moyenne ne change pas.
    this.stroke = (this.stroke + dt * TUNING.feel.heaveRate) % 1;
    const heave = this.caught ? TUNING.feel.heave * impactOf(this.caught) : 0;
    const effort = 1 + heave * Math.sin(this.stroke * Math.PI * 2);
    const wound = this.line - reelSpeed(this.caught, this.motor) * effort * dt;
    this.line = Math.max(TUNING.reel.topLine, wound, Math.min(this.line, distance - TUNING.reel.maxLead));
    const reach = this.line * TUNING.steer.reach;
    this.steerX = input.down ? clamp(this.steerFrom + input.slide, -reach, reach) : null;

    if (this.line > TUNING.reel.topLine || distance > TUNING.reel.topLine + 0.4) return {};
    this.reeling = false;
    this.steerX = null;
    this.phase = this.caught ? 'depositing' : 'ready';
    return { arrived: true };
  }

  private deposit(dt: number): FishingSignals {
    this.depositProgress = Math.min(1, this.depositProgress + dt / TUNING.depositTime);
    if (this.depositProgress < 1 || !this.caught) return {};
    const deposited = this.caught;
    this.reset();
    return { deposited };
  }

  private reset(): void {
    this.phase = 'ready';
    this.caught = null;
    this.pull = { x: 0, y: 0 };
    this.line = TUNING.reel.topLine;
    this.depositProgress = 0;
  }
}
