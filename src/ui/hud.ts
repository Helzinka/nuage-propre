import { impactOf } from '../data/junk';
import { TEXTS } from '../data/texts';
import { UPGRADE_IDS, type UpgradeId } from '../data/upgrades';
import type { Game } from '../game/game';
import type { GameEvent } from '../game/types';

const element = (id: string) => document.getElementById(id)!;
const whole = new Intl.NumberFormat('fr-FR');
const decimal = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const NOTICE_TIME = 6;

/** N'écrit dans la page que si le texte a changé. */
function write(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

interface Card {
  button: HTMLButtonElement;
  title: HTMLElement;
  effect: HTMLElement;
  cost: HTMLElement;
}

export class Hud {
  private readonly count = element('count');
  private readonly hint = element('hint');
  private readonly floats = element('floats');
  private readonly cards = new Map<UpgradeId, Card>();
  private nextNotice = 0;
  private noticeLeft = 0;
  private notice = '';

  constructor(
    private readonly anchor: () => { x: number; y: number },
    onBuy: (id: UpgradeId) => void,
  ) {
    document.title = TEXTS.title;
    element('count-label').textContent = TEXTS.credits;
    element('yield-label').textContent = TEXTS.yield;
    element('clean-label').textContent = TEXTS.clean;
    this.hint.textContent = TEXTS.loading;
    for (const id of UPGRADE_IDS) this.cards.set(id, this.createCard(id, onBuy));
  }

  handle(event: GameEvent): void {
    // La vibration n'existe pas sur iPhone.
    if (event.type === 'caught') navigator.vibrate?.(15 + 55 * impactOf(event.junk));
    if (event.type === 'deposited') {
      if (event.by !== 'player') {
        this.float(`+${whole.format(event.gain)}`, 'small');
        return;
      }
      const impact = impactOf(event.junk);
      this.count.animate([{ transform: `scale(${1.4 + 0.5 * impact})` }, { transform: 'scale(1)' }], {
        duration: 260 + 160 * impact,
        easing: 'ease-out',
      });
      this.float(`+${whole.format(event.gain)} ${TEXTS.junk[event.junk]}`);
      navigator.vibrate?.([20 + 50 * impact, 30, 15]);
    }
    if (event.type === 'bought') navigator.vibrate?.([30, 40, 30]);
    if (event.type === 'empty') this.float(TEXTS.empty);
  }

  update({ fishing, total, economy }: Game, dt: number): void {
    write(this.count, whole.format(economy.credits));
    write(element('removed'), `${whole.format(total)} ${TEXTS.removed}`);
    write(element('yield-value'), `×${decimal.format(economy.yield)}`);
    write(element('clean-value'), `${Math.round(economy.clean * 100)} %`);
    // Le rendement n'a pas de plafond : la barre s'en approche sans jamais l'atteindre.
    element('yield-bar').style.transform = `scaleX(${1 - 1 / (0.6 + economy.yield * 0.5)})`;
    element('clean-bar').style.transform = `scaleX(${economy.clean})`;
    element('murk').style.opacity = String(Math.max(0, 0.75 - economy.clean));
    this.updateCards(economy);

    const next = TEXTS.notices[this.nextNotice];
    if (next && economy.yield >= next.at) {
      this.nextNotice++;
      this.notice = next.text;
      this.noticeLeft = NOTICE_TIME;
    }
    this.noticeLeft -= dt;

    // Les consignes disparaissent une fois le geste compris.
    let text = this.noticeLeft > 0 ? this.notice : '';
    if (total < 2 && !fishing.reeling) {
      if (fishing.phase === 'ready') text = TEXTS.hintCast;
      if (fishing.phase === 'out') text = TEXTS.hintReel;
    }
    write(this.hint, text);
  }

  private createCard(id: UpgradeId, onBuy: (id: UpgradeId) => void): Card {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card';
    button.hidden = true;
    button.addEventListener('click', () => onBuy(id));
    const [title, effect, cost] = ['strong', 'span', 'b'].map((tag) => button.appendChild(document.createElement(tag))) as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    element('shop').append(button);
    return { button, title, effect, cost };
  }

  private updateCards(economy: Game['economy']): void {
    for (const [id, card] of this.cards) {
      const level = economy.levels[id];
      const text = TEXTS.upgrades[id];
      const maxed = economy.isMaxed(id);
      card.button.hidden = !economy.isOffered(id);
      card.button.disabled = !economy.canBuy(id);
      write(card.title, level ? `${text.name} ${level}` : text.name);
      write(card.effect, level ? text.next : text.first);
      write(card.cost, maxed ? TEXTS.max : whole.format(economy.cost(id)));
    }
  }

  private float(text: string, className = ''): void {
    const { x, y } = this.anchor();
    const node = document.createElement('div');
    node.className = `float ${className}`;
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
