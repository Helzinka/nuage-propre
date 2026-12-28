import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Part {
  geometry: THREE.BufferGeometry;
  color: THREE.ColorRepresentation;
  at?: [number, number, number];
  rotate?: [number, number, number];
  scale?: [number, number, number];
}

/** Un seul matériau pour toutes les formes provisoires : les couleurs sont dans les sommets. */
export const flatMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Fusionne des formes simples en une géométrie à facettes : un objet = un appel de dessin. */
export function buildGeometry(parts: Part[]): THREE.BufferGeometry {
  const pieces = parts.map(({ geometry, color, at = [0, 0, 0], rotate = [0, 0, 0], scale = [1, 1, 1] }) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    g.deleteAttribute('uv');
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...at),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotate)),
        new THREE.Vector3(...scale),
      ),
    );
    g.computeVertexNormals();
    const c = new THREE.Color(color);
    const colors = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(pieces);
  pieces.forEach((g) => g.dispose());
  return merged;
}

export const buildMesh = (parts: Part[]) => new THREE.Mesh(buildGeometry(parts), flatMaterial);

export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
export const cylinder = (top: number, bottom: number, height: number, sides = 10) =>
  new THREE.CylinderGeometry(top, bottom, height, sides);
