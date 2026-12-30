/** Restaurer n'allume rien : ce qui sort après est exactement ce qui sortait avant, ou rien. */
import { exportables } from './export';
import type { Fiche, Instant } from './types';
import { versionValidee } from './versions';

/** Tout ce qui sort d'une fiche, ou décide si elle peut sortir. */
const COMPARES = [
  'type', 'titrePublic', 'dateEvenement', 'lien', 'auteur', 'publics', 'supports',
  'niveau', 'droits', 'personnes', 'dependances', 'reponsesRequises',
] as const satisfies readonly (keyof Fiche)[];

const visage = (f: Fiche): string =>
  JSON.stringify([versionValidee(f)?.textePublic ?? null, versionValidee(f)?.image ?? null, ...COMPARES.map((c) => f[c])]);

/**
 * Les fiches de la copie à éteindre avant de remplacer les données. Une fiche ne reste
 * allumée que si elle l'est des deux côtés et strictement identique. Une fiche retenue
 * aujourd'hui, que la copie ferait ressortir, s'éteint aussi.
 */
export function aEteindreALaRestauration(actuelles: Fiche[], copiees: Fiche[], maintenant: Instant): Fiche[] {
  const parNumero = new Map(actuelles.map((f) => [f.numero, f]));
  const dehors = (fiches: Fiche[]) => new Set(exportables(fiches, maintenant).map((f) => f.numero));
  const sortent = dehors(actuelles);
  const sortiraient = dehors(copiees);
  return copiees.filter((f) => {
    if (!f.allumee) return false;
    const actuelle = parNumero.get(f.numero);
    if (!actuelle?.allumee) return true;
    if (sortiraient.has(f.numero) && !sortent.has(f.numero)) return true;
    return visage(actuelle) !== visage(f);
  });
}
