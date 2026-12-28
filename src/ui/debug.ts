import type { WebGLRenderer } from 'three';

/** Mesures affichées avec ?debug dans l'adresse. */
export function createDebugPanel(renderer: WebGLRenderer, bodies: () => number): (dt: number) => void {
  const panel = document.createElement('pre');
  panel.id = 'debug';
  document.body.append(panel);
  let time = 0;
  let frames = 0;
  return (dt) => {
    time += dt;
    frames++;
    if (time < 0.5) return;
    const { calls, triangles } = renderer.info.render;
    panel.textContent = `${Math.round(frames / time)} i/s\n${calls} appels\n${triangles} triangles\n${bodies()} déchets\nx${renderer.getPixelRatio()}`;
    time = frames = 0;
  };
}
