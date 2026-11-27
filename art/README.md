# Illustrations

Le jeu cherche `public/art/<clé>.webp` (clés : `titre`, `aube`, `lunes`, `pierres`, `ponts`, `jumelles`).
Si un fichier manque, le décor est peint au code (`src/render/backdrop.ts`) : le jeu reste complet.

Les descriptions sont dans `prompts/` (ADN commun + une scène par jardin). Format conseillé :
1080×1920 (portrait) ; convertir en WebP qualité 80.
