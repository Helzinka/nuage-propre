/** Améliorations. Chacune retire un geste au joueur. */
export interface Upgrade {
  /** Prix du premier niveau, puis multiplicateur par niveau. */
  cost: number;
  growth: number;
  maxLevel: number;
  /** Proposée seulement une fois celle-ci achetée. */
  after?: string;
}

export const UPGRADES = {
  reel: { cost: 25, growth: 2.4, maxLevel: 5 },
  colleague: { cost: 80, growth: 3.2, maxLevel: 3, after: 'reel' },
  crane: { cost: 300, growth: 3.2, maxLevel: 3, after: 'colleague' },
} as const satisfies Record<string, Upgrade>;

export type UpgradeId = keyof typeof UPGRADES;
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

export const ECONOMY = {
  /** Valeur nettoyée qui fait gagner un point de rendement. */
  yieldStep: 90,
  /** Pollution produite par seconde quand le rendement vaut 1. */
  consumption: 0.5,
  /** Mémoire du débit de nettoyage et inertie du ciel, en secondes. */
  flowMemory: 14,
  skyInertia: 7,
  startClean: 0.55,
  /** Bonus de vitesse du moulinet par niveau. */
  reelBonus: 0.3,
} as const;

/** Équipes automatiques. Une ligne par personne ou machine ; x et y : position de repos de l'hameçon. */
export interface CrewType {
  rest: readonly (readonly [x: number, y: number])[];
  /** Portée horizontale. */
  reach: number;
  speed: number;
  /** Bonus de vitesse par niveau, quand un niveau n'ajoute pas une personne. */
  levelBonus: number;
  mass: readonly [min: number, max: number];
  /** Pause entre deux prises, en secondes. */
  pause: number;
}

export const CREW = {
  colleague: { rest: [[-4.1, -1], [-5.1, -1], [-3.2, -1]], reach: 3.2, speed: 2.6, levelBonus: 0, mass: [0, 0.6], pause: 1.2 },
  crane: { rest: [[4.3, -1]], reach: 7, speed: 2.4, levelBonus: 0.5, mass: [1, Infinity], pause: 1.6 },
} as const satisfies Partial<Record<UpgradeId, CrewType>>;

export type CrewId = keyof typeof CREW;
