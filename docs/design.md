# Conception

## Idée

Une satire dans l'esprit de Cookie Clicker, en 3D isométrique. Le projet sert aussi à éprouver cette pile web : Three.js, Rapier, TypeScript et Vite.

Un agent travaille pour une entreprise-gouvernement d'une autre planète, froide, sinistre et mystérieuse. Elle le paie pour nettoyer le ciel d'une planète qui surconsomme. Le personnel mêle humains et robots, tous très technophiles.

La première action est manuelle, puis tout tend vers l'automatisation. Plus on nettoie, plus les humains consomment et plus les installations sont difficiles à entretenir. La mission n'est jamais accomplie.

Deux jauges le racontent :

- **Rendement** : monte toujours.
- **Ciel propre** : ne tient jamais.

## Fin

La seule façon de gagner est le bouton **Arrêter**, disponible dès le début. Une fois pressé, il faut tenir environ deux minutes sans rien toucher, pendant que le jeu tente de faire reprendre le travail. Reprendre annule l'arrêt.

S'arrêter dès le début donne une fin secrète.

## Évolution

Chaque palier retire un geste au joueur :

1. seul
2. moulinet motorisé
3. collègues
4. grue
5. tapis roulant et compacteur
6. robots à la place des collègues
7. dirigeables et drones
8. tour de gestion automatique

La station grandit par modules carrés sur une grille et la caméra recule. On construit en touchant un emplacement vide.

## Style

Direction proposée, pas encore validée. Les images de `docs/concept/` sont des ambiances générées par IA : la station seule, avec la grue, puis en usine géante.

- Départ pâle : blanc cassé, béton, vert administratif, avec des déchets colorés.
- Le monde s'assombrit à mesure que l'usine grandit.
- Formes simples, peu de polygones.
- Objets inventés et génériques, aucune vraie marque.

L'interface est en français, avec des textes prêts à traduire. Pas de compte, de publicité ni d'achat.

## Feuille de route

1. Le geste, avec des formes provisoires.
2. Économie, trois améliorations (moulinet, collègue, grue), effet rebond.
3. Bouton Arrêter, fin, sauvegarde locale versionnée.
4. Modèles (Higgsfield, Blender) et son.
5. Optimisation mobile, PWA, publication.

Le prototype complet est une tranche de 5 à 10 minutes. Le mode sabotage est reporté. L'étape 2 ne commence que si le geste est amusant sur téléphone.

## Étape 1 : choix faits

- **Lancer comme une fronde** : l'hameçon part à l'opposé du geste, toujours vers le bas. Tirer vers le haut ou vers le bas marche aussi bien, pour rester jouable d'une main.
- **Viser en relatif** : pendant la remontée, l'hameçon suit le déplacement du doigt et non sa position. Le pouce ne cache pas la prise.
- **Aide discrète** : les déchets proches sont attirés vers l'hameçon. Un test simule des lancers sans viser et vérifie que plus de 80 % rapportent quelque chose (88 % mesurés).
- **Poids** : la masse gêne la visée et accentue le balancement ; un frein séparé ralentit la remontée.
- **Impact** : une seule force par déchet, tirée de sa masse, règle tout ce qui se ressent : arrêt sur image, secousse, courbure de la canne, enfoncement de la station, vibration. Les objets lourds montent par à-coups. Les réglages sont dans `TUNING.feel`.
- **Fil** : purement visuel. La physique ne connaît qu'une distance maximale.
- **Valeur** : chaque déchet a une valeur dans les données, inutilisée jusqu'à l'étape 2. Le compteur ajoute 1 par déchet.

## Étape 2 : choix faits

- **Le rebond passe par l'argent** : chaque déchet retiré fait monter le rendement, qui multiplie les gains. L'entreprise paie donc mieux à mesure que les humains consomment. Le rendement ne baisse jamais.
- **Ciel propre** : compare ce qu'on nettoie depuis peu à ce que les humains jettent. Une amélioration le fait remonter, puis il retombe. Le ciel se ternit et se remplit de déchets, qui montent de la ville.
- **Moulinet** (5 niveaux) : remonte sans maintenir. Maintenir sert encore à viser.
- **Collègue** (3 personnes) : pêche seul les objets légers.
- **Grue** (3 niveaux) : attrape seule les objets lourds.
- **Modules** : collègue et grue apparaissent sur les emplacements voisins et la caméra recule. Pour l'instant on achète par des cartes en bas de l'écran, au pouce ; toucher un emplacement vide viendra avec le choix des emplacements.
- **Rythme** : un joueur simulé achète le moulinet vers 45 s, le collègue vers 2 min, la grue vers 4 min 30, et finit tout en 9 min environ. `tests/progression.test.ts` surveille ce rythme.
- **Plus tard** : l'entretien des installations, prévu par le concept, n'existe pas encore.

## Budgets mobiles de départ

Premier chargement sous 10 à 20 Mo, 100 à 200 appels de dessin, `devicePixelRatio` plafonné (1,75 aujourd'hui), pas d'ombre en temps réel, 60 déchets simulés au plus.
