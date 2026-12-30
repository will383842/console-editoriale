import { randomUUID } from 'node:crypto';
import { ROLES, type Role } from '@console/noyau';
import { z } from 'zod';
import type { Base, Sql } from './base';
import type { Ecriture } from './contexte';
import { EN_RESTAURATION, Interdit, Introuvable, OrigineRefusee, RestaurationEnCours, SaisieInvalide } from './erreurs';
import { oublierEssais, reserverEssai } from './essais';
import { codeLisible, empreinte, normaliserCode } from './jetons';
import { ecrireJournal } from './journal';
import { hacher, motDePasse, verifierMotDePasse } from './mots-de-passe';
import { origineAutorisee, type Provenance } from './origine';
import { creerSession, fermerSession, fermerSessionsDuCompte, lireSession } from './sessions';
import { adresseOtpauth, nouveauSecret, verifierTotp } from './totp';
import { valider } from './validation';

export const identite = z.object({
  identifiant: z
    .string()
    .trim()
    .regex(/^[\p{L}\p{N}._@-]{3,60}$/u, 'De 3 à 60 lettres, chiffres, points ou tirets, sans espace.'),
  nom: z.string().trim().min(1, 'Indiquez un nom.').max(100),
});

export const nombreDeComptes = (db: Sql) =>
  (db.prepare('SELECT count(*) AS n FROM comptes').get() as { n: number }).n;

/** Tant qu'il n'y a aucun compte : un nouveau code, à afficher dans le terminal. */
export function preparerPremierDemarrage(db: Sql): string | null {
  return db
    .transaction(() => {
      if (nombreDeComptes(db) > 0) return null;
      const code = codeLisible();
      db.prepare(
        'INSERT INTO premier_demarrage (id, empreinte) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET empreinte = excluded.empreinte',
      ).run(empreinte(normaliserCode(code)));
      return code;
    })
    .immediate();
}

function inserer(db: Sql, saisie: { identifiant: string; nom: string; role: Role; empreinte: string }): string {
  if (db.prepare('SELECT 1 FROM comptes WHERE identifiant = ?').get(saisie.identifiant)) {
    throw new SaisieInvalide('Cet identifiant est déjà pris.', { identifiant: 'Cet identifiant est déjà pris.' });
  }
  const id = randomUUID();
  db.prepare(
    'INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, saisie.identifiant, saisie.nom, saisie.role, saisie.empreinte, new Date().toISOString());
  return id;
}

export type Entree = { ok: true; jeton: string } | { ok: false; message: string };

const TROP = 'Trop d’essais. Attendez 15 minutes.';
const REFUS = 'Identifiant, mot de passe ou code incorrect.';

/** Crée le compte du propriétaire avec le code du terminal, puis le connecte. */
export async function creerProprietaire(
  base: Base,
  provenance: Provenance,
  saisie: { code: string; identifiant: string; nom: string; motDePasse: string },
): Promise<Entree> {
  if (!origineAutorisee(provenance)) throw new OrigineRefusee();
  const { db } = base;
  const qui = valider(identite.extend({ motDePasse }), saisie);
  if (!reserverEssai(db, 'demarrage', new Date())) return { ok: false, message: TROP };
  const attendu = db.prepare('SELECT empreinte FROM premier_demarrage').get() as { empreinte: string } | undefined;
  if (nombreDeComptes(db) > 0 || attendu?.empreinte !== empreinte(normaliserCode(saisie.code))) {
    return { ok: false, message: 'Ce code n’est pas le bon. Regardez le terminal du serveur.' };
  }
  const secret = await hacher(qui.motDePasse);
  if (base.enRestauration) throw new RestaurationEnCours();
  const jeton = db
    .transaction(() => {
      if (nombreDeComptes(db) > 0) throw new Interdit('Le compte propriétaire existe déjà.');
      const id = inserer(db, { ...qui, role: 'proprietaire', empreinte: secret });
      db.prepare('DELETE FROM premier_demarrage').run();
      oublierEssais(db, 'demarrage');
      ecrireJournal(db, {
        le: new Date().toISOString(),
        compteId: id,
        auteur: qui.identifiant,
        action: 'compte.premier',
      });
      return creerSession(db, id);
    })
    .immediate();
  base.sauvegardeur.declencher();
  return { ok: true, jeton };
}

interface LigneCompte {
  id: string;
  identifiant: string;
  mot_de_passe: string;
  totp_secret: string | null;
  totp_dernier: number;
  actif: number;
}

let empreinteFactice: Promise<string> | null = null;

export async function seConnecter(
  base: Base,
  provenance: Provenance,
  saisie: { identifiant: string; motDePasse: string; code?: string },
  maintenant = new Date(),
): Promise<Entree> {
  if (!origineAutorisee(provenance)) throw new OrigineRefusee();
  const { db } = base;
  const identifiant = saisie.identifiant.trim().slice(0, 60);
  const cle = `compte:${identifiant.toLowerCase()}`;
  if (saisie.motDePasse.length > 200) return { ok: false, message: REFUS };
  if (!reserverEssai(db, cle, maintenant)) return { ok: false, message: TROP };

  const chercher = () =>
    db.prepare('SELECT * FROM comptes WHERE identifiant = ?').get(identifiant) as LigneCompte | undefined;
  const avant = chercher();
  // Même temps de réponse que le compte existe ou non.
  empreinteFactice ??= hacher('un mot de passe qui ne sert jamais');
  const motBon = await verifierMotDePasse(saisie.motDePasse, avant?.mot_de_passe ?? (await empreinteFactice));
  // Après le calcul lent : la restauration a pu commencer pendant ce temps.
  if (base.enRestauration) return { ok: false, message: EN_RESTAURATION };

  const jeton = db
    .transaction(() => {
      const compte = chercher();
      const noter = (action: string, details?: Record<string, unknown>) =>
        ecrireJournal(db, {
          le: maintenant.toISOString(),
          compteId: compte?.id ?? null,
          auteur: compte?.identifiant ?? 'inconnu',
          action,
          details,
        });
      if (!compte || !motBon || !compte.actif || compte.mot_de_passe !== avant?.mot_de_passe) {
        noter('connexion.refusee');
        return null;
      }
      if (compte.totp_secret && !accepterSecondFacteur(db, compte, saisie.code ?? '', maintenant)) {
        noter('connexion.refusee', { etape: 'code' });
        return null;
      }
      oublierEssais(db, cle);
      noter('connexion');
      return creerSession(db, compte.id, maintenant);
    })
    .immediate();
  base.sauvegardeur.declencher();
  return jeton ? { ok: true, jeton } : { ok: false, message: REFUS };
}

/** Code à 6 chiffres, ou code de secours à usage unique. */
function accepterSecondFacteur(db: Sql, compte: LigneCompte, saisie: string, maintenant: Date): boolean {
  const code = saisie.replace(/\s/g, '');
  const pas = verifierTotp(compte.totp_secret!, code, maintenant.getTime() / 1000, compte.totp_dernier);
  if (pas !== null) {
    db.prepare('UPDATE comptes SET totp_dernier = ? WHERE id = ?').run(pas, compte.id);
    return true;
  }
  return (
    db
      .prepare(
        'UPDATE codes_secours SET utilise_le = ? WHERE compte_id = ? AND empreinte = ? AND utilise_le IS NULL',
      )
      .run(maintenant.toISOString(), compte.id, empreinte(normaliserCode(code))).changes === 1
  );
}

/** Passe aussi pendant une restauration : elle ferme toutes les sessions, celle-ci comprise. */
export function seDeconnecter(base: Base, provenance: Provenance, jeton: string): void {
  if (!origineAutorisee(provenance)) throw new OrigineRefusee();
  const { db } = base;
  db.transaction(() => {
    const session = lireSession(db, jeton);
    if (!session) return;
    fermerSession(db, jeton);
    ecrireJournal(db, {
      le: new Date().toISOString(),
      compteId: session.compte.id,
      auteur: session.compte.identifiant,
      action: 'deconnexion',
    });
  }).immediate();
}

// ——— Gestion des comptes, à appeler dans `executer`.

function exigerProprietaire({ session }: Ecriture): void {
  if (session.compte.role !== 'proprietaire') throw new Interdit();
}

export interface CompteListe {
  id: string;
  identifiant: string;
  nom: string;
  role: Role;
  actif: boolean;
  doubleFacteur: boolean;
}

export function listerComptes(ecriture: Pick<Ecriture, 'db' | 'session'>): CompteListe[] {
  if (ecriture.session.compte.role !== 'proprietaire') throw new Interdit();
  const lignes = ecriture.db
    .prepare('SELECT id, identifiant, nom, role, actif, totp_secret IS NOT NULL AS totp FROM comptes ORDER BY identifiant')
    .all() as { id: string; identifiant: string; nom: string; role: Role; actif: number; totp: number }[];
  return lignes.map(({ totp, actif, ...c }) => ({ ...c, actif: actif === 1, doubleFacteur: totp === 1 }));
}

/** `empreinteMotDePasse` vient de `hacher`, appelé avant `executer`. */
export function creerCompte(
  ecriture: Ecriture,
  saisie: { identifiant: string; nom: string; role: Role; empreinteMotDePasse: string },
): string {
  exigerProprietaire(ecriture);
  const qui = valider(identite.extend({ role: z.enum(ROLES) }), saisie);
  const id = inserer(ecriture.db, { ...qui, empreinte: saisie.empreinteMotDePasse });
  ecriture.noter(qui.identifiant, { geste: 'compte_cree', role: qui.role });
  return id;
}

/** Change le rôle ou coupe un compte. Il reste toujours un propriétaire actif. */
export function modifierCompte(ecriture: Ecriture, id: string, changement: { role?: Role; actif?: boolean }): void {
  exigerProprietaire(ecriture);
  const { db } = ecriture;
  const voulu = valider(z.strictObject({ role: z.enum(ROLES).optional(), actif: z.boolean().optional() }), changement);
  const compte = db.prepare('SELECT identifiant, role, actif FROM comptes WHERE id = ?').get(id) as
    | { identifiant: string; role: Role; actif: number }
    | undefined;
  if (!compte) throw new Introuvable();
  db.prepare('UPDATE comptes SET role = ?, actif = ? WHERE id = ?').run(
    voulu.role ?? compte.role,
    Number(voulu.actif ?? compte.actif === 1),
    id,
  );
  const { n } = db.prepare("SELECT count(*) AS n FROM comptes WHERE role = 'proprietaire' AND actif = 1").get() as {
    n: number;
  };
  if (n === 0) throw new Interdit('Il doit rester au moins un propriétaire actif.');
  fermerSessionsDuCompte(db, id);
  ecriture.noter(compte.identifiant, { geste: 'compte_modifie', ...voulu });
}

/** Change son propre mot de passe et ferme ses autres sessions. */
export function changerMotDePasse(ecriture: Ecriture, empreinteMotDePasse: string): void {
  const { db, session } = ecriture;
  db.prepare('UPDATE comptes SET mot_de_passe = ? WHERE id = ?').run(empreinteMotDePasse, session.compte.id);
  fermerSessionsDuCompte(db, session.compte.id, session.empreinte);
  ecriture.noter(session.compte.identifiant, { geste: 'mot_de_passe' });
}

export async function verifierMonMotDePasse(db: Sql, compteId: string, clair: string): Promise<boolean> {
  const ligne = db.prepare('SELECT mot_de_passe FROM comptes WHERE id = ?').get(compteId) as
    | { mot_de_passe: string }
    | undefined;
  return !!ligne && clair.length <= 200 && verifierMotDePasse(clair, ligne.mot_de_passe);
}

/** Première étape du double facteur : un secret en attente, à saisir dans l'application. */
export function preparerTotp(ecriture: Ecriture): { secret: string; adresse: string } {
  const { db, session } = ecriture;
  const secret = nouveauSecret();
  const { changes } = db
    .prepare('UPDATE comptes SET totp_secret_attente = ? WHERE id = ? AND totp_secret IS NULL')
    .run(secret, session.compte.id);
  if (changes !== 1) throw new SaisieInvalide('Le double facteur est déjà activé.');
  return { secret, adresse: adresseOtpauth(session.compte.identifiant, secret) };
}

/** Confirme avec un premier code. Rend les codes de secours, montrés une seule fois. */
export function activerTotp(ecriture: Ecriture, code: string): string[] {
  const { db, session, maintenant } = ecriture;
  const id = session.compte.id;
  const { attente } = db.prepare('SELECT totp_secret_attente AS attente FROM comptes WHERE id = ?').get(id) as {
    attente: string | null;
  };
  const pas = attente ? verifierTotp(attente, code.replace(/\s/g, ''), Date.parse(maintenant) / 1000, 0) : null;
  if (pas === null) throw new SaisieInvalide('Ce code n’est pas le bon.', { code: 'Ce code n’est pas le bon.' });
  db.prepare(
    'UPDATE comptes SET totp_secret = totp_secret_attente, totp_secret_attente = NULL, totp_dernier = ? WHERE id = ?',
  ).run(pas, id);
  db.prepare('DELETE FROM codes_secours WHERE compte_id = ?').run(id);
  const codes = Array.from({ length: 10 }, codeLisible);
  for (const c of codes) {
    db.prepare('INSERT INTO codes_secours (compte_id, empreinte) VALUES (?, ?)').run(id, empreinte(normaliserCode(c)));
  }
  fermerSessionsDuCompte(db, id, session.empreinte);
  ecriture.noter(session.compte.identifiant, { geste: 'double_facteur_active' });
  return codes;
}

/** À n'appeler qu'après `verifierMonMotDePasse`. */
export function desactiverTotp(ecriture: Ecriture): void {
  const { db, session } = ecriture;
  db.prepare(
    'UPDATE comptes SET totp_secret = NULL, totp_secret_attente = NULL, totp_dernier = 0 WHERE id = ?',
  ).run(session.compte.id);
  db.prepare('DELETE FROM codes_secours WHERE compte_id = ?').run(session.compte.id);
  ecriture.noter(session.compte.identifiant, { geste: 'double_facteur_retire' });
}
