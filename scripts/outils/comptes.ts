/** Mot de passe perdu, et contrôle avant de mettre en ligne. */
import { z } from 'zod';
import type { Sql } from '../../apps/console/src/serveur/base';
import { oublierEssais } from '../../apps/console/src/serveur/essais';
import { ecrireJournal } from '../../apps/console/src/serveur/journal';
import { hacher, motDePasse } from '../../apps/console/src/serveur/mots-de-passe';
import { fermerSessionsDuCompte } from '../../apps/console/src/serveur/sessions';
import { Refus } from './commun';

export const listerIdentifiants = (db: Sql) =>
  (db.prepare('SELECT identifiant FROM comptes WHERE actif = 1 ORDER BY identifiant').all() as { identifiant: string }[])
    .map((c) => c.identifiant);

export async function changerMotDePasseSurLeServeur(
  db: Sql,
  saisie: { identifiant: string; motDePasse: string; retirerDoubleFacteur?: boolean },
): Promise<void> {
  const lu = z
    .strictObject({
      identifiant: z.string().trim().min(1, 'Indiquez l’identifiant.').max(60),
      motDePasse,
      retirerDoubleFacteur: z.boolean().default(false),
    })
    .safeParse(saisie);
  if (!lu.success) throw new Refus(lu.error.issues.map((i) => i.message).join(' '));
  const empreinte = await hacher(lu.data.motDePasse);
  db.transaction(() => {
    const compte = db.prepare('SELECT id, identifiant, actif FROM comptes WHERE identifiant = ?').get(lu.data.identifiant) as
      | { id: string; identifiant: string; actif: number }
      | undefined;
    if (!compte?.actif) {
      throw new Refus(`Aucun compte actif « ${lu.data.identifiant} ». Comptes : ${listerIdentifiants(db).join(', ')}`);
    }
    db.prepare('UPDATE comptes SET mot_de_passe = ?, totp_secret_attente = NULL WHERE id = ?').run(empreinte, compte.id);
    if (lu.data.retirerDoubleFacteur) {
      db.prepare('UPDATE comptes SET totp_secret = NULL, totp_dernier = 0 WHERE id = ?').run(compte.id);
      db.prepare('DELETE FROM codes_secours WHERE compte_id = ?').run(compte.id);
    }
    fermerSessionsDuCompte(db, compte.id);
    oublierEssais(db, `compte:${compte.identifiant.toLowerCase()}`);
    ecrireJournal(db, {
      le: new Date().toISOString(),
      compteId: compte.id,
      auteur: 'serveur',
      action: 'compte.mot_de_passe_local',
      cible: compte.identifiant,
      details: { doubleFacteurRetire: lu.data.retirerDoubleFacteur },
    });
  }).immediate();
}

/** Les raisons de ne pas mettre en ligne. Liste vide : on peut. */
export function obstaclesMiseEnLigne(db: Sql, origine: string | undefined): string[] {
  const obstacles: string[] = [];
  if (!origine?.startsWith('https://')) obstacles.push('ORIGINE_CONSOLE doit commencer par https://');
  const comptes = db.prepare('SELECT identifiant, totp_secret IS NOT NULL AS totp FROM comptes WHERE actif = 1').all() as {
    identifiant: string;
    totp: number;
  }[];
  if (comptes.length === 0) obstacles.push('Créez d’abord le compte du propriétaire, avant de mettre en ligne.');
  for (const c of comptes) {
    if (!c.totp) obstacles.push(`Le compte « ${c.identifiant} » n’a pas le double facteur.`);
  }
  return obstacles;
}
