/** Niveaux et rôles : qui change un niveau, qui voit quoi. */
import { ARCHIVEE, ROLE_INSUFFISANT, blocage, refus, succes } from './resultat';
import { NIVEAUX, type Fiche, type Niveau, type Resultat, type Role } from './types';

export function peutChangerNiveau(f: Fiche, vers: Niveau, role: Role): Resultat<Niveau> {
  if (role !== 'proprietaire') return refus(ROLE_INSUFFISANT);
  if (f.archiveeLe !== null) return refus(ARCHIVEE);
  if (Math.abs(NIVEAUX.indexOf(vers) - NIVEAUX.indexOf(f.niveau)) > 1) {
    return refus(blocage('niveau_non_voisin', 'Le niveau change d’un cran à la fois.'));
  }
  // « Plus tard » et « jamais » veulent dire « pas en public » : une fiche allumée s'éteint d'abord.
  if (vers !== f.niveau && (vers === 'plus_tard' || vers === 'jamais') && f.allumee) {
    const nom = vers === 'jamais' ? 'jamais' : 'plus tard';
    return refus(blocage('deja_allumee', `Éteignez la fiche avant de la passer à « ${nom} ».`));
  }
  return succes(vers);
}

/** Applique le niveau. Un vrai changement efface la première confirmation. */
export function changerNiveau(f: Fiche, vers: Niveau, role: Role): Resultat<Fiche> {
  const permis = peutChangerNiveau(f, vers, role);
  if (!permis.ok) return permis;
  return succes(vers === f.niveau ? f : { ...f, niveau: vers, premiereConfirmationLe: null });
}

/** Une fiche invisible se traite comme une fiche inexistante. */
export function visiblePour(f: Fiche, role: Role): boolean {
  if (role === 'proprietaire') return true;
  if (role === 'lecteur') return false;
  return f.partageeAvecAssistant || f.niveau === 'ouvert' || f.niveau === 'eteint';
}

const numerosVisibles = (toutes: Fiche[], role: Role) =>
  new Set(toutes.filter((x) => visiblePour(x, role)).map((x) => x.numero));

/** `f` est visible pour ce rôle : retire ce qu'il ne doit pas y lire. */
function masquer(f: Fiche, role: Role, visibles: ReadonlySet<string>): Fiche {
  if (role === 'proprietaire') return f;
  const partagee = f.partageeAvecAssistant;
  return {
    ...f,
    risque: partagee ? f.risque : null,
    reponsesRequises: partagee ? f.reponsesRequises.filter((n) => visibles.has(n)) : [],
    dependances: f.dependances.filter((n) => visibles.has(n)),
  };
}

/** La fiche telle que ce rôle peut la lire, ou `null` si elle n'existe pas pour lui. */
export function vuePour(f: Fiche, role: Role, toutes: Fiche[]): Fiche | null {
  if (!visiblePour(f, role)) return null;
  return masquer(f, role, role === 'proprietaire' ? new Set() : numerosVisibles(toutes, role));
}

/** `vuePour` sur toutes les fiches d'un coup : les cachées sont absentes du résultat. */
export function vuesPour(toutes: Fiche[], role: Role): Fiche[] {
  const visibles = numerosVisibles(toutes, role);
  return toutes.filter((f) => visiblePour(f, role)).map((f) => masquer(f, role, visibles));
}
