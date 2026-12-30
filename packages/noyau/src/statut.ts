/** Statut d'une fiche, extinction, archivage et dépendances. */
import { ROLE_INSUFFISANT, blocage, refus, succes } from './resultat';
import type { Fiche, Instant, Resultat, Role } from './types';
import { versionEnAttente, versionValidee } from './versions';

export function statut(f: Fiche): 'reserve' | 'a_valider' | 'pret' | 'allume' | 'archive' {
  if (f.archiveeLe !== null) return 'archive';
  if (f.allumee) return 'allume';
  if (f.niveau === 'jamais') return 'reserve';
  if (versionEnAttente(f)) return 'a_valider';
  return versionValidee(f) ? 'pret' : 'reserve';
}

/** Éteindre est immédiat et toujours possible au propriétaire. */
export function eteindre(f: Fiche, ctx: { role: Role; maintenant: Instant }): Resultat<Fiche> {
  if (ctx.role !== 'proprietaire') return refus(ROLE_INSUFFISANT);
  return succes({
    ...f,
    allumee: false,
    eteinteLe: f.allumee ? ctx.maintenant : f.eteinteLe,
    premiereConfirmationLe: null,
  });
}

/** Aucune suppression : la fiche est seulement retirée des listes. */
export function archiver(f: Fiche, ctx: { role: Role; maintenant: Instant }): Resultat<Fiche> {
  if (ctx.role !== 'proprietaire') return refus(ROLE_INSUFFISANT);
  if (f.allumee) return refus(blocage('deja_allumee', 'Éteignez la fiche avant de l’archiver.'));
  if (f.archiveeLe !== null) return succes(f);
  return succes({ ...f, archiveeLe: ctx.maintenant, premiereConfirmationLe: null });
}

/** Revient dans les listes, toujours éteinte et sans première confirmation. */
export function desarchiver(f: Fiche, ctx: { role: Role }): Resultat<Fiche> {
  if (ctx.role !== 'proprietaire') return refus(ROLE_INSUFFISANT);
  if (f.archiveeLe === null) return succes(f);
  return succes({ ...f, archiveeLe: null, allumee: false, premiereConfirmationLe: null });
}

/** Les fiches allumées qui dépendent de `numero`, directement ou en cascade. */
export function dependantsAllumes(numero: string, toutes: Fiche[]): string[] {
  const touchees = new Set([numero]);
  // Un Set parcouru pendant qu'il grandit : chaque numéro passe une seule fois, même en cycle.
  for (const courant of touchees) {
    for (const f of toutes) {
      if (f.allumee && f.dependances.includes(courant)) touchees.add(f.numero);
    }
  }
  touchees.delete(numero);
  return [...touchees].sort();
}
