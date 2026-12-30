import type { Role } from '@console/noyau';
import type { Base } from './base';
import type { Ecriture } from './contexte';
import { Interdit, NonConnecte, OrigineRefusee, RestaurationEnCours } from './erreurs';
import { ecrireJournal } from './journal';
import { origineAutorisee, type Provenance } from './origine';
import { lireSession } from './sessions';

export interface Demande extends Provenance {
  jeton: string | null;
}
export interface Action {
  /** Nom écrit dans l'historique, ex. `fiche.creer`. */
  nom: string;
  roles: readonly Role[];
}

/**
 * La seule porte d'écriture : origine, session, rôle, transaction, historique,
 * puis sauvegarde. `fn` doit être synchrone ; si elle lève, rien n'est écrit.
 */
export function executer<T>(base: Base, demande: Demande, action: Action, fn: (e: Ecriture) => T): T {
  if (!origineAutorisee(demande)) throw new OrigineRefusee();
  if (base.enRestauration) throw new RestaurationEnCours();
  const resultat = base.db
    .transaction(() => {
      const maintenant = new Date();
      const session = lireSession(base.db, demande.jeton, maintenant);
      if (!session) throw new NonConnecte();
      if (!action.roles.includes(session.compte.role)) throw new Interdit();
      const notes: { cible: string | null; details: Record<string, unknown> | null }[] = [];
      const valeur = fn({
        base,
        db: base.db,
        session,
        maintenant: maintenant.toISOString(),
        noter: (cible, details) => notes.push({ cible, details: details ?? null }),
      });
      if (valeur instanceof Promise) throw new Error('`executer` attend une fonction synchrone.');
      for (const note of notes.length ? notes : [{ cible: null, details: null }]) {
        ecrireJournal(base.db, {
          le: maintenant.toISOString(),
          compteId: session.compte.id,
          auteur: session.compte.identifiant,
          action: action.nom,
          ...note,
        });
      }
      return valeur;
    })
    .immediate();
  base.sauvegardeur.declencher();
  return resultat;
}
