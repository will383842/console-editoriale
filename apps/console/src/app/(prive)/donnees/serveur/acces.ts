import type { Role } from '@console/noyau';
import type { Base } from '@/serveur/base';
import type { Session } from '@/serveur/contexte';
import { Interdit, NonConnecte, OrigineRefusee } from '@/serveur/erreurs';
import type { Demande } from '@/serveur/executer';
import { origineAutorisee } from '@/serveur/origine';
import { PROPRIETAIRE } from '@/serveur/roles';
import { lireSession } from '@/serveur/sessions';

/**
 * Même contrôle que `executer` (origine, session, rôle), sans rien écrire.
 * Sert avant un aperçu ou avant un travail lent qui précède l'écriture.
 */
export function exiger(base: Base, demande: Demande, roles: readonly Role[] = PROPRIETAIRE): Session {
  if (!origineAutorisee(demande)) throw new OrigineRefusee();
  const session = lireSession(base.db, demande.jeton);
  if (!session) throw new NonConnecte();
  if (!roles.includes(session.compte.role)) throw new Interdit();
  return session;
}
