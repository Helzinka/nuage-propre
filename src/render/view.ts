import * as THREE from 'three';
import type { JunkId } from '../data/junk';
import { castFromPull, previewCast } from '../game/fishing';
import type { Game } from '../game/game';
import type { JunkBody, Pose } from '../game/physics';
import type { GameEvent } from '../game/types';
import { createCity } from './city';
import { createJunkModel } from './junkModels';
import { LineView } from './line';
import { createHook, createStation } from './station';

/** Angle de plongée. Avec la station tournée de 45°, on obtient la vue isométrique. */
const PITCH = Math.PI / 6;
/** Portion de ciel visible en hauteur ; la largeur suit l'écran. */
const VIEW = { top: 4.4, bottom: -13.4 };
const MAX_PIXEL_RATIO = 1.75;
const PREVIEW_DOTS = 12;
const BITS = 16;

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
  private rodTilt = 0;
  private rodSpeed = 0;
  private bump = 0;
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
    this.bitsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshLambertMaterial({ color: '#ffd84d' }), BITS);
    this.preview.frustumCulled = this.bitsMesh.frustumCulled = false;
    this.preview.visible = this.bitsMesh.visible = false;
    this.scene.add(createCity(PITCH, VIEW.bottom), this.station.root, this.hook, this.line.mesh, this.preview, this.bitsMesh);
  }

  /** Demi-largeur du ciel visible, en unités du monde. */
  static halfWidth(width: number, height: number): number {
    return ((VIEW.top - VIEW.bottom) * (width / height)) / 2;
  }

  /** Unités du monde pour un pixel CSS. */
  static unitsPerPixel(height: number): number {
    return (VIEW.top - VIEW.bottom) / height;
  }

  resize(width: number, height: number): void {
    const half = View.halfWidth(width, height);
    Object.assign(this.camera, { left: -half, right: half, top: VIEW.top, bottom: VIEW.bottom });
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
  }

  /** Position de la benne à l'écran, de 0 à 1, pour y placer un texte. */
  dumpsterOnScreen(): { x: number; y: number } {
    const p = this.station.dumpsterMouth.clone().project(this.camera);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  handle(event: GameEvent): void {
    if (event.type === 'cast') this.rodSpeed = 9 + event.power * 6;
    if (event.type === 'caught') this.pop = 1;
    if (event.type === 'deposited') {
      this.bump = 1;
      for (let i = 0; i < BITS; i++) {
        const angle = (i / BITS) * Math.PI * 2;
        this.bits[i] = {
          position: this.station.dumpsterMouth.clone(),
          velocity: new THREE.Vector3(Math.cos(angle) * 2, 4.5 + (i % 3), Math.sin(angle) * 1.5),
          life: 0.7,
        };
      }
    }
  }

  /** alpha : avancement entre les deux derniers pas de simulation. */
  render(game: Game, alpha: number, dt: number): void {
    const { fishing, physics } = game;
    this.animateRod(game, dt);

    this.place(this.hook, physics.hookPrevious, physics.hookCurrent, alpha);
    this.pop = Math.max(0, this.pop - dt * 4);
    this.hook.scale.setScalar(1 + this.pop * 0.7);

    const seen = new Set<number>();
    for (const item of physics.junk.values()) {
      seen.add(item.id);
      const model = this.modelFor(item.id, item.type);
      if (item === game.held && fishing.phase === 'depositing') this.flyToDumpster(model, item, fishing.depositProgress, dt);
      else {
        this.place(model, item.previous, item.current, alpha);
        model.scale.setScalar(item === game.held ? 1 + this.pop * 0.35 : 1);
      }
    }
    for (const [id, model] of this.models) {
      if (seen.has(id)) continue;
      this.scene.remove(model);
      this.models.delete(id);
    }

    const distance = Math.hypot(this.hook.position.x, this.hook.position.y);
    this.line.update(this.tip, this.hook.position, Math.max(0, fishing.line - distance));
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

  private flyToDumpster(model: THREE.Object3D, item: JunkBody, t: number, dt: number): void {
    this.landing.set(item.current.x, item.current.y, 0);
    model.position.lerpVectors(this.landing, this.station.dumpsterMouth, t);
    model.position.y += Math.sin(Math.PI * t) * 2.4;
    model.rotation.z += dt * 7;
    model.scale.setScalar(1 - 0.45 * t * t);
  }

  private animateRod(game: Game, dt: number): void {
    const { phase, pull, reeling, caught } = game.fishing;
    const target = phase === 'aiming' ? -0.85 * Math.min(1, Math.hypot(pull.x, pull.y)) : reeling ? (caught ? -0.12 : -0.05) : 0;
    const h = Math.min(dt, 1 / 30);
    this.rodSpeed += ((target - this.rodTilt) * 220 - this.rodSpeed * 17) * h;
    this.rodTilt += this.rodSpeed * h;
    this.station.rod.rotation.x = this.rodTilt;
    this.station.rod.updateWorldMatrix(true, false);
    this.tip.copy(this.station.rodTip).applyMatrix4(this.station.rod.matrixWorld);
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
    this.bump = Math.max(0, this.bump - dt * 3.5);
    const squash = Math.sin(this.bump * Math.PI * 2) * 0.16 * this.bump;
    this.station.dumpster.scale.set(1 + squash, 1 - squash, 1 + squash);

    this.bitsMesh.visible = this.bits.some((b) => b.life > 0);
    if (!this.bitsMesh.visible) return;
    this.bits.forEach((b, i) => {
      b.life -= dt;
      b.velocity.y -= 14 * dt;
      b.position.addScaledVector(b.velocity, dt);
      this.dummy.position.copy(b.position);
      this.dummy.scale.setScalar(Math.max(0.001, b.life / 0.7));
      this.dummy.updateMatrix();
      this.bitsMesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.bitsMesh.instanceMatrix.needsUpdate = true;
  }
}
