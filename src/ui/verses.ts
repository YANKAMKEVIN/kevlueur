/** Petits vers affichés quand un bassin s'apaise. */
export const VERSES: readonly (readonly [string, string])[] = [
  ['L’eau retient son souffle,', 'le lotus ouvre la nuit.'],
  ['Une lueur passe', 'et l’étang se souvient d’elle.'],
  ['Rien ne presse ici :', 'la lumière sait attendre.'],
  ['Le verre a tourné,', 'la lune a trouvé sa route.'],
  ['Sous les nénuphars', 'dorment des chemins de lune.'],
  ['Un geste, un silence,', 'puis la fleur qui se déplie.'],
  ['La carpe s’étonne :', 'le bassin brille sans soleil.'],
  ['Chaque canal clos,', 'la nuit devient une lampe.'],
  ['On ne force pas l’eau,', 'on lui montre le passage.'],
  ['Le vent sur l’étang', 'emporte un pétale ambré.'],
  ['Dans le verre froid', 'une couleur se réchauffe.'],
  ['La lueur s’arrête', 'là où le lotus l’attend.'],
];

export function verseFor(id: string): readonly [string, string] {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return VERSES[h % VERSES.length];
}
