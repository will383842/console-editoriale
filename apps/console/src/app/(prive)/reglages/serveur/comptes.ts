/** Les comptes des autres : réservé au propriétaire. */
import { randomUUID } from 'node:crypto';
import { ROLES, type Role } from '@console/noyau';
import { z } from 'zod';
import type { Base, Sql } from '@/serveur/base';
import { identite, modifierCompte } from '@/serveur/comptes';
import { Introuvable, SaisieInvalide } from '@/serveur/erreurs';
import { executer, type Demande } from '@/serveur/executer';
import { empreinte, nouveauJeton } from '@/serveur/jetons';
import { PROPRIETAIRE } from '@/serveur/roles';
import { valider } from '@/serveur/validation';

export const VALIDITE_INVITATION_MS = 7 * 86_400_000;
const action = (nom: string) => ({ nom, roles: PROPRIETAIRE });

const invitation = identite.extend({ role: z.enum(['assistant', 'lecteur'], 'Choisissez un rôle.') });

/** Rend le jeton du lien. Seule son empreinte est gardée : il ne sera plus montré. */
export function inviter(
  base: Base,
  demande: Demande,
  saisie: { identifiant: string; nom: string; role: string },
): string {
  const qui = valider(invitation, saisie);
  return executer(base, demande, action('compte.invitation'), ({ db, maintenant, noter }) => {
    const pris =
      db.prepare('SELECT 1 FROM comptes WHERE identifiant = ?').get(qui.identifiant) ??
      db
        .prepare('SELECT 1 FROM invitations WHERE identifiant = ? AND close_le IS NULL AND expire_le > ?')
        .get(qui.identifiant, maintenant);
    if (pris) {
      const message = 'Cet identifiant est déjà pris.';
      throw new SaisieInvalide(message, { identifiant: message });
    }
    const jeton = nouveauJeton();
    db.prepare(
      `INSERT INTO invitations (id, empreinte, identifiant, nom, role, creee_le, expire_le)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      randomUUID(),
      empreinte(jeton),
      qui.identifiant,
      qui.nom,
      qui.role,
      maintenant,
      new Date(Date.parse(maintenant) + VALIDITE_INVITATION_MS).toISOString(),
    );
    noter(qui.identifiant, { geste: 'invitation', role: qui.role });
    return jeton;
  });
}

export interface InvitationEnAttente {
  id: string;
  identifiant: string;
  nom: string;
  role: Role;
  expireLe: string;
}

export function invitationsEnAttente(db: Sql): InvitationEnAttente[] {
  return db
    .prepare(
      `SELECT id, identifiant, nom, role, expire_le AS expireLe FROM invitations
       WHERE close_le IS NULL AND expire_le > ? ORDER BY creee_le`,
    )
    .all(new Date().toISOString()) as InvitationEnAttente[];
}

export function annulerInvitation(base: Base, demande: Demande, saisie: string): void {
  const id = valider(z.string().max(100), saisie);
  executer(base, demande, action('compte.invitation_annulee'), ({ db, maintenant, noter }) => {
    const ligne = db.prepare('SELECT identifiant FROM invitations WHERE id = ? AND close_le IS NULL').get(id) as
      | { identifiant: string }
      | undefined;
    if (!ligne) throw new Introuvable('Ce lien ne sert déjà plus.');
    db.prepare('UPDATE invitations SET close_le = ? WHERE id = ?').run(maintenant, id);
    noter(ligne.identifiant, { geste: 'invitation_annulee' });
  });
}

const changement = z.union([
  z.strictObject({ id: z.string().max(100), role: z.enum(ROLES) }),
  z.strictObject({ id: z.string().max(100), actif: z.boolean() }),
]);

/** Change un rôle, coupe ou rouvre un compte. Il reste toujours un propriétaire. */
export function changerCompte(base: Base, demande: Demande, saisie: z.input<typeof changement>): void {
  const { id, ...voulu } = valider(changement, saisie);
  executer(base, demande, action('compte.modifie'), (e) => modifierCompte(e, id, voulu));
}
