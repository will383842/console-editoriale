/** Accepter une invitation : la seule écriture faite sans session, avec le jeton du lien. */
import { randomUUID } from 'node:crypto';
import type { Role } from '@console/noyau';
import type { Base, Sql } from '@/serveur/base';
import type { Entree } from '@/serveur/comptes';
import { EN_RESTAURATION, OrigineRefusee } from '@/serveur/erreurs';
import { empreinte } from '@/serveur/jetons';
import { ecrireJournal } from '@/serveur/journal';
import { hacher } from '@/serveur/mots-de-passe';
import { origineAutorisee, type Provenance } from '@/serveur/origine';
import { creerSession } from '@/serveur/sessions';
import { valider } from '@/serveur/validation';
import { nouveauMotDePasse } from './compte';

export interface Invitation {
  id: string;
  identifiant: string;
  nom: string;
  role: Role;
}

/** `null` si le lien est inconnu, utilisé, annulé ou trop vieux. */
export function lireInvitation(db: Sql, jeton: string, maintenant = new Date()): Invitation | null {
  const ligne = db
    .prepare(
      `SELECT id, identifiant, nom, role FROM invitations
       WHERE empreinte = ? AND close_le IS NULL AND expire_le > ?`,
    )
    .get(empreinte(jeton), maintenant.toISOString()) as Invitation | undefined;
  return ligne ?? null;
}

const FINIE = 'Ce lien ne sert plus. Demandez-en un nouveau.';

export async function accepterInvitation(
  base: Base,
  provenance: Provenance,
  saisie: { jeton: string; nouveau: string; confirmation: string },
): Promise<Entree> {
  if (!origineAutorisee(provenance)) throw new OrigineRefusee();
  const { db } = base;
  // Avant le calcul lent : un lien faux ne coûte rien.
  if (!lireInvitation(db, saisie.jeton)) return { ok: false, message: FINIE };
  const { nouveau } = valider(nouveauMotDePasse, { nouveau: saisie.nouveau, confirmation: saisie.confirmation });
  const secret = await hacher(nouveau);
  if (base.enRestauration) return { ok: false, message: EN_RESTAURATION };
  const jeton = db
    .transaction(() => {
      const invitation = lireInvitation(db, saisie.jeton);
      if (!invitation || db.prepare('SELECT 1 FROM comptes WHERE identifiant = ?').get(invitation.identifiant)) {
        return null;
      }
      const maintenant = new Date().toISOString();
      const id = randomUUID();
      db.prepare(
        'INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(id, invitation.identifiant, invitation.nom, invitation.role, secret, maintenant);
      db.prepare('UPDATE invitations SET close_le = ? WHERE id = ?').run(maintenant, invitation.id);
      ecrireJournal(db, {
        le: maintenant,
        compteId: id,
        auteur: invitation.identifiant,
        action: 'compte.cree',
        cible: invitation.identifiant,
        details: { geste: 'invitation_acceptee', role: invitation.role },
      });
      return creerSession(db, id);
    })
    .immediate();
  base.sauvegardeur.declencher();
  return jeton ? { ok: true, jeton } : { ok: false, message: FINIE };
}
