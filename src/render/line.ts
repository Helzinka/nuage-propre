import * as THREE from 'three';

const SEGMENTS = 16;

/** Fil purement visuel : un ruban fin qui pend quand il est détendu. */
export class LineView {
  readonly mesh: THREE.Mesh;
  private readonly positions = new Float32Array((SEGMENTS + 1) * 6);
  private readonly attribute = new THREE.BufferAttribute(this.positions, 3);

  constructor(private readonly width = 0.04) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.attribute.setUsage(THREE.DynamicDrawUsage));
    const index: number[] = [];
    for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color: '#566663', side: THREE.DoubleSide }),
    );
    this.mesh.frustumCulled = false;
  }

  update(from: THREE.Vector3, to: THREE.Vector3, slack: number): void {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const nx = (-dy / length) * (this.width / 2);
    const ny = (dx / length) * (this.width / 2);
    const sag = Math.min(1.6, slack * 0.3);
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      const bow = Math.sin(Math.PI * t) * sag;
      const x = from.x + dx * t + bow * 0.35;
      const y = from.y + dy * t - bow;
      const z = from.z + (to.z - from.z) * t;
      this.positions.set([x - nx, y - ny, z, x + nx, y + ny, z], i * 6);
    }
    this.attribute.needsUpdate = true;
  }
}
