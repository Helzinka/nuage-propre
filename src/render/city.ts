import * as THREE from 'three';
import { seededRandom } from '../game/junkField';

/** Silhouette pâle de la ville, tout en bas. Un seul appel de dessin. */
export function createCity(pitch: number, bottom: number): THREE.InstancedMesh {
  const random = seededRandom(12);
  const rows = 7;
  const columns = 34;
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0).toNonIndexed();
  // Faces éclairées à la main : dessus clair, une façade plus sombre que l'autre.
  const normals = geometry.getAttribute('normal');
  const shades = new Float32Array(normals.count * 3);
  for (let i = 0; i < normals.count; i++) {
    shades.fill(normals.getY(i) > 0.5 ? 1 : normals.getX(i) > 0.5 ? 0.9 : 0.95, i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3));

  const mesh = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    rows * columns,
  );
  const near = new THREE.Color('#a3b8b2');
  const far = new THREE.Color('#c9d3ca');
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4);
  let i = 0;
  for (let row = 0; row < rows; row++) {
    const t = row / (rows - 1);
    const z = -12 - row * 3;
    for (let c = 0; c < columns; c++, i++) {
      const tall = random() < 0.12 ? 1.8 : 0;
      // On choisit la hauteur à l'écran, puis on remonte à la hauteur dans le monde.
      const screenY = bottom + 0.2 + t * 2.4 + random() * 0.9 + tall;
      const y = (screenY + z * Math.sin(pitch)) / Math.cos(pitch);
      const x = (c - columns / 2 + random() * 0.6) * 1.25;
      const width = 0.7 + random() * 0.7;
      matrix.compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(width, 14, width));
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, near.clone().lerp(far, t));
    }
  }
  mesh.frustumCulled = false;
  return mesh;
}
