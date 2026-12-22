# RoboLab · Repères pour le design et le code

## Identité

Le robot donne la couleur des titres et des actions. Le décor de saison reste en arrière-plan. Les surfaces de lecture gardent un fond indigo sombre. La navigation conserve cinq destinations grâce au regroupement des recettes et des menus dans Nutrition. RoboLab occupe maintenant un écran entier.

| Robot | Ancienne apparence proposée | Stades | Mouvement et signature |
| --- | --- | --- | --- |
| Volcan | sismique, flamme, volcan | Braise, Basalte, Caldeira, Éruption | Rebonds, fissures, jets de braises |
| Titan | titan | Rivet, Forge, Bastion, Colosse | Pas lourds, épaules larges, jauges mécaniques |
| Gaia | sylve, aube | Graine, Bourgeon, Floraison, Canopée | Balancement, feuilles, fleurs et pétales |
| Nova | eclair ou modèle de repli | Poussière, Orbite, Pulsar, Supernova | Lévitation, étoiles et satellites |
| Frost | glacial | Givre, Cristal, Glacier, Aurore | Glisse, éclats de glace, reflets |
| Phantom | ombre | Écho, Mirage, Spectre, Éclipse | Dérive et interférences lumineuses |

La proposition initiale se confirme ou se remplace après la création du profil. La colonne historique `avatar` reste lisible. Le prénom n’est pas affiché dans un salon privé. Les autres membres voient le pseudo choisi et l’apparence.

## Composants et animation

- `src/app/connected.css` rassemble les composants du RoboLab. Grille de 4, 8, 12, 16 et 24 px, actions du labo de 44 px minimum, contours contrastés, police Beyond Bits pour les titres et police système pour les champs. Les panneaux, dialogues, aperçus, messages d’échec et commandes partagent les mêmes variables.
- `src/lib/connected/model.ts` définit les modèles, les palettes à cinq nuances, les objets, les saisons et les récompenses. `Hub.tsx` applique les couleurs au profil actif. Les textes suivent `copy.ts` et `crew.ts` avec les dictionnaires historiques et `ui-copy.ts`.
- `pixel.ts` anime une grille articulée de 64 unités entourée de marges. La surface des portraits passe à 144 × 144, avec un niveau de détail au demi-pixel logique. Les petites icônes restent à 72 × 72. Les couches comprennent le dos, les membres, la coque, les yeux, la tête, les outils et les particules. La toque remplace temporairement l’objet de tête en cuisine.
- `scene.ts` dessine le laboratoire, les cartes et le Wrapped sur une grille de 240 × 120. Le robot reste entre les deux pinces. La salle de sport mesure 160 × 90 unités, rendues en 320 × 180 pixels. `Sprite.tsx` suspend le rendu hors écran et en arrière-plan. Il vise environ 15 images par seconde en séance et 10 pour les autres vues.
- `Companion.tsx` suit le temps actif. La boucle enchaîne course pendant 7 s, curls pendant 7 s et récupération pendant 4 s. Ces durées concernent le dessin uniquement. La pause affiche la récupération, la fin déclenche la joie. Un bouton replie la scène. Les options de réduction et d’arrêt des animations restent accessibles dans **Modifier**.
- `ExerciseLog.tsx` place les champs avant le guide. Le seul personnage de la fiche est la silhouette turquoise. `exercise-pixel.ts` dessine 49 mouvements sur une grille de 64 × 64 à partir des identifiants du catalogue. `ExerciseAnimation.tsx` partage l’horloge et l’observation des éléments visibles. En ouvrant une fiche, la liste cesse de s’animer.
- Les sept emplacements sont tête, yeux, visage, dos, finition, mouvement et aura. Équiper une seconde fois retire l’objet. Les cinq degrés de rareté sont décoratifs. L’essayage d’un objet verrouillé ne change jamais la tenue enregistrée.
- RoboLab est un onglet principal. Il réunit l’atelier, Crew et les souvenirs. La sélection du premier robot reste dans une boîte de dialogue. Le menu Nutrition réunit menus et recettes. Le bouton de jeu s’intègre à la barre du labo et à celle de Nutrition. Il reste déplaçable sur l’accueil et s’efface pendant la séance.

## Progression

| Déblocage | Objet |
| --- | --- |
| Départ | Casquette |
| Sport | Visière |
| Recettes | Sourire |
| Progression | Finition menthe |
| Arcade | Salut |
| Crew | Sac |
| Trois rubriques et saison correspondante | Objet de saison |
| Rangs 1 à 10 | Casque, rubis, étincelles, lunettes, jetpack, halo, danse, ailes, couronne et prisme |
| Première carte Wrapped gardée dans la galerie | Comète |

Les objets déjà attribués restent disponibles. Les anciennes données de ville sont ignorées et conservées dans le profil historique.

Le stade II se débloque après trois rubriques découvertes ou au rang Bronze. Les stades III et IV correspondent à Diamant et Challenger. Le meilleur stade, les objets et les récompenses de saison sont persistés. Le compteur de jours consécutifs ne décide jamais de leur conservation. Les dix rangs après Novice offrent chacun un objet déterministe. Une comète récompense l’enregistrement d’un Wrapped.

Le score historique repose sur les dates distinctes de sport et de repas, avec un bonus pour la quête. Le correctif français reconnaît aussi les noms traduits. Le choix de l’utilisateur de réinitialiser ses journaux a un effet différent d’une pause. Le dialogue de réinitialisation détaille explicitement les données touchées.

## Contrôle visuel hors ligne

`node tests/art.mjs` génère `Robots.html` dans `GB_SHOTS`, par défaut `../scratch`. La page embarque la police, le moteur et les dictionnaires du projet, sans réseau ni session. On peut sélectionner les poses, les saisons, les objets et la langue, et arrêter l’animation. Elle permet d’examiner les quatre stades indépendamment des conditions de déblocage. Cette planche de contrôle reste en dehors des routes de production.


`node tests/motion.mjs` produit `Mouvements.html` dans le même dossier. Cette deuxième planche montre les quatre scènes de séance avec le robot de son choix et les 49 démonstrations. Les boutons permettent de mettre en pause ou de changer de langue.
