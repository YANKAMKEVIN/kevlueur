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
- Sons et ambiance générés en direct (Web Audio), vibrations légères, signes de couleur pour daltoniens, mouvements réduits.

Chaque bassin est soluble **par pure déduction** (aucun essai à l'aveugle) : c'est vérifié par le solveur dans les tests.

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevlueur/releases/latest/download/kevlueur.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, écran toujours allumé, icône et écran de démarrage tirés du jeu lui-même (un bassin de lumière).
- Bouton retour :
  - il referme d'abord la carte affichée (leçon, bassin réussi, confirmation) ;
  - dans un bassin, il en sort vers la liste des bassins (la position des tuiles est gardée) ;
  - les bassins ramènent aux jardins, les jardins et les réglages au titre ;
  - au titre, il quitte l'appli.
- Quand l'appli passe derrière, le son se coupe et la progression est enregistrée.
- Tout est embarqué, polices comprises : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : bassins résolus en touchant les tuiles, bouton retour, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Technique

- TypeScript strict, Vite, rendu Canvas 2D avec couche statique pré-rendue et qualité adaptative (mobile).
- `src/core` modèle et évaluation de la lumière · `src/gen` générateur et recettes des 60 bassins · `src/solver` solveur par propagation de contraintes · `src/game` partie et progression · `src/save` sauvegarde · `src/render` rendu · `src/audio` sons · `src/ui` écrans.
- **Sauvegarde versionnée** : enveloppe `{v, sum, data}` avec somme de contrôle, copie de secours, migrations (v1 → v2), validation stricte.
- **Tests** : `npm test` (Vitest, ~100 tests dont les 60 bassins et 100 bassins infinis résolus par le solveur).
- **Parcours complet** : `npm run build && npm run e2e`. Un bot joue les 60 bassins dans Chromium en tapant sur les tuiles (le plan vient du solveur, qui ne lit que ce qui est affiché), puis vérifie le jardin infini, la reprise, la copie de secours et le jeu tactile sur iPhone.
- **CI bloquante** (`.github/workflows/ci.yml`) : types, lint, tests, build, parcours navigateur, puis déploiement GitHub Pages.

```bash
npm ci
npm run dev       # développement
npm run ci        # types + lint + tests + build
npm run e2e       # parcours complet (après build)
```
