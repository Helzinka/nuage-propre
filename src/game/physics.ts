import RAPIER from '@dimforge/rapier3d-compat';
import { impactOf, JUNK_TYPES, type JunkId } from '../data/junk';
import { scaled, TUNING } from '../data/tuning';
import type { Vec2 } from './types';

export interface Pose {
  x: number;
  y: number;
  rotation: { x: number; y: number; z: number; w: number };
}

const readPose = (body: RAPIER.RigidBody): Pose => {
  const p = body.translation();
  return { x: p.x, y: p.y, rotation: body.rotation() };
};

export class JunkBody {
  previous: Pose;
  current: Pose;
  taken = false;
  constructor(
    readonly id: number,
    readonly type: JunkId,
    readonly body: RAPIER.RigidBody,
    readonly collider: RAPIER.Collider,
    public drift: number,
    public homeY: number,
    readonly phase: number,
  ) {
    this.previous = this.current = readPose(body);
  }

  /** Porté par une équipe : hors de la simulation, suit son hameçon. */
  carryTo(x: number, y: number): void {
    if (this.body.isEnabled()) this.body.setEnabled(false);
    this.previous = this.current;
    this.current = { ...this.current, x, y };
  }
}

/** Monde Rapier : hameçon et déchets. Le fil n'est qu'une distance maximale, pas une corde simulée. */
export class Physics {
  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics();
  }

  readonly junk = new Map<number, JunkBody>();
  hookPrevious: Pose;
  hookCurrent: Pose;

  private readonly world = new RAPIER.World({ x: 0, y: -TUNING.gravity, z: 0 });
  private readonly rodTip: RAPIER.RigidBody;
  private readonly hook: RAPIER.RigidBody;
  private readonly hookSensor: RAPIER.Collider;
  private line: number = TUNING.reel.topLine;
  private lineJoint: RAPIER.ImpulseJoint | null = null;
  private catchJoint: RAPIER.ImpulseJoint | null = null;
  private held: JunkBody | null = null;
  private nextId = 1;
  private time = 0;

  private constructor() {
    this.world.timestep = TUNING.step;
    this.world.numSolverIterations = 8;
    this.rodTip = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.hook = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(0, -TUNING.reel.topLine, 0)
        .enabledTranslations(true, true, false)
        .lockRotations()
        .setLinearDamping(TUNING.hook.linearDamping)
        .setCanSleep(false),
    );
    this.hookSensor = this.world.createCollider(
      RAPIER.ColliderDesc.ball(TUNING.hook.catchRadius).setSensor(true).setMass(TUNING.hook.mass),
      this.hook,
    );
    this.hookPrevious = this.hookCurrent = readPose(this.hook);
  }

  addJunk(type: JunkId, at: Vec2, drift: number, random: () => number, homeY = at.y): JunkBody {
    const { halfSize: [hx, hy, hz], mass } = JUNK_TYPES[type];
    const angle = (random() - 0.5) * 1.6;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(at.x, at.y, 0)
        .setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) })
        .setAngvel({ x: (random() - 0.5) * 0.4, y: (random() - 0.5) * 0.8, z: (random() - 0.5) * 0.6 })
        .enabledTranslations(true, true, false)
        .setGravityScale(0)
        .setCanSleep(false),
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz).setMass(mass).setRestitution(0.3).setFriction(0.3),
      body,
    );
    const item = new JunkBody(this.nextId++, type, body, collider, drift, homeY, random() * Math.PI * 2);
    this.junk.set(item.id, item);
    return item;
  }

  removeJunk(item: JunkBody): void {
    if (item === this.held) this.release();
    // Une équipe peut encore le viser : elle doit changer de cible.
    item.taken = true;
    this.world.removeRigidBody(item.body);
    this.junk.delete(item.id);
  }

  launch(velocity: Vec2): void {
    this.hook.setTranslation({ x: 0, y: 0, z: 0 }, true);
    this.hook.setLinvel({ ...velocity, z: 0 }, true);
  }

  /** Accroche un déchet par son point le plus proche de l'hameçon. */
  attach(item: JunkBody): void {
    const h = this.hook.translation();
    const point = item.collider.projectPoint(h, false)?.point ?? item.body.translation();
    const c = item.body.translation();
    const q = item.body.rotation();
    // On ramène le point d'accroche dans le repère du déchet (rotation inverse).
    const local = rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: point.x - c.x, y: point.y - c.y, z: 0 });
    item.body.setGravityScale(1, true);
    item.body.setLinearDamping(0.3);
    item.body.setAngularDamping(0.9);
    this.catchJoint = this.world.createImpulseJoint(
      RAPIER.JointData.spherical({ x: 0, y: -0.22, z: 0 }, local),
      this.hook,
      item.body,
      true,
    );
    this.held = item;
    item.taken = true;
    const drop = scaled(TUNING.feel.catchDrop, impactOf(item.type));
    for (const body of [this.hook, item.body]) {
      const v = body.linvel();
      body.setLinvel({ x: v.x * 0.5, y: Math.min(v.y, 0) * 0.3 - drop, z: 0 }, true);
    }
  }

  /** Décroche la prise et la sort de la simulation : le rendu l'emmène dans la benne. */
  release(): void {
    if (this.catchJoint) this.world.removeImpulseJoint(this.catchJoint, true);
    this.held?.body.setEnabled(false);
    this.catchJoint = null;
    this.held = null;
  }

  /** Avance d'un pas et renvoie le déchet touché le plus proche, si l'hameçon peut attraper. */
  step(line: number, steerX: number | null, canCatch: boolean, halfWidth: number): JunkBody | null {
    this.time += TUNING.step;
    this.windIn(line);
    this.setLine(line);
    this.steer(steerX);
    for (const item of this.junk.values()) {
      if (item !== this.held && item.body.isEnabled()) this.float(item, canCatch, halfWidth);
    }
    this.world.step();

    this.hookPrevious = this.hookCurrent;
    this.hookCurrent = readPose(this.hook);
    for (const item of this.junk.values()) {
      if (!item.body.isEnabled()) continue;
      item.previous = item.current;
      item.current = readPose(item.body);
      // Passage d'un bord à l'autre : ne pas interpoler la téléportation.
      if (Math.abs(item.current.x - item.previous.x) > 2) item.previous = item.current;
    }
    return canCatch ? this.touched() : null;
  }

  dispose(): void {
    this.world.free();
  }

  /**
   * Fait remonter l'hameçon à la vitesse du moulinet. Le lien « rope » seul rattrape au plus 3 u/s :
   * on règle donc la vitesse le long du fil, la même pour la prise afin de garder son balancement.
   */
  private windIn(line: number): void {
    const speed = (this.line - line) / TUNING.step;
    this.line = line;
    const p = this.hook.translation();
    const distance = Math.hypot(p.x, p.y);
    if (speed <= 0 || distance < line) return;
    const v = this.hook.linvel();
    const nx = p.x / distance;
    const ny = p.y / distance;
    const change = -speed - (v.x * nx + v.y * ny);
    if (change >= 0) return;
    for (const body of [this.hook, this.held?.body]) {
      const w = body?.linvel();
      if (w) body!.setLinvel({ x: w.x + nx * change, y: w.y + ny * change, z: 0 }, true);
    }
  }

  /** Étire ou resserre la nappe quand la largeur visible change. */
  stretch(ratio: number): void {
    for (const item of this.junk.values()) {
      if (item === this.held || !item.body.isEnabled()) continue;
      const p = item.body.translation();
      item.body.setTranslation({ x: p.x * ratio, y: p.y, z: 0 }, true);
      item.previous = item.current = readPose(item.body);
    }
  }

  private setLine(length: number): void {
    // Rapier ne permet pas de changer la longueur d'un lien « rope » : on le recrée.
    if (this.lineJoint) this.world.removeImpulseJoint(this.lineJoint, true);
    const origin = { x: 0, y: 0, z: 0 };
    this.lineJoint = this.world.createImpulseJoint(
      RAPIER.JointData.rope(length, origin, origin),
      this.rodTip,
      this.hook,
      true,
    );
  }

  private steer(target: number | null): void {
    this.hook.resetForces(true);
    if (target === null) return;
    const { stiffness, damping, maxForce } = TUNING.steer;
    const mass = TUNING.hook.mass + (this.held ? JUNK_TYPES[this.held.type].mass : 0);
    const force = mass * (stiffness * (target - this.hook.translation().x) - damping * this.hook.linvel().x);
    this.hook.addForce({ x: Math.min(maxForce, Math.max(-maxForce, force)), y: 0, z: 0 }, true);
  }

  private float(item: JunkBody, assist: boolean, halfWidth: number): void {
    const p = item.body.translation();
    const v = item.body.linvel();
    const edge = halfWidth + 1.2;
    if (p.x * Math.sign(item.drift) > edge) {
      item.body.setTranslation({ x: -Math.sign(item.drift) * edge, y: item.homeY, z: 0 }, true);
      return;
    }
    let tx = item.drift;
    const { riseSpeed } = TUNING.field;
    const rise = Math.min(riseSpeed, Math.max(-riseSpeed, (item.homeY - p.y) * 0.5));
    let ty = rise + Math.sin(this.time * 0.8 + item.phase) * 0.18;
    let blend = 1.5 * TUNING.step;
    if (assist) {
      const h = this.hook.translation();
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < TUNING.hook.assistRadius && d > 0.01) {
        tx = (dx / d) * TUNING.hook.assistSpeed;
        ty = (dy / d) * TUNING.hook.assistSpeed;
        blend = 10 * TUNING.step;
      }
    }
    item.body.setLinvel({ x: v.x + (tx - v.x) * blend, y: v.y + (ty - v.y) * blend, z: 0 }, true);
  }

  private touched(): JunkBody | null {
    const h = this.hook.translation();
    let best: JunkBody | null = null;
    let bestDistance = Infinity;
    this.world.intersectionPairsWith(this.hookSensor, (other) => {
      for (const item of this.junk.values()) {
        if (item.collider.handle !== other.handle) continue;
        const p = item.body.translation();
        const d = Math.hypot(p.x - h.x, p.y - h.y);
        if (d < bestDistance) {
          best = item;
          bestDistance = d;
        }
      }
    });
    return best;
  }
}

function rotate(q: Pose['rotation'], v: { x: number; y: number; z: number }) {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + q.y * tz - q.z * ty,
    y: v.y + q.w * ty + q.z * tx - q.x * tz,
    z: v.z + q.w * tz + q.x * ty - q.y * tx,
  };
}
