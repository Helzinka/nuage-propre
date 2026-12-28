import './style.css';
import { TEXTS } from './data/texts';
import { TUNING } from './data/tuning';
import { Game } from './game/game';
import { trackPointer } from './input/pointer';
import { View } from './render/view';
import { createDebugPanel } from './ui/debug';
import { Hud } from './ui/hud';

async function start(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const view = new View(canvas);
  const hud = new Hud(() => view.dumpsterOnScreen());
  const game = await Game.create(View.halfWidth(innerWidth, innerHeight));
  const input = trackPointer(canvas, () => View.unitsPerPixel(innerHeight));
  const debug = new URLSearchParams(location.search).has('debug')
    ? createDebugPanel(view.renderer, () => game.physics.junk.size)
    : null;

  const resize = () => {
    view.resize(innerWidth, innerHeight);
    game.resize(View.halfWidth(innerWidth, innerHeight));
  };
  addEventListener('resize', resize);
  resize();

  let last = performance.now();
  let pending = 0;
  view.renderer.setAnimationLoop((now) => {
    // Après une pause (onglet caché), on ne rattrape pas le temps perdu.
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    pending += dt;
    while (pending >= TUNING.step) {
      pending -= TUNING.step;
      for (const event of game.step(input)) {
        view.handle(event);
        hud.handle(event);
      }
    }
    hud.update(game);
    view.render(game, pending / TUNING.step, dt);
    debug?.(dt);
  });

  // Accès pour les essais dans la console, absent de la version publiée.
  if (import.meta.env.DEV) Object.assign(window, { nuage: { game, view, input } });
}

start().catch((error: unknown) => {
  console.error(error);
  document.getElementById('hint')!.textContent = TEXTS.error;
});
