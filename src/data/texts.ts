import type { JunkId } from './junk';
import type { UpgradeId } from './upgrades';

const fr = {
  title: 'Nuage Propre',
  credits: 'Crédits',
  yield: 'Rendement',
  clean: 'Ciel propre',
  removed: 'déchets retirés',
  max: 'Complet',
  loading: 'Prise de poste…',
  hintCast: 'Glisse en arrière, puis relâche pour lancer',
  hintReel: 'Maintiens pour remonter, glisse à gauche ou à droite pour viser',
  empty: 'Rien',
  error: 'Le jeu n’a pas pu démarrer. Il a besoin de WebGL 2 : essaie avec un navigateur à jour.',
  junk: {
    bag: 'Sac plastique',
    can: 'Canette',
    phone: 'Téléphone',
    sneaker: 'Basket',
    tyre: 'Pneu',
    fridge: 'Frigo',
  } satisfies Record<JunkId, string>,
  upgrades: {
    reel: { name: 'Moulinet', first: 'Remonte tout seul', next: 'Remonte plus vite' },
    colleague: { name: 'Collègue', first: 'Pêche les objets légers', next: 'Un agent de plus' },
    crane: { name: 'Grue', first: 'Attrape les objets lourds', next: 'Tourne plus vite' },
  } satisfies Record<UpgradeId, { name: string; first: string; next: string }>,
  /** Notes de la direction, affichées quand le rendement atteint le seuil. */
  notices: [
    { at: 1.3, text: 'Bon travail. La consommation a augmenté : elle se sent rassurée.' },
    { at: 2, text: 'Rendement doublé. Le ciel, lui, n’est pas dans tes objectifs.' },
    { at: 3, text: 'Les humains achètent davantage. Ils savent que tu es là.' },
    { at: 5, text: 'La direction te félicite pour ce flux de déchets record.' },
    { at: 8, text: 'Un ciel propre serait une rupture de contrat.' },
    { at: 12, text: 'Rappel : ta mission n’a pas de date de fin.' },
  ],
};

export type Texts = typeof fr;
/** Pour traduire : ajouter un objet du type Texts et le choisir ici. */
export const TEXTS: Texts = fr;
