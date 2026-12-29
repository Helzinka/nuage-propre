import { impactOf } from '../data/junk';
import { TEXTS } from '../data/texts';
import type { Game } from '../game/game';
import type { GameEvent } from '../game/types';

const element = (id: string) => document.getElementById(id)!;

export class Hud {
  private readonly count = element('count');
  private readonly hint = element('hint');
  private readonly floats = element('floats');

  constructor(private readonly anchor: () => { x: number; y: number }) {
    document.title = TEXTS.title;
    element('count-label').textContent = TEXTS.counter;
    this.hint.textContent = TEXTS.loading;
  }

  handle(event: GameEvent): void {
    // La vibration n'existe pas sur iPhone.
    if (event.type === 'caught') navigator.vibrate?.(15 + 55 * impactOf(event.junk));
    if (event.type === 'deposited') {
      const impact = impactOf(event.junk);
      this.count.textContent = String(event.total);
      this.count.animate([{ transform: `scale(${1.5 + 0.7 * impact})` }, { transform: 'scale(1)' }], { duration: 260 + 160 * impact, easing: 'ease-out' });
      this.float(`+1 ${TEXTS.junk[event.junk]}`);
      navigator.vibrate?.([20 + 50 * impact, 30, 15]);
    }
    if (event.type === 'empty') this.float(TEXTS.empty);
  }

  /** Les consignes disparaissent une fois le geste compris. */
  update({ fishing, total }: Game): void {
    let text = '';
    if (total < 2 && !fishing.reeling) {
      if (fishing.phase === 'ready') text = TEXTS.hintCast;
      if (fishing.phase === 'out') text = TEXTS.hintReel;
    }
    if (this.hint.textContent !== text) this.hint.textContent = text;
  }

  private float(text: string): void {
    const { x, y } = this.anchor();
    const node = document.createElement('div');
    node.className = 'float';
    node.textContent = text;
    node.style.left = `${x * 100}%`;
    node.style.top = `${y * 100}%`;
    this.floats.append(node);
    node.animate(
      [
        { transform: 'translate(-50%, 0) scale(0.7)', opacity: 0 },
        { transform: 'translate(-50%, -30px) scale(1)', opacity: 1, offset: 0.25 },
        { transform: 'translate(-50%, -70px) scale(1)', opacity: 0 },
      ],
      { duration: 1100, easing: 'ease-out' },
    ).onfinish = () => node.remove();
  }
}
