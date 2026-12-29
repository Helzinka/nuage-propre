import * as THREE from 'three';
import { box, buildMesh, cylinder } from './parts';

export const FLOOR = -1.25;
export const SUIT = '#d9dcd6';
const ROD_SEGMENTS = 5;
/** Épaule de l'agent : la canne pivote autour. Le bout de la canne tombe sur l'origine au repos. */
const SHOULDER = new THREE.Vector3(-0.55, -0.35, -1.55);

export interface Station {
  root: THREE.Group;
  rod: THREE.Group;
  /** Tronçons à plier, de la main vers le bout. */
  bends: THREE.Object3D[];
  tip: THREE.Object3D;
  reel: THREE.Object3D;
  worker: THREE.Object3D;
  dumpster: THREE.Object3D;
  /** Ouverture de la benne, dans le monde. */
  dumpsterMouth: THREE.Vector3;
}

/** Un emplacement de la grille : dalle carrée tournée de 45°, posée sur son nuage. */
export function createModule(x: number, z: number): THREE.Group {
  const platform = buildMesh([
    { geometry: box(3.7, 0.4, 3.7), color: '#b9bcb6', at: [0, -0.2, 0] },
    { geometry: box(3.4, 0.05, 3.4), color: '#cdd0c9', at: [0, 0.01, 0] },
  ]);
  platform.rotation.y = Math.PI / 4;

  const puffs: [number, number, number, number][] = [
    [0, -0.2, 0, 1.75], [-1.5, 0, 0.1, 1.2], [1.5, 0, 0.1, 1.25], [0.7, -0.5, 0.7, 1.15],
    [-0.8, -0.45, 0.6, 1.2], [0, 0.1, -1.4, 1.4], [-2.3, 0.15, -0.3, 0.75], [2.35, 0.1, -0.3, 0.8],
  ];
  const cloud = buildMesh(
    puffs.map(([px, py, pz, r]) => ({
      geometry: new THREE.IcosahedronGeometry(r, 1), color: '#f5f2e9',
      at: [px, py, pz], rotate: [r * 3, r * 5, 0], scale: [1, 0.72, 1],
    })),
  );
  cloud.position.y = -1.6;
  const group = new THREE.Group();
  group.position.set(x, FLOOR, z);
  group.add(platform, cloud);
  return group;
}

/** Agent en combinaison ; la couleur de ceinture distingue les postes. */
export function createWorker(belt = '#4f7f60'): THREE.Mesh {
  return buildMesh([
    { geometry: box(0.2, 0.42, 0.24), color: '#6f7a78', at: [-0.14, 0.21, 0] },
    { geometry: box(0.2, 0.42, 0.24), color: '#6f7a78', at: [0.14, 0.21, 0] },
    { geometry: box(0.56, 0.58, 0.36), color: SUIT, at: [0, 0.7, 0] },
    { geometry: box(0.58, 0.1, 0.38), color: belt, at: [0, 0.56, 0] },
    { geometry: box(0.4, 0.44, 0.2), color: '#8f9a96', at: [0, 0.76, -0.27] },
    { geometry: new THREE.IcosahedronGeometry(0.34, 1), color: '#f3f3ee', at: [0, 1.24, 0] },
    { geometry: box(0.44, 0.26, 0.2), color: '#28343a', at: [0, 1.24, 0.23] },
  ]);
}

export function createStation(): Station {
  const root = new THREE.Group();
  const worker = createWorker();
  worker.position.set(-0.55, FLOOR, -1.75);
  worker.rotation.y = 0.3;

  const rod = new THREE.Group();
  rod.position.copy(SHOULDER);
  const rodTip = SHOULDER.clone().negate();
  const direction = rodTip.clone().normalize();
  const turn = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction),
  );
  const angles: [number, number, number] = [turn.x, turn.y, turn.z];
  const along = (t: number): [number, number, number] => [rodTip.x * t, rodTip.y * t, rodTip.z * t];
  rod.add(buildMesh([{ geometry: box(0.15, 0.55, 0.15), color: SUIT, at: along(0.16), rotate: angles }]));

  const reel = buildMesh([
    { geometry: cylinder(0.15, 0.15, 0.16, 8), color: '#c65a4e', rotate: [0, 0, Math.PI / 2] },
    { geometry: box(0.06, 0.3, 0.06), color: '#28343a', at: [0.12, 0.1, 0] },
  ]);
  reel.position.set(...along(0.32));
  rod.add(reel);

  // Tronçons emboîtés : chacun plie un peu, la canne se courbe.
  const bends: THREE.Object3D[] = [];
  const start = 0.2;
  const share = (1 - start) / ROD_SEGMENTS;
  let parent: THREE.Object3D = rod;
  for (let i = 0; i < ROD_SEGMENTS; i++) {
    const thick = 0.075 - i * 0.01;
    const segment = buildMesh([
      { geometry: cylinder(thick - 0.01, thick, rodTip.length() * share * 1.08, 6), color: '#3c4a45', at: along(share / 2), rotate: angles },
    ]);
    segment.position.set(...along(i === 0 ? start : share));
    parent.add(segment);
    bends.push(segment);
    parent = segment;
  }
  const tip = new THREE.Object3D();
  tip.position.set(...along(share));
  parent.add(tip);

  const green = '#4c8a63';
  const dumpster = buildMesh([
    { geometry: box(1.25, 0.1, 0.95), color: '#2c4d3a', at: [0, 0.15, 0] },
    { geometry: box(1.25, 0.75, 0.08), color: green, at: [0, 0.5, 0.45] },
    { geometry: box(1.25, 0.75, 0.08), color: green, at: [0, 0.5, -0.45] },
    { geometry: box(0.08, 0.75, 0.95), color: green, at: [0.6, 0.5, 0] },
    { geometry: box(0.08, 0.75, 0.95), color: green, at: [-0.6, 0.5, 0] },
    { geometry: box(1.3, 0.07, 0.95), color: '#3d7152', at: [0, 1.25, -0.68], rotate: [1.25, 0, 0] },
  ]);
  dumpster.position.set(1.0, FLOOR, -3.2);
  dumpster.rotation.y = -Math.PI / 4;

  root.add(createModule(0, -3.2), worker, rod, dumpster);
  return { root, rod, bends, tip, reel, worker, dumpster, dumpsterMouth: new THREE.Vector3(1.0, FLOOR + 0.6, -3.2) };
}

export function createHook(): THREE.Object3D {
  return buildMesh([
    { geometry: box(0.16, 0.16, 0.16), color: '#5a666b', at: [0, 0, 0] },
    { geometry: new THREE.TorusGeometry(0.17, 0.045, 5, 10, Math.PI * 1.35), color: '#d8573f', at: [0, -0.24, 0], rotate: [0, 0, Math.PI * 0.95] },
  ]);
}
