/** Étiquettes et supports : « Presse » et « presse » sont le même nom. La première écriture connue reste. */
export const cleDeNom = (nom: string): string => nom.trim().normalize('NFC').toLowerCase();

/** Clé du nom → première écriture rencontrée. */
export function ecrituresDeNoms(noms: Iterable<string>): Map<string, string> {
  const ecritures = new Map<string, string>();
  for (const n of noms) if (!ecritures.has(cleDeNom(n))) ecritures.set(cleDeNom(n), n);
  return ecritures;
}

/** Retire les doublons et reprend l'écriture déjà connue, s'il y en a une. */
export const unirNoms = (noms: string[], connues: ReadonlyMap<string, string> = new Map()): string[] =>
  [...ecrituresDeNoms(noms)].map(([cle, nom]) => connues.get(cle) ?? nom);
