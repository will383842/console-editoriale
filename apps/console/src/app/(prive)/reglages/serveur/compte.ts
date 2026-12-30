/** Ce que chacun règle pour soi : mot de passe et double facteur. */
import { z } from 'zod';
import qrcode from 'qrcode-generator';
import type { Base, Sql } from '@/serveur/base';
import { activerTotp, changerMotDePasse, desactiverTotp, preparerTotp, verifierMonMotDePasse } from '@/serveur/comptes';
import { SaisieInvalide } from '@/serveur/erreurs';
import { oublierEssais, reserverEssai } from '@/serveur/essais';
import { executer, type Demande } from '@/serveur/executer';
import { hacher, motDePasse } from '@/serveur/mots-de-passe';
import { TOUS } from '@/serveur/roles';
import { valider } from '@/serveur/validation';
import { exiger } from '../../donnees/serveur/acces';

const action = (nom: string) => ({ nom, roles: TOUS });

export const nouveauMotDePasse = z
  .strictObject({ nouveau: motDePasse, confirmation: z.string().max(200) })
  .refine((s) => s.nouveau === s.confirmation, {
    path: ['confirmation'],
    message: 'Les deux mots de passe ne sont pas les mêmes.',
  });

/** Vérifie le mot de passe actuel, avec la même limite d'essais qu'à la connexion. */
async function exigerMotDePasse(base: Base, compteId: string, clair: string, champ: string): Promise<void> {
  const cle = `motdepasse:${compteId}`;
  if (!reserverEssai(base.db, cle, new Date())) throw new SaisieInvalide('Trop d’essais. Attendez 15 minutes.');
  if (!(await verifierMonMotDePasse(base.db, compteId, clair))) {
    const message = 'Ce mot de passe n’est pas le bon.';
    throw new SaisieInvalide(message, { [champ]: message });
  }
  oublierEssais(base.db, cle);
}

export async function changerMonMotDePasse(
  base: Base,
  demande: Demande,
  saisie: { ancien: string; nouveau: string; confirmation: string },
): Promise<void> {
  const session = exiger(base, demande, TOUS);
  const { nouveau } = valider(nouveauMotDePasse, { nouveau: saisie.nouveau, confirmation: saisie.confirmation });
  await exigerMotDePasse(base, session.compte.id, saisie.ancien, 'ancien');
  const empreinte = await hacher(nouveau);
  executer(base, demande, action('compte.mot_de_passe'), (e) => changerMotDePasse(e, empreinte));
}

export interface CodeQr {
  secret: string;
  /** Côté du dessin, marge comprise. */
  cote: number;
  /** Tracé SVG des cases noires. */
  trace: string;
}

/** Dessiné ici : le secret ne part chez personne. */
export function dessinerQr(texte: string): { cote: number; trace: string } {
  const qr = qrcode(0, 'M');
  qr.addData(texte);
  qr.make();
  const n = qr.getModuleCount();
  const marge = 4;
  let trace = '';
  for (let ligne = 0; ligne < n; ligne++) {
    for (let colonne = 0; colonne < n; colonne++) {
      if (qr.isDark(ligne, colonne)) trace += `M${colonne + marge} ${ligne + marge}h1v1h-1z`;
    }
  }
  return { cote: n + 2 * marge, trace };
}

export function commencerDoubleFacteur(base: Base, demande: Demande): CodeQr {
  const { secret, adresse } = executer(base, demande, action('compte.double_facteur_prepare'), preparerTotp);
  return { secret, ...dessinerQr(adresse) };
}

export function activerDoubleFacteur(base: Base, demande: Demande, code: string): string[] {
  const voulu = valider(z.string().max(20), code);
  return executer(base, demande, action('compte.double_facteur_active'), (e) => activerTotp(e, voulu));
}

export async function retirerDoubleFacteur(base: Base, demande: Demande, clair: string): Promise<void> {
  const session = exiger(base, demande, TOUS);
  await exigerMotDePasse(base, session.compte.id, clair, 'motDePasse');
  executer(base, demande, action('compte.double_facteur_retire'), desactiverTotp);
}

export function monDoubleFacteur(db: Sql, compteId: string): { actif: boolean; codesRestants: number } {
  const { actif } = db.prepare('SELECT totp_secret IS NOT NULL AS actif FROM comptes WHERE id = ?').get(compteId) as {
    actif: number;
  };
  const { n } = db
    .prepare('SELECT count(*) AS n FROM codes_secours WHERE compte_id = ? AND utilise_le IS NULL')
    .get(compteId) as { n: number };
  return { actif: actif === 1, codesRestants: n };
}
