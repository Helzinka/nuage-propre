import type { JunkId } from './junk';

const fr = {
  title: 'Nuage Propre',
  counter: 'Déchets retirés',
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
};

export type Texts = typeof fr;
/** Pour traduire : ajouter un objet du type Texts et le choisir ici. */
export const TEXTS: Texts = fr;
