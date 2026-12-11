# KEVLUEUR — Le Jardin des Lueurs

Un puzzle zen de lumière, jouable dans le navigateur, sur ordinateur et sur téléphone.

Un étang de nuit pavé de tuiles hexagonales en verre. Touchez une tuile pour la faire tourner et guidez la lueur des **pierres de lune** jusqu'aux **lotus**. Quand deux lumières se rejoignent, elles se mélangent (corail + azur = orchidée, les trois = lune) et chaque lotus attend sa propre teinte. Un bassin est apaisé quand tous les lotus fleurissent et qu'aucun canal ne reste ouvert. Pas de chrono, pas d'échec : chaque lotus joue une note.

## Contenu

- **5 jardins, 60 bassins**, chacun avec sa mécanique :
  1. *Premières lueurs* : la lumière blanche, les bases.
  2. *Les trois lunes* : corail, jade, azur et leurs mélanges.
  3. *Pierres sculptées* : tuiles scellées qui ne tournent pas, formes en fleur et en anneau.
  4. *Ponts de verre* : deux lumières se croisent sur une même tuile sans se mêler.
  5. *Les jumelles* : tuiles liées qui tournent ensemble.
- **Jardin infini** : bassins générés sans fin, ouvert après 12 bassins.
- Indice (place une tuile juste), annuler, reprendre ; clic droit pour tourner dans l'autre sens.
- **Premier lancement** : « Entrer dans le jardin » ouvre tout de suite le premier bassin, qui se gagne en un geste (une main montre la tuile à tourner, le reste s'assombrit). Ensuite, la règle de chaque jardin tient en une ligne sous le titre, sans fenêtre à fermer.
- **Bassin apaisé** : 8 titres qui varient, une phrase qui nomme la réussite, les lignes arrivent l'une après l'autre et la prochaine récompense vient en dernier.
- Sons et ambiance générés en direct (Web Audio), vibrations légères, mouvements réduits. Chaque lumière porte un signe en plus de sa couleur (réglable), et la palette reste distincte en protanopie, deutéranopie et tritanopie.

- **La lumière court** (version 1.4) : quand un geste allume des tuiles, la lueur part de la tuile touchée et gagne les suivantes une à une, avec un éclat à chaque allumage ; un lotus s'ouvre (et chante) quand elle l'atteint. À la victoire, la vague part des pierres de lune, les lotus éclosent dans l'ordre où elle les touche, puis l'aube se lève sur l'étang avant la carte de réussite (`src/render/flow.ts`, testé dans `tests/flow.test.ts`). Rien de tout ça en mouvements réduits.

![Avant / après : la lumière qui court](docs/captures/ordi-avant-apres.webp)

- **Le bassin reste en vue** (version 1.5) : à la victoire, la carte devient une feuille du bas compacte qui glisse depuis le bord ; le jardin illuminé remonte entier au-dessus d'elle au lieu de disparaître sous un voile (`liftArea` dans `src/render/layout.ts`, testé dans `tests/layout.test.ts`). Le bouton « Bassin suivant » reste sous le pouce, à 75 % de la hauteur, et le haïku ferme la feuille. Les outils s'effacent, il n'y a plus rien à tourner.

![Avant / après : la feuille de réussite](docs/captures/reussite-avant-apres.webp)

- **Bassin du jour** (version 1.6) : après trois bassins, l'accueil montre la carte du jour, avec un bassin neuf chaque jour, le même toute la journée, pris dans un jardin déjà ouvert (on n'y croise que des règles connues). La carte affiche aussi la série de jours d'affilée et la semaine du lundi au dimanche, avec un lotus doré pour chaque jour apaisé. À la victoire, la pastille du jour s'allume sur la feuille de réussite (le geste rituel), qui annonce la série et le rendez-vous du lendemain ; « Continuer le jardin » reprend ensuite les bassins. Le code est dans `src/game/daily.ts` et `src/app/daily.ts`, testé dans `tests/daily.test.ts` et dans le parcours mobile. La série est gardée dans la sauvegarde ; une ancienne sauvegarde reste valide.

![Avant / après : le bassin du jour](docs/captures/tour3-bassin-du-jour.webp)

- **Les jardins peints** (version 1.8) : le titre et les cinq jardins ont maintenant leur illustration peinte à la gouache et à l'aquarelle (étang de nuit, une scène par mécanique : l'aube, les trois lunes, les pierres sculptées, les ponts de verre, les pavillons jumeaux). Elles servent de fond à l'accueil, aux cartes des jardins et aux bassins (`public/art/`, prompts dans `art/prompts/`). Le décor peint au code reste en secours si une image manque. Contrôle : `tests/art.test.ts`.

![Avant / après : les jardins peints](docs/captures/jardins-peints-avant-apres.webp)

Chaque bassin est soluble **par pure déduction** (aucun essai à l'aveugle) : c'est vérifié par le solveur dans les tests.

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevlueur/releases/latest/download/kevlueur.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, écran toujours allumé, icône et écran de démarrage tirés du jeu lui-même (un bassin de lumière).
- Bouton retour :
  - il referme d'abord la carte affichée (bassin réussi, confirmation) ;
  - dans un bassin, il en sort vers la liste des bassins (la position des tuiles est gardée) ;
  - les bassins ramènent aux jardins, les jardins et les réglages au titre ;
  - au titre, il quitte l'appli.
- Quand l'appli passe derrière, le son se coupe et la progression est enregistrée.
- Tout est embarqué, polices comprises : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : bassins résolus en touchant les tuiles, bouton retour, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevlueur` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Technique

- TypeScript strict, Vite, rendu Canvas 2D avec couche statique pré-rendue et qualité adaptative (mobile).
- `src/core` modèle et évaluation de la lumière · `src/gen` générateur et recettes des 60 bassins · `src/solver` solveur par propagation de contraintes · `src/game` partie et progression · `src/save` sauvegarde · `src/render` rendu · `src/audio` sons · `src/ui` écrans · `src/app` application (écrans reliés au jeu, entrées, boutons). Un test d'architecture refuse tout fichier de plus de 400 lignes.
- **Sauvegarde versionnée** : enveloppe `{v, sum, data}` avec somme de contrôle, copie de secours, migrations (v1 → v2), validation stricte.
- **Tests** : `npm test` (Vitest, 131 tests dont les 60 bassins et 100 bassins infinis résolus par le solveur, le premier geste, les mots de la carte de réussite et la palette simulée en daltonisme, écart ΔE d'au moins 10).
- **Parcours complet** : `npm run build && npm run e2e`. Un bot joue les 60 bassins dans Chromium en tapant sur les tuiles (le plan vient du solveur, qui ne lit que ce qui est affiché), puis vérifie le jardin infini, la reprise, la copie de secours et le jeu tactile sur iPhone. Il mesure aussi la grille « top 10 mobile » : premier geste en moins de 10 s et un seul écran avant de jouer, bouton principal d'au moins 240 × 52 px entre 72 et 79 % de la hauteur, main fantôme sur la bonne tuile, carte de réussite en file, aucun toucher sans effet, contrastes d'au moins 4,5:1.
- **CI bloquante** (`.github/workflows/ci.yml`) : types, lint, tests, build, parcours navigateur, puis déploiement GitHub Pages.

```bash
npm ci
npm run dev       # développement
npm run ci        # types + lint + tests + build
npm run e2e       # parcours complet (après build)
```
