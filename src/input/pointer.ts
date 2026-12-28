import type { PointerInput } from '../game/types';

/** Distance de traction pour la pleine puissance : confortable au pouce. */
const fullPull = () => Math.min(170, Math.min(window.innerWidth, window.innerHeight) * 0.35);
const STEER_GAIN = 1.3;

/** Souris, doigt ou stylet : un seul pointeur actif à la fois. */
export function trackPointer(target: HTMLElement, unitsPerPixel: () => number): PointerInput {
  const input: PointerInput = { down: false, pressId: 0, cancelled: false, pull: { x: 0, y: 0 }, slide: 0 };
  let active: number | null = null;
  let startX = 0;
  let startY = 0;

  const move = (e: PointerEvent) => {
    if (e.pointerId !== active) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    input.pull = { x: dx / fullPull(), y: -dy / fullPull() };
    input.slide = dx * unitsPerPixel() * STEER_GAIN;
  };
  const end = (cancelled: boolean) => (e: PointerEvent) => {
    if (e.pointerId !== active) return;
    if (!cancelled) move(e);
    active = null;
    input.down = false;
    input.cancelled = cancelled;
  };

  target.addEventListener('pointerdown', (e) => {
    if (active !== null || e.button !== 0) return;
    active = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    target.setPointerCapture(e.pointerId);
    Object.assign(input, { down: true, pressId: input.pressId + 1, cancelled: false, pull: { x: 0, y: 0 }, slide: 0 });
  });
  target.addEventListener('pointermove', move);
  target.addEventListener('pointerup', end(false));
  target.addEventListener('pointercancel', end(true));
  // Perte de capture sans pointerup : sans effet si l'appui est déjà terminé.
  target.addEventListener('lostpointercapture', end(true));
  target.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}
