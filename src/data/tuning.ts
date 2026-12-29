/**
 * Réglages du geste. Unités : monde (≈ mètres) et secondes.
 * L'origine est le bout de la canne ; tout se joue dans le plan z = 0.
 */
export const TUNING = {
  step: 1 / 60,
  gravity: 14,

  cast: {
    /** En dessous de cette traction (0 à 1), relâcher annule le lancer. */
    minPull: 0.15,
    /** Longueur de fil selon la puissance. */
    line: { min: 5, max: 14.5 },
    speed: { min: 3, max: 10 },
    /** Angle maximal par rapport à la verticale, en radians. */
    maxAngle: 0.95,
  },

  reel: {
    speed: 4.5,
    /** Longueur de fil quand la prise est en haut. */
    topLine: 0.9,
    /** L'hameçon doit avoir plongé d'autant avant de pouvoir remonter : un appui trop rapide n'annule pas le lancer. */
    minDive: 2.5,
    /** Avance maximale du moulinet sur l'hameçon : relâcher arrête vraiment la remontée. */
    maxLead: 0.3,
  },

  steer: {
    stiffness: 40,
    damping: 9,
    /** Force maximale : un objet lourd se dirige donc moins bien. */
    maxForce: 42,
    /** Amplitude par rapport à la longueur du fil. */
    reach: 0.8,
  },

  hook: {
    mass: 1,
    catchRadius: 0.38,
    /** Aide discrète : les déchets proches sont attirés vers l'hameçon. */
    assistRadius: 2.3,
    assistSpeed: 5,
    linearDamping: 0.45,
  },

  field: {
    top: -3.4,
    bottom: -13.6,
    /** Déchets par unité de largeur, d'un ciel propre à un ciel saturé. */
    density: [1.7, 2.8],
    maxCount: 60,
    /** Les nouveaux déchets montent de la ville : hauteur de départ et vitesse. */
    spawnY: -16.5,
    riseSpeed: 2.2,
    driftSpeed: { min: 0.2, max: 0.7 },
  },

  /** Durée du vol entre le bout du fil et la benne. */
  depositTime: 0.5,

  /** Sensations. Chaque couple va du plus léger au plus lourd des déchets. */
  feel: {
    /** Le jeu se fige un instant au choc, en secondes. */
    catchFreeze: [0.04, 0.12],
    depositFreeze: [0.03, 0.1],
    /** Mou laissé au fil à la prise : l'objet tombe, puis le fil claque. */
    catchSlack: [0.25, 1.1],
    /** Vitesse de chute donnée par la prise. */
    catchDrop: [1.5, 5],
    /** Coups de moulinet : amplitude maximale et nombre par seconde. */
    heave: 0.75,
    heaveRate: 1.8,
    /** Secousse de l'écran, en unités du monde. */
    shake: [0.08, 0.42],
  },
} as const;

export const scaled = ([light, heavy]: readonly [number, number], impact: number) => light + (heavy - light) * impact;
