/** Ce que fait le bouton retour du téléphone. */
export type ActionRetour = 'quitter' | 'fenetre' | 'partie' | 'jardins' | 'titre';

/** Ce que voit le joueur au moment d'appuyer sur retour. */
export interface EtatRetour {
  ecran: 'title' | 'gardens' | 'basins' | 'settings' | 'game';
  /** Carte affichée par-dessus (leçon, bassin réussi, confirmation), sinon null. */
  fenetre: string | null;
}

/**
 * Bouton retour : il referme d'abord la carte affichée par-dessus ; dans un bassin il en sort
 * (la position des tuiles est gardée) vers la liste des bassins ; les bassins ramènent aux
 * jardins, les jardins et les réglages au titre, et au titre on quitte l'appli.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.fenetre) return 'fenetre';
  switch (e.ecran) {
    case 'title':
      return 'quitter';
    case 'game':
      return 'partie';
    case 'basins':
      return 'jardins';
    default:
      return 'titre';
  }
}
