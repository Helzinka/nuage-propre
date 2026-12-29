/** Types de déchets. Ajouter un déchet = une entrée ici, son nom dans les textes, son modèle dans render/junkModels. */
export interface JunkType {
  /** Masse simulée : gêne la visée et accentue le balancement. */
  mass: number;
  /** Frein sur le moulinet : 0 = aucun effet. */
  drag: number;
  /** Valeur de base, réservée à l'économie (étape 2). */
  value: number;
  /** Demi-dimensions de la boîte de collision. */
  halfSize: readonly [x: number, y: number, z: number];
  /** Fréquence relative d'apparition. */
  frequency: number;
  /** Profondeurs d'apparition, de 0 (haut de la nappe) à 1 (bas). */
  depth: readonly [min: number, max: number];
  /** Couleur des éclats au moment du choc. */
  color: string;
}

export const JUNK_TYPES = {
  bag: { mass: 0.15, drag: 0.05, value: 1, halfSize: [0.32, 0.4, 0.16], frequency: 5, depth: [0, 0.9], color: '#b9e3c0' },
  can: { mass: 0.25, drag: 0.15, value: 1, halfSize: [0.2, 0.3, 0.2], frequency: 5, depth: [0, 1], color: '#f08a24' },
  phone: { mass: 0.35, drag: 0.25, value: 4, halfSize: [0.22, 0.4, 0.06], frequency: 3, depth: [0.2, 1], color: '#e9e6df' },
  sneaker: { mass: 0.5, drag: 0.4, value: 2, halfSize: [0.45, 0.24, 0.2], frequency: 4, depth: [0, 1], color: '#6d4bc3' },
  tyre: { mass: 1.8, drag: 0.9, value: 6, halfSize: [0.52, 0.52, 0.18], frequency: 2, depth: [0.35, 1], color: '#e24b5b' },
  fridge: { mass: 4, drag: 1.9, value: 15, halfSize: [0.45, 0.8, 0.42], frequency: 1.5, depth: [0.6, 1], color: '#79c7d4' },
} as const satisfies Record<string, JunkType>;

export type JunkId = keyof typeof JUNK_TYPES;
export const JUNK_IDS = Object.keys(JUNK_TYPES) as JunkId[];

const HEAVIEST = Math.max(...JUNK_IDS.map((id) => JUNK_TYPES[id].mass));
/** Force ressentie, de 0 à 1. Toutes les réactions (secousse, arrêt, vibration) en dépendent. */
export const impactOf = (id: JunkId) => Math.sqrt(JUNK_TYPES[id].mass / HEAVIEST);
