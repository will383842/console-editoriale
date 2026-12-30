/** Versions du texte public et de son image : modifier, valider, revenir en arrière. */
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

/** Une version sans image n'écrit pas la rubrique : les anciens fichiers restent identiques. */
function ajouter(f: Fiche, textePublic: string, image: string | null, par: string, maintenant: Instant): Fiche {
  const numero = (plusHaute(f.versions)?.numero ?? 0) + 1;
  const version: Version = {
    numero, textePublic, creeeLe: maintenant, creeePar: par, valideeLe: null, valideePar: null,
    ...(image === null ? {} : { image }),
  };
  return { ...f, versions: [...f.versions, version] };
}

/** Le texte, l'image, ou les deux : une seule version en attente. Ce qui n'est pas donné est gardé. */
export function modifierVersion(
  f: Fiche, changement: { textePublic?: string; image?: string | null }, par: string, maintenant: Instant,
): Resultat<Fiche> {
  if (f.archiveeLe !== null) return refus(ARCHIVEE);
  const derniere = plusHaute(f.versions);
  const texte = changement.textePublic ?? derniere?.textePublic ?? '';
  const image = changement.image === undefined ? (derniere?.image ?? null) : changement.image;
  // Sans aucune version, « aucune image » ne change rien ; un texte, même vide, en crée une.
  const rienDeNeuf = derniere === null
    ? changement.textePublic === undefined && image === null
    : derniere.textePublic === texte && (derniere.image ?? null) === image;
  return rienDeNeuf ? succes(f) : succes(ajouter(f, texte, image, par, maintenant));
}

export const modifierTexte = (f: Fiche, texte: string, par: string, maintenant: Instant): Resultat<Fiche> =>
  modifierVersion(f, { textePublic: texte }, par, maintenant);

const INCONNUE = blocage('mots_non_valides', 'Cette version n’existe pas.');

export function revenirA(f: Fiche, numero: number, par: string, maintenant: Instant): Resultat<Fiche> {
  if (f.archiveeLe !== null) return refus(ARCHIVEE);
  const ancienne = f.versions.find((v) => v.numero === numero);
  return ancienne ? succes(ajouter(f, ancienne.textePublic, ancienne.image ?? null, par, maintenant)) : refus(INCONNUE);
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
