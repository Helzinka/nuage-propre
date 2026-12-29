import './style.css';
import { TEXTS } from './data/texts';
import { impactOf } from './data/junk';
import { scaled, TUNING } from './data/tuning';
import { Game } from './game/game';
import type { GameEvent } from './game/types';
import { trackPointer } from './input/pointer';
import { View } from './render/view';
import { createDebugPanel } from './ui/debug';
import { Hud } from './ui/hud';

async function start(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const view = new View(canvas);
  view.resize(innerWidth, innerHeight);
  const game = await Game.create(view.halfWidth);
  const input = trackPointer(canvas, () => view.unitsPerPixel);
  const hud = new Hud(
    () => view.dumpsterOnScreen(),
    (id) => {
      game.buy(id).forEach(show);
      // Un nouveau module élargit la vue : le ciel doit suivre.
      game.resize(view.halfWidth);
    },
  );
  const show = (event: GameEvent) => {
    view.handle(event);
    hud.handle(event);
  };
  const debug = new URLSearchParams(location.search).has('debug')
    ? createDebugPanel(view.renderer, () => game.physics.junk.size)
    : null;

  const resize = () => {
    view.resize(innerWidth, innerHeight);
    game.resize(view.halfWidth);
  };
  addEventListener('resize', resize);

  let last = performance.now();
  let pending = 0;
  /** Temps d'arrêt restant après un choc. */
  let freeze = 0;
  view.renderer.setAnimationLoop((now) => {
    // Après une pause (onglet caché), on ne rattrape pas le temps perdu.
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    const frozen = Math.min(freeze, dt);
    freeze -= frozen;
    pending += dt - frozen;
    while (pending >= TUNING.step && freeze === 0) {
      pending -= TUNING.step;
      for (const event of game.step(input)) {
        show(event);
        if (event.type === 'caught') freeze = scaled(TUNING.feel.catchFreeze, impactOf(event.junk));
        if (event.type === 'deposited' && event.by === 'player') freeze = scaled(TUNING.feel.depositFreeze, impactOf(event.junk));
      }
    }
    hud.update(game, dt);
    view.render(game, Math.min(1, pending / TUNING.step), dt);
    debug?.(dt);
  });

  // Accès pour les essais dans la console, absent de la version publiée.
  if (import.meta.env.DEV) Object.assign(window, { nuage: { game, view, input } });
}

start().catch((error: unknown) => {
  console.error(error);
  document.getElementById('hint')!.textContent = TEXTS.error;
});
