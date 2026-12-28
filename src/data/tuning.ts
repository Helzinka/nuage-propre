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
    /** Déchets par unité de largeur. */
    density: 1.6,
    maxCount: 48,
    driftSpeed: { min: 0.2, max: 0.7 },
  },

  /** Durée du vol entre le bout du fil et la benne. */
  depositTime: 0.55,
} as const;
