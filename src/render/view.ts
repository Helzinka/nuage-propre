import * as THREE from 'three';
import { impactOf, JUNK_TYPES, type JunkId } from '../data/junk';
import { scaled, TUNING } from '../data/tuning';
import { castFromPull, previewCast } from '../game/fishing';
import type { Game } from '../game/game';
import type { JunkBody, Pose } from '../game/physics';
import type { GameEvent } from '../game/types';
import { createCity } from './city';
import { createCrewModule, CrewView } from './crewView';
import { createJunkModel } from './junkModels';
import { LineView } from './line';
import { Spring } from './spring';
import { createHook, createStation } from './station';

/** Angle de plongée. Avec la station tournée de 45°, on obtient la vue isométrique. */
const PITCH = Math.PI / 6;
/** Portion de ciel visible en hauteur ; la largeur suit l'écran. */
interface Frame {
  top: number;
  bottom: number;
}
const ALONE: Frame = { top: 5, bottom: -13.4 };
/** Cadre élargi dès qu'un module voisin existe. */
const CREWED: Frame = { top: 9.6, bottom: -14.6 };
const MAX_PIXEL_RATIO = 1.75;
const PREVIEW_DOTS = 12;
const BITS = 28;

interface Bit {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
}

export class View {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera();
  private readonly station = createStation();
  private readonly hook = createHook();
  private readonly line = new LineView();
  private readonly models = new Map<number, THREE.Object3D>();
  private readonly preview: THREE.InstancedMesh;
  private readonly bitsMesh: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  private readonly landing = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private readonly dummy = new THREE.Object3D();
  private readonly from = new THREE.Quaternion();
  private readonly to = new THREE.Quaternion();
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly rodTilt = new Spring(220, 17);
  private readonly rodBend = new Spring(260, 11);
  private readonly sink = new Spring(130, 9);
  private readonly squash = new Spring(420, 14);
  private readonly shake = new Spring(900, 22);
  private readonly city = createCity(PITCH, ALONE.bottom);
  private readonly crew: CrewView[] = [];
  private frame: Frame = { ...ALONE };
  private goal: Frame = ALONE;
  private aspect = 1;
  private height = 1;
  private nextBit = 0;
  private twang = 0;
  private time = 0;
  private pop = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    // Le ciel est un dégradé CSS derrière le canvas.
    this.renderer.setClearColor(0x000000, 0);

    const distance = 60;
    this.camera.position.set(0, Math.sin(PITCH) * distance, Math.cos(PITCH) * distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.near = 1;
    this.camera.far = 140;

    const sun = new THREE.DirectionalLight('#fff6e2', 2.1);
    sun.position.set(-4, 8, 6);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b8c6bd', 1.9), sun);

    this.preview = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.11),
      new THREE.MeshBasicMaterial({ color: '#4c8a63' }),
      PREVIEW_DOTS,
    );
    this.bitsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshLambertMaterial(), BITS);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 28), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    this.ring.visible = false;
    this.preview.frustumCulled = this.bitsMesh.frustumCulled = false;
    this.preview.visible = this.bitsMesh.visible = false;
    this.scene.add(this.city, this.station.root, this.hook, this.line.mesh, this.preview, this.bitsMesh, this.ring);
  }

  /** Demi-largeur du ciel visible, une fois le recul de la caméra terminé. */
  get halfWidth(): number {
    return ((this.goal.top - this.goal.bottom) * this.aspect) / 2;
  }

  /** Unités du monde pour un pixel CSS. */
  get unitsPerPixel(): number {
    return (this.frame.top - this.frame.bottom) / this.height;
  }

  resize(width: number, height: number): void {
    this.aspect = width / height;
    this.height = height;
    this.frameCamera(0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
  }

  /** Position de la benne à l'écran, de 0 à 1, pour y placer un texte. */
  dumpsterOnScreen(): { x: number; y: number } {
    const p = this.station.dumpsterMouth.clone().project(this.camera);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  handle(event: GameEvent): void {
    if (event.type === 'cast') {
      this.rodTilt.kick(9 + event.power * 9);
      this.rodBend.kick(-6 * event.power);
      this.sink.kick(-1.2 * event.power);
    }
    if (event.type === 'caught') {
      const impact = impactOf(event.junk);
      this.pop = 1;
      this.twang = 0.12 + 0.3 * impact;
      this.rodBend.kick(6 + 16 * impact);
      this.sink.kick(-1.5 - 5 * impact);
      this.jolt(impact);
      const at = new THREE.Vector3(event.at.x, event.at.y, 0.9);
      this.burst(at, JUNK_TYPES[event.junk].color, 6 + Math.round(8 * impact), 3 + 3 * impact);
      this.ring.position.copy(at);
      this.ring.quaternion.copy(this.camera.quaternion);
      this.ring.userData = { life: 1, size: 0.9 + 1.5 * impact };
    }
    if (event.type === 'landed') {
      this.rodBend.kick(-8);
      this.twang = 0.1;
    }
    if (event.type === 'bought') {
      this.sink.kick(-5);
      this.jolt(0.5);
      if (event.upgrade !== 'reel') this.goal = CREWED;
    }
    if (event.type === 'deposited' && event.by !== 'player') {
      // Discret : ce n'est pas ton geste.
      this.squash.kick(3);
      this.burst(this.station.dumpsterMouth, JUNK_TYPES[event.junk].color, 4, 3);
      return;
    }
    if (event.type === 'deposited') {
      const impact = impactOf(event.junk);
      this.squash.kick(6 + 9 * impact);
      this.sink.kick(-2.5 - 7 * impact);
      this.jolt(impact);
      const mouth = this.station.dumpsterMouth;
      this.burst(mouth, JUNK_TYPES[event.junk].color, 8 + Math.round(6 * impact), 4 + 3 * impact);
      this.burst(mouth, '#ffd84d', 6, 5);
    }
  }

  private jolt(impact: number): void {
    // Vitesse initiale qui donne à peu près l'amplitude voulue au ressort.
    if (!this.calm.matches) this.shake.kick(-scaled(TUNING.feel.shake, impact) * 42);
  }

  private burst(at: THREE.Vector3, color: string, count: number, speed: number): void {
    const tint = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random()) / count) * Math.PI * 2;
      const slot = this.nextBit++ % BITS;
      this.bits[slot] = {
        position: at.clone(),
        velocity: new THREE.Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed + 2.5, Math.sin(angle * 3)),
        life: 0.45 + Math.random() * 0.3,
      };
      this.bitsMesh.setColorAt(slot, tint);
    }
    if (this.bitsMesh.instanceColor) this.bitsMesh.instanceColor.needsUpdate = true;
  }

  private frameCamera(offset: number): void {
    const { top, bottom } = this.frame;
    const half = ((top - bottom) * this.aspect) / 2;
    const side = offset * 0.35;
    Object.assign(this.camera, { left: -half + side, right: half + side, top: top - offset, bottom: bottom - offset });
    this.camera.updateProjectionMatrix();
  }

  /** alpha : avancement entre les deux derniers pas de simulation. */
  render(game: Game, alpha: number, dt: number): void {
    const { fishing, physics } = game;
    this.time += dt;
    const zoom = 1 - Math.exp(-dt * 2.5);
    this.frame.top += (this.goal.top - this.frame.top) * zoom;
    this.frame.bottom += (this.goal.bottom - this.frame.bottom) * zoom;
    this.city.position.y = (this.frame.bottom - ALONE.bottom) / Math.cos(PITCH);
    // La secousse continue pendant l'arrêt sur image : c'est elle qui le rend violent.
    this.frameCamera(this.shake.update(0, dt));
    this.animateStation(game, dt);
    this.animateCrew(game, alpha, dt);

    this.place(this.hook, physics.hookPrevious, physics.hookCurrent, alpha);
    this.pop = Math.max(0, this.pop - dt * 4);
    this.hook.scale.setScalar(1 + this.pop * 0.9);

    const seen = new Set<number>();
    for (const item of physics.junk.values()) {
      seen.add(item.id);
      const model = this.modelFor(item.id, item.type);
      const carrier = this.crew.find((c) => c.member.load === item);
      if (carrier) this.placeCarried(model, item, carrier, alpha, dt);
      else if (item === game.held && fishing.phase === 'depositing') {
        this.flyToDumpster(model, this.landing.set(item.current.x, item.current.y, 0), fishing.depositProgress, dt);
      }
      else {
        this.place(model, item.previous, item.current, alpha);
        model.scale.setScalar(item === game.held ? 1 + this.pop * 0.5 : 1);
      }
    }
    for (const [id, model] of this.models) {
      if (seen.has(id)) continue;
      this.scene.remove(model);
      this.models.delete(id);
    }

    const distance = Math.hypot(this.hook.position.x, this.hook.position.y);
    this.twang *= Math.exp(-dt * 6);
    const load = game.held && fishing.phase === 'out' ? impactOf(game.held.type) : 0;
    this.line.update(this.tip, this.hook.position, Math.max(0, fishing.line - distance), Math.sin(this.time * 75) * this.twang, load);
    this.showPreview(game);
    this.animateFeedback(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private modelFor(id: number, type: JunkId): THREE.Object3D {
    let model = this.models.get(id);
    if (!model) {
      model = createJunkModel(type);
      this.models.set(id, model);
      this.scene.add(model);
    }
    return model;
  }

  private place(object: THREE.Object3D, a: Pose, b: Pose, t: number): void {
    object.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 0);
    this.from.set(a.rotation.x, a.rotation.y, a.rotation.z, a.rotation.w);
    this.to.set(b.rotation.x, b.rotation.y, b.rotation.z, b.rotation.w);
    object.quaternion.slerpQuaternions(this.from, this.to, t);
  }

  private placeCarried(model: THREE.Object3D, item: JunkBody, carrier: CrewView, alpha: number, dt: number): void {
    const { member } = carrier;
    if (member.phase === 'drop') {
      carrier.project(member.rest.x, member.rest.y - 0.45, this.landing);
      this.flyToDumpster(model, this.landing, member.dropProgress, dt);
      return;
    }
    this.place(model, item.previous, item.current, alpha);
    model.position.copy(carrier.hook.position);
    model.position.y -= 0.45;
    model.scale.setScalar(1);
  }

  private flyToDumpster(model: THREE.Object3D, from: THREE.Vector3, t: number, dt: number): void {
    // Monte vite, plane, puis s'écrase dans la benne.
    model.position.lerpVectors(from, this.station.dumpsterMouth, t);
    model.position.y += 2.9 * (1 - (2 * t - 1) ** 2);
    model.rotation.z += dt * 7;
    model.scale.setScalar(1 - 0.35 * t ** 4);
  }

  private animateCrew(game: Game, alpha: number, dt: number): void {
    for (const member of game.crew.slice(this.crew.length)) {
      if (!this.crew.some((c) => c.member.kind === member.kind)) this.scene.add(createCrewModule(member.kind));
      const crew = new CrewView(member);
      this.crew.push(crew);
      this.scene.add(crew.root);
    }
    for (const crew of this.crew) crew.update(alpha, dt);
  }

  private animateStation(game: Game, dt: number): void {
    const { rod, bends, reel, worker, root, tip } = this.station;
    const { phase, pull, reeling, caught, stroke } = game.fishing;
    const load = phase === 'out' && caught ? impactOf(caught) : 0;
    const effort = reeling ? Math.sin(stroke * Math.PI * 2) * load : 0;

    const aim = phase === 'aiming' ? Math.min(1, Math.hypot(pull.x, pull.y)) : 0;
    rod.rotation.x = this.rodTilt.update(-0.85 * aim - (reeling ? 0.08 + 0.3 * load : 0) - effort * 0.18, dt);
    const bend = this.rodBend.update(load * 1.5 + effort * 0.5 - aim * 0.3, dt);
    for (const segment of bends) segment.rotation.x = bend / bends.length;
    if (reeling) reel.rotation.x -= dt * (18 - 11 * load) * (1 + effort * 0.75);

    // L'agent s'arc-boute et la station s'enfonce sous le poids.
    worker.rotation.x = -0.28 * load - effort * 0.12 + aim * 0.1;
    root.position.y = this.sink.update(-0.45 * load, dt);
    root.updateWorldMatrix(true, true);
    tip.getWorldPosition(this.tip);
  }

  private showPreview(game: Game): void {
    const cast = game.fishing.phase === 'aiming' ? castFromPull(game.fishing.pull) : null;
    this.preview.visible = cast !== null;
    if (!cast) return;
    previewCast(cast, PREVIEW_DOTS).forEach((p, i) => {
      this.dummy.position.set(p.x, p.y, 0.8);
      this.dummy.scale.setScalar(i === PREVIEW_DOTS - 1 ? 2.2 : 1);
      this.dummy.updateMatrix();
      this.preview.setMatrixAt(i, this.dummy.matrix);
    });
    this.preview.instanceMatrix.needsUpdate = true;
  }

  private animateFeedback(dt: number): void {
    const squash = Math.max(-0.35, Math.min(0.45, this.squash.update(0, dt)));
    this.station.dumpster.scale.set(1 + squash, 1 - squash, 1 + squash);

    const ring = this.ring.userData as { life?: number; size?: number };
    ring.life = Math.max(0, (ring.life ?? 0) - dt * 4);
    this.ring.visible = ring.life > 0;
    this.ring.scale.setScalar(0.3 + (ring.size ?? 1) * (1 - ring.life ** 2));
    this.ring.material.opacity = ring.life;

    this.bitsMesh.visible = this.bits.some((b) => b.life > 0);
    if (!this.bitsMesh.visible) return;
    this.bits.forEach((b, i) => {
      b.life = Math.max(0, b.life - dt);
      b.velocity.y -= 14 * dt;
      b.position.addScaledVector(b.velocity, dt);
      this.dummy.position.copy(b.position);
      this.dummy.scale.setScalar(Math.max(0.001, b.life * 2));
      this.dummy.updateMatrix();
      this.bitsMesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.bitsMesh.instanceMatrix.needsUpdate = true;
  }
}
