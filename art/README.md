# Illustrations

Le jeu cherche `public/art/<clé>.webp` (clés : `titre`, `aube`, `lunes`, `pierres`, `ponts`, `jumelles`).
Si un fichier manque, le décor est peint au code (`src/render/backdrop.ts`) : le jeu reste complet.

Les descriptions sont dans `prompts/` (ADN commun + une scène par jardin). Format conseillé :
1080×1920 (portrait) ; convertir en WebP qualité 80.

## Illustrations en place (version 1.8)

Les six illustrations de `public/art/` ont été peintes avec Nano Banana Pro sur Higgsfield (forfait payant
de Kevin, usage commercial permis), en 2K, à partir des prompts de `prompts/` (ADN commun + scène),
puis réduites à 1080 px de large en WebP. `tests/art.test.ts` vérifie qu'elles sont toutes là et légères.
