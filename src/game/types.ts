import type { JunkId } from '../data/junk';
import type { CrewId, UpgradeId } from '../data/upgrades';

export interface Vec2 {
  x: number;
  y: number;
}

/** État du pointeur, lu à chaque pas de simulation. */
export interface PointerInput {
  down: boolean;
  /** Change à chaque nouvel appui. */
  pressId: number;
  /** Vrai si l'appui a été interrompu par le système (appel, geste du navigateur). */
  cancelled: boolean;
  /** Déplacement depuis l'appui ; une longueur de 1 donne la pleine puissance. Y vers le haut. */
  pull: Vec2;
  /** Déplacement horizontal depuis l'appui, en unités du monde. */
  slide: number;
}

export type GameEvent =
  | { type: 'cast'; power: number }
  | { type: 'caught'; junk: JunkId; at: Vec2 }
  | { type: 'landed'; junk: JunkId }
  | { type: 'deposited'; junk: JunkId; total: number; gain: number; by: 'player' | CrewId }
  | { type: 'bought'; upgrade: UpgradeId; level: number }
  | { type: 'empty' };
