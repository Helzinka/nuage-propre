import * as THREE from 'three';
import type { JunkId } from '../data/junk';
import { box, buildGeometry, cylinder, flatMaterial, type Part } from './parts';

/**
 * Formes provisoires, centrées sur l'origine et proches de halfSize (data/junk).
 * Pour passer à un GLB : faire renvoyer par createJunkModel un clone de la scène chargée.
 * Le reste du jeu ne voit qu'un Object3D.
 */
const PLACEHOLDERS: Record<JunkId, () => Part[]> = {
  bag: () => [
    { geometry: cylinder(0.3, 0.42, 0.5, 4), color: '#b9e3c0', at: [0, -0.14, 0], rotate: [0, Math.PI / 4, 0], scale: [1, 1, 0.55] },
    { geometry: box(0.09, 0.3, 0.12), color: '#8fcb9d', at: [-0.16, 0.22, 0] },
    { geometry: box(0.09, 0.3, 0.12), color: '#8fcb9d', at: [0.16, 0.22, 0] },
    { geometry: box(0.16, 0.16, 0.36), color: '#e8f6ea', at: [0, -0.16, 0] },
  ],
  can: () => [
    { geometry: cylinder(0.2, 0.2, 0.46), color: '#f08a24' },
    { geometry: cylinder(0.202, 0.202, 0.12), color: '#fff3d6', at: [0, 0.02, 0] },
    { geometry: cylinder(0.15, 0.2, 0.06), color: '#c9ced0', at: [0, 0.26, 0] },
    { geometry: cylinder(0.2, 0.15, 0.06), color: '#c9ced0', at: [0, -0.26, 0] },
  ],
  phone: () => [
    { geometry: box(0.44, 0.8, 0.09), color: '#e9e6df' },
    { geometry: box(0.36, 0.62, 0.1), color: '#26333f', at: [0, 0.02, 0.005] },
    { geometry: box(0.12, 0.03, 0.1), color: '#4fd0d8', at: [0, -0.35, 0.005] },
  ],
  sneaker: () => [
    { geometry: box(0.9, 0.12, 0.36), color: '#f6f2e8', at: [0, -0.18, 0] },
    { geometry: box(0.84, 0.18, 0.32), color: '#6d4bc3', at: [0, -0.04, 0] },
    { geometry: box(0.42, 0.24, 0.3), color: '#5636a6', at: [-0.2, 0.14, 0] },
    { geometry: box(0.06, 0.05, 0.33), color: '#ffd84d', at: [0.12, 0.07, 0] },
    { geometry: box(0.06, 0.05, 0.33), color: '#ffd84d', at: [0.24, 0.07, 0] },
  ],
  tyre: () => [
    { geometry: new THREE.TorusGeometry(0.37, 0.17, 6, 14), color: '#33383d' },
    { geometry: new THREE.TorusGeometry(0.22, 0.05, 4, 14), color: '#e24b5b' },
  ],
  fridge: () => [
    { geometry: box(0.9, 1.6, 0.8), color: '#79c7d4' },
    { geometry: box(0.86, 0.5, 0.06), color: '#a5e0e8', at: [0, 0.52, 0.42] },
    { geometry: box(0.86, 0.98, 0.06), color: '#a5e0e8', at: [0, -0.26, 0.42] },
    { geometry: box(0.06, 0.3, 0.08), color: '#46525a', at: [-0.32, 0.5, 0.48] },
    { geometry: box(0.06, 0.46, 0.08), color: '#46525a', at: [-0.32, -0.12, 0.48] },
  ],
};

const cache = new Map<JunkId, THREE.BufferGeometry>();

export function createJunkModel(type: JunkId): THREE.Object3D {
  let geometry = cache.get(type);
  if (!geometry) cache.set(type, (geometry = buildGeometry(PLACEHOLDERS[type]())));
  return new THREE.Mesh(geometry, flatMaterial);
}
