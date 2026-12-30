/** Les sessions ouvertes. Réservé au propriétaire. */
import { z } from 'zod';
import type { Base } from '@/serveur/base';
import type { Lecture } from '@/serveur/contexte';
import { Interdit, Introuvable } from '@/serveur/erreurs';
import { executer, type Demande } from '@/serveur/executer';
import { PROPRIETAIRE } from '@/serveur/roles';
import { INACTIVITE_MS, fermerSessionsDuCompte } from '@/serveur/sessions';
import { valider } from '@/serveur/validation';

export interface SessionOuverte {
  id: number;
  identifiant: string;
  nom: string;
  ouverteLe: string;
  vueLe: string;
  /** Celle qui affiche la page. */
  ici: boolean;
}

export function sessionsOuvertes({ db, session }: Lecture, maintenant = new Date()): SessionOuverte[] {
  if (session.compte.role !== 'proprietaire') throw new Interdit();
  const lignes = db
    .prepare(
      `SELECT s.rowid AS id, c.identifiant, c.nom, s.creee_le AS ouverteLe, s.vue_le AS vueLe, s.empreinte
       FROM sessions s JOIN comptes c ON c.id = s.compte_id
       WHERE c.actif = 1 AND s.expire_le > ? AND s.vue_le > ? ORDER BY s.vue_le DESC`,
    )
    .all(maintenant.toISOString(), new Date(maintenant.getTime() - INACTIVITE_MS).toISOString()) as (Omit<
    SessionOuverte,
    'ici'
  > & { empreinte: string })[];
  return lignes.map(({ empreinte, ...s }) => ({ ...s, ici: empreinte === session.empreinte }));
}

export function fermerAppareil(base: Base, demande: Demande, id: number): void {
  const voulu = valider(z.int().positive(), id);
  executer(base, demande, { nom: 'compte.session_fermee', roles: PROPRIETAIRE }, ({ db, noter }) => {
    const ligne = db
      .prepare('SELECT c.identifiant FROM sessions s JOIN comptes c ON c.id = s.compte_id WHERE s.rowid = ?')
      .get(voulu) as { identifiant: string } | undefined;
    if (!ligne) throw new Introuvable('Elle est déjà fermée.');
    db.prepare('DELETE FROM sessions WHERE rowid = ?').run(voulu);
    noter(ligne.identifiant);
  });
}

/** Ferme tout, sauf la session en cours. */
export function fermerLesAutres(base: Base, demande: Demande): void {
  executer(base, demande, { nom: 'compte.sessions_fermees', roles: PROPRIETAIRE }, ({ db, session }) => {
    for (const { id } of db.prepare('SELECT id FROM comptes WHERE id <> ?').all(session.compte.id) as { id: string }[]) {
      fermerSessionsDuCompte(db, id);
    }
    fermerSessionsDuCompte(db, session.compte.id, session.empreinte);
  });
}
