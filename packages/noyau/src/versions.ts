/** Versions du texte public : modifier, valider, revenir en arrière. */
import { ARCHIVEE, ROLE_INSUFFISANT, blocage, refus, succes } from './resultat';
import type { Fiche, Instant, Resultat, Role, Version } from './types';

const plusHaute = (versions: Version[]): Version | null =>
  versions.reduce<Version | null>((max, v) => (max === null || v.numero > max.numero ? v : max), null);

/** La dernière validée : c'est la version publique. */
export const versionValidee = (f: Fiche): Version | null => plusHaute(f.versions.filter((v) => v.valideeLe !== null));

/** La dernière version, si elle n'est pas validée. */
export function versionEnAttente(f: Fiche): Version | null {
  const derniere = plusHaute(f.versions);
  return derniere !== null && derniere.valideeLe === null ? derniere : null;
}

function ajouter(f: Fiche, textePublic: string, par: string, maintenant: Instant): Fiche {
  const numero = (plusHaute(f.versions)?.numero ?? 0) + 1;
  const version: Version = { numero, textePublic, creeeLe: maintenant, creeePar: par, valideeLe: null, valideePar: null };
  return { ...f, versions: [...f.versions, version] };
}

export function modifierTexte(f: Fiche, texte: string, par: string, maintenant: Instant): Resultat<Fiche> {
  if (f.archiveeLe !== null) return refus(ARCHIVEE);
  if (plusHaute(f.versions)?.textePublic === texte) return succes(f);
  return succes(ajouter(f, texte, par, maintenant));
}

const INCONNUE = blocage('mots_non_valides', 'Cette version n’existe pas.');

export function revenirA(f: Fiche, numero: number, par: string, maintenant: Instant): Resultat<Fiche> {
  if (f.archiveeLe !== null) return refus(ARCHIVEE);
  const ancienne = f.versions.find((v) => v.numero === numero);
  return ancienne ? succes(ajouter(f, ancienne.textePublic, par, maintenant)) : refus(INCONNUE);
}

/** `numero` est la version affichée à l'écran : elle doit être encore la dernière. */
export function validerVersion(
  f: Fiche, numero: number, role: Role, par: string, maintenant: Instant,
): Resultat<Fiche> {
  if (role !== 'proprietaire') return refus(ROLE_INSUFFISANT);
  if (f.archiveeLe !== null) return refus(ARCHIVEE);
  const derniere = plusHaute(f.versions);
  if (derniere === null) return refus(INCONNUE);
  if (derniere.numero !== numero) {
    return refus(blocage('mots_non_valides', 'Le texte a changé entre-temps. Relisez-le avant de valider.'));
  }
  if (derniere.valideeLe !== null) return succes(f);
  return succes({
    ...f,
    versions: f.versions.map((v) => (v.numero === numero ? { ...v, valideeLe: maintenant, valideePar: par } : v)),
  });
}
