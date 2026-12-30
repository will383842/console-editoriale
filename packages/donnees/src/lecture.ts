/** Lecture prudente des octets reçus : taille, UTF-8, profondeur, clés dangereuses. */
import { echec, type Lecture } from './erreurs';
import { LIMITES } from './limites';

const DANGEREUSES = new Set(['__proto__', 'constructor', 'prototype']);
/** Aucun secret ne doit passer par les zones libres (réglages, journal). */
const SECRETES = /mot.?de.?passe|password|totp|secret|secours|jeton|token|phrase|^sessions?$/i;

/** Texte UTF-8, sans la marque BOM. */
export function lireTexte(octets: Uint8Array): Lecture<string> {
  if (octets.byteLength > LIMITES.octets) return echec('Fichier trop gros.');
  try {
    return { ok: true, valeur: new TextDecoder('utf-8', { fatal: true }).decode(octets) };
  } catch {
    return echec('Ce fichier n’est pas un texte UTF-8.');
  }
}

export function lireJson(octets: Uint8Array): Lecture<unknown> {
  const texte = lireTexte(octets);
  if (!texte.ok) return texte;
  let valeur: unknown;
  try {
    valeur = JSON.parse(texte.valeur);
  } catch {
    return echec('Ce fichier n’est pas un JSON lisible.');
  }
  const defaut = defautDeStructure(valeur);
  return defaut ? { ok: false, erreurs: [defaut] } : { ok: true, valeur };
}

/**
 * Parcours sans récursion : une imbrication énorme ne fait pas déborder la pile.
 * Rend le premier défaut, ou `null`.
 */
export function defautDeStructure(racine: unknown): { endroit: string; message: string } | null {
  const aVoir: [unknown, number, string][] = [[racine, 0, '']];
  while (aVoir.length > 0) {
    const [valeur, profondeur, chemin] = aVoir.pop()!;
    if (typeof valeur !== 'object' || valeur === null) continue;
    if (profondeur > LIMITES.profondeur) return { endroit: chemin.slice(0, 200), message: 'Contenu trop imbriqué.' };
    for (const [cle, fille] of Object.entries(valeur)) {
      const ici = Array.isArray(valeur) ? `${chemin}[${cle}]` : chemin ? `${chemin}.${cle}` : cle;
      if (DANGEREUSES.has(cle)) return { endroit: ici, message: 'Nom de champ interdit.' };
      aVoir.push([fille, profondeur + 1, ici]);
    }
  }
  return null;
}

/** Vrai si un nom de champ, à n'importe quelle profondeur, ressemble à un secret. */
export function contientUnSecret(valeur: unknown): boolean {
  if (typeof valeur !== 'object' || valeur === null) return false;
  return Object.entries(valeur).some(
    ([cle, fille]) => (!Array.isArray(valeur) && SECRETES.test(cle)) || contientUnSecret(fille),
  );
}
