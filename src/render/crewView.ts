import * as THREE from 'three';
import type { CrewId } from '../data/upgrades';
import type { CrewMember } from '../game/crew';
import { LineView } from './line';
import { box, buildMesh, cylinder } from './parts';
import { createHook, createModule, createWorker, FLOOR, SUIT } from './station';

/** Emplacements voisins de la station, sur la même grille. */
const SLOTS: Record<CrewId, [x: number, z: number]> = {
  colleague: [-2.76, -5.96],
  crane: [2.76, -5.96],
};
const COLLEAGUES: { at: [number, number]; belt: string }[] = [
  { at: [-3.2, -4.7], belt: '#c98a3c' },
  { at: [-4.2, -5.4], belt: '#5b7fa6' },
  { at: [-2.3, -4.9], belt: '#a65b6d' },
];
/** Hauteur sous laquelle l'hameçon a rejoint le plan des déchets. */
const DIVE = 2.5;

/** Barre droite d'un point à un autre. */
function beam(from: THREE.Vector3, to: THREE.Vector3, top: number, bottom: number, color: string) {
  const direction = to.clone().sub(from);
  const turn = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()),
  );
  const middle = from.clone().add(to).multiplyScalar(0.5);
  return {
    geometry: cylinder(top, bottom, direction.length(), 6),
    color,
    at: middle.toArray(),
    rotate: [turn.x, turn.y, turn.z] as [number, number, number],
  };
}

export const createCrewModule = (kind: CrewId) => createModule(...SLOTS[kind]);

/** Un collègue ou une grue, avec son fil et son hameçon. */
export class CrewView {
  readonly root = new THREE.Group();
  readonly hook = createHook();
  private readonly tip: THREE.Vector3;
  private readonly body: THREE.Object3D;
  private readonly line: LineView;
  /** Petit rebond à l'arrivée. */
  private arrival = 1;

  constructor(readonly member: CrewMember) {
    if (member.kind === 'crane') {
      const [x, z] = SLOTS.crane;
      const top = new THREE.Vector3(x, FLOOR + 3.7, z);
      this.tip = new THREE.Vector3(member.rest.x, FLOOR + 3.9, -3.3);
      const back = top.clone().multiplyScalar(2).sub(this.tip).lerp(top, 0.35);
      this.body = buildMesh([
        { geometry: box(1.3, 0.35, 1.3), color: '#7d8783', at: [x, FLOOR + 0.18, z], rotate: [0, Math.PI / 4, 0] },
        { geometry: box(0.42, 3.6, 0.42), color: '#d9a441', at: [x, FLOOR + 1.9, z], rotate: [0, Math.PI / 4, 0] },
        { geometry: box(0.85, 0.75, 0.85), color: '#e6e3d8', at: [x, FLOOR + 3.4, z], rotate: [0, Math.PI / 4, 0] },
        { geometry: box(0.7, 0.35, 0.88), color: '#28343a', at: [x, FLOOR + 3.5, z], rotate: [0, Math.PI / 4, 0] },
        beam(back, this.tip, 0.1, 0.17, '#d9a441'),
        { geometry: box(0.7, 0.6, 0.7), color: '#5a666b', at: back.toArray() },
      ]);
      this.line = new LineView(0.07);
      this.hook.scale.setScalar(1.5);
    } else {
      const { at: [x, z], belt } = COLLEAGUES[member.index]!;
      this.tip = new THREE.Vector3(member.rest.x, FLOOR + 1.35, z + 1.4);
      const worker = createWorker(belt);
      worker.position.set(x, FLOOR, z);
      worker.rotation.y = -0.5;
      const shoulder = new THREE.Vector3(x, FLOOR + 0.85, z + 0.2);
      const hand = shoulder.clone().lerp(this.tip, 0.3);
      this.body = new THREE.Group().add(
        worker,
        buildMesh([beam(shoulder, hand, 0.08, 0.08, SUIT), beam(hand, this.tip, 0.03, 0.06, '#3c4a45')]),
      );
      this.line = new LineView();
    }
    this.root.add(this.body, this.hook, this.line.mesh);
  }

  update(alpha: number, dt: number): void {
    this.arrival = Math.max(0, this.arrival - dt * 2);
    this.body.position.y = 3 * this.arrival ** 2;
    const { previous, hook, load } = this.member;
    this.project(previous.x + (hook.x - previous.x) * alpha, previous.y + (hook.y - previous.y) * alpha, this.hook.position);
    this.line.update(this.tip, this.hook.position, 0, 0, load ? 0.4 : 0);
  }

  /** L'équipe est en retrait : son fil rejoint le plan des déchets en descendant. */
  project(x: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    const { rest } = this.member;
    const depth = Math.min(1, Math.max(0, (rest.y - y) / DIVE));
    return out.set(x, y, 0).lerp(new THREE.Vector3(this.tip.x + x - rest.x, this.tip.y - 0.7 + y - rest.y, this.tip.z), 1 - depth);
  }
}
