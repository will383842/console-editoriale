/**
 * Conditions de fond (règles 1, 2, 4, 5 et 6, plus l'archivage) : exigées pour allumer
 * ET pour rester dans l'export. Et la règle des dépendances, commune aux deux.
 */
import { ARCHIVEE, NIVEAU_JAMAIS, blocage } from './resultat';
import { estUnJour, jourParis } from './temps';
import type { Blocage, Fiche, Instant } from './types';
import { versionValidee } from './versions';

const vide = (texte: string | null) => texte === null || texte.trim() === '';

export function blocagesDeFond(f: Fiche, parNumero: Map<string, Fiche>, maintenant: Instant): Blocage[] {
  const raisons: Blocage[] = [];
  if (f.archiveeLe !== null) raisons.push(ARCHIVEE);
  if (f.niveau === 'jamais') raisons.push(NIVEAU_JAMAIS);
  if (!versionValidee(f)) raisons.push(blocage('mots_non_valides', 'Aucune version du texte n’est validée.'));

  const manquantes = f.reponsesRequises.filter((n) => {
    const reponse = parNumero.get(n);
    return !reponse || reponse.archiveeLe !== null || !versionValidee(reponse);
  });
  if (manquantes.length > 0) {
    raisons.push(blocage('reponse_manquante', 'Une réponse requise n’est pas validée.', { fiches: manquantes }));
  }

  const { contenuDeTiers, titulaire, usagePermis, finLe } = f.droits;
  if (contenuDeTiers && (vide(titulaire) || vide(usagePermis))) {
    raisons.push(blocage('droits_manquants', 'Contenu de tiers : indiquez le titulaire et l’usage permis.'));
  }
  // Le dernier jour est compris. Une date illisible vaut droits expirés.
  if (finLe !== null && (!estUnJour(finLe) || jourParis(maintenant) > finLe)) {
    raisons.push(blocage('droits_expires', 'Les droits ont expiré.'));
  }
  if (f.personnes.some((p) => !p.accordEcrit)) {
    raisons.push(blocage('accord_manquant', 'Une personne citée n’a pas donné son accord écrit.'));
  }
  return raisons;
}

/**
 * Numéros des fiches qui tiennent en public : allumées, sans blocage de fond, et dont
 * toutes les dépendances tiennent aussi. On part de toutes les candidates, puis on retire
 * jusqu'à stabilité : un cycle allumé tient, et la boucle s'arrête toujours.
 * Les fiches de `lancees` sont supposées tenir : on s'apprête à les allumer.
 */
export function tenables(
  parNumero: Map<string, Fiche>, maintenant: Instant, lancees: ReadonlySet<string> = new Set(),
): Set<string> {
  const tiennent = new Set(lancees);
  for (const f of parNumero.values()) {
    if (f.allumee && blocagesDeFond(f, parNumero, maintenant).length === 0) tiennent.add(f.numero);
  }
  let change = true;
  while (change) {
    change = false;
    for (const numero of tiennent) {
      if (lancees.has(numero)) continue;
      if (parNumero.get(numero)!.dependances.some((d) => !tiennent.has(d))) {
        tiennent.delete(numero);
        change = true;
      }
    }
  }
  return tiennent;
}

export const indexer = (fiches: Fiche[]): Map<string, Fiche> => new Map(fiches.map((f) => [f.numero, f]));
