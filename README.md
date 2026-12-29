# Nuage Propre

*Titre provisoire.* Une satire incrémentale en 3D isométrique, jouable dans le navigateur, sur téléphone et ordinateur.

Une entreprise froide, venue d'une autre planète, te paie pour nettoyer le ciel d'un monde qui consomme trop. Tu commences seul sur ton nuage, avec une canne à pêche et une benne. Puis tout s'automatise. Plus tu nettoies, plus les humains consomment : le rendement monte, le ciel ne reste jamais propre.

![Image d'ambiance : un agent seul pêche des déchets depuis son nuage](docs/concept/1_seul.png)

*Image d'ambiance générée par IA, pas une capture du jeu.*

## État

**Étape 2 : l'économie, en test.** Le geste de pêche, les crédits, trois améliorations (moulinet, collègue, grue) et l'effet rebond fonctionnent, avec des formes provisoires. Il n'y a encore ni son, ni sauvegarde, ni fin.

## Jouer

Il faut [Node.js](https://nodejs.org) 22.12 ou plus récent.

```sh
npm install
npm run dev
```

Pour jouer sur un téléphone connecté au même Wi-Fi, lance `npm run dev:lan` et ouvre l'adresse « Network » affichée.

- **Lancer** : glisse en arrière, puis relâche. Plus tu tires, plus l'hameçon descend.
- **Remonter** : maintiens appuyé.
- **Viser** : glisse à gauche ou à droite pendant la remontée.
- **Améliorer** : touche une carte verte en bas de l'écran.

Ajoute `?debug` à l'adresse pour voir les images par seconde et les appels de dessin.

## Développer

| Commande | Effet |
| --- | --- |
| `npm test` | tests de la logique, avec la vraie physique mais sans écran |
| `npm run typecheck` | vérification des types |
| `npm run build` | version publiable dans `dist/` |

| Dossier | Contenu |
| --- | --- |
| `src/data` | déchets, améliorations, réglages et textes |
| `src/game` | règles, économie et physique (Rapier), sans aucune 3D |
| `src/render` | affichage (Three.js) et formes provisoires |
| `src/input`, `src/ui` | doigt et souris, jauges, achats et consignes |

**Ajouter un déchet** : une entrée dans `src/data/junk.ts`, son nom dans `src/data/texts.ts`, sa forme dans `src/render/junkModels.ts`. TypeScript signale ce qui manque.

## Feuille de route

1. ~~Le geste, avec des formes provisoires~~ (validé sur téléphone)
2. **Économie, trois améliorations (moulinet, collègue, grue) et effet rebond** (en test)
3. Bouton « Arrêter », fin et sauvegarde locale
4. Modèles 3D définitifs et son
5. Optimisation mobile, installation sur l'écran d'accueil, publication

Le détail est dans [docs/design.md](docs/design.md).
