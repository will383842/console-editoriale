/**
 * Restaurer : on prépare la copie à part, on la contrôle, on montre ce qu'elle contient.
 * La confirmation sauvegarde l'état actuel, puis remplace tout d'un seul geste.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dechiffrer } from '@console/donnees';
import { construireExport, eteindre, type Fiche, type Role } from '@console/noyau';
import Database from 'better-sqlite3';
import { lireMigrations, migrer, ouvrirBase, type Base, type Sql } from '@/serveur/base';
import type { Ecriture } from '@/serveur/contexte';
import { ErreurConsole, SaisieInvalide } from '@/serveur/erreurs';
import { executer, type Demande } from '@/serveur/executer';
import { chargerToutesLesFiches, enregistrerFiche, lireFiche } from '@/serveur/fiches';
import { ecrireJournal } from '@/serveur/journal';
import { PROPRIETAIRE } from '@/serveur/roles';
import { listerSauvegardes, sauvegarderMaintenant } from '@/serveur/sauvegarde';
import { exiger } from './acces';
import { dossierTravail } from './export';

export const COPIE_MAX = 60 * 1024 * 1024;
export const MOT_A_TAPER = 'RESTAURER';
const DUREE_PREPARATION_MS = 3_600_000;
const JETON = /^[a-f0-9]{32}$/;

export type Source = { copie: Uint8Array; phrase: string } | { sauvegarde: string };

export interface ApercuRestauration {
  jeton: string;
  dernierChangement: string | null;
  fiches: number;
  /** Fiches allumées dans la copie qui arriveront éteintes. */
  aEteindre: { numero: string; titre: string }[];
  resteAllumees: number;
  comptes: { identifiant: string; nom: string; role: Role; actif: boolean }[];
}

const REFUS = 'Ce fichier n’est pas une copie de la console, ou il est abîmé.';

/** Intégrité, version et forme : la copie doit être exactement une base de la console. */
function controler(chemin: string): void {
  const migrations = lireMigrations();
  const forme = (db: Sql) =>
    JSON.stringify(db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name').all());
  let db: Sql | null = null;
  const modele = new Database(':memory:');
  try {
    db = new Database(chemin);
    db.pragma('trusted_schema = OFF');
    const { version } = db.prepare('SELECT coalesce(max(numero), 0) AS version FROM schema_migrations').get() as {
      version: number;
    };
    if (version > migrations.length) {
      throw new ErreurConsole('Cette copie vient d’une version plus récente de la console.');
    }
    if (version < 1) throw new ErreurConsole(REFUS);
    migrer(modele, migrations.slice(0, version));
    if (forme(db) !== forme(modele)) throw new ErreurConsole(REFUS);
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') throw new ErreurConsole(REFUS);
    if ((db.pragma('foreign_key_check') as unknown[]).length > 0) throw new ErreurConsole(REFUS);
    if (!db.prepare("SELECT 1 FROM comptes WHERE role = 'proprietaire' AND actif = 1").get()) {
      throw new ErreurConsole('Cette copie n’a aucun compte propriétaire actif.');
    }
  } catch (erreur) {
    if (erreur instanceof ErreurConsole) throw erreur;
    throw new ErreurConsole(REFUS);
  } finally {
    db?.close();
    modele.close();
  }
}

/** Efface les préparations abandonnées : elles contiennent des données en clair. */
function nettoyer(base: Base): void {
  let noms: string[] = [];
  try {
    noms = readdirSync(dossierTravail(base));
  } catch {
    return;
  }
  for (const nom of noms) {
    const chemin = path.join(dossierTravail(base), nom);
    if (Date.now() - statSync(chemin).mtimeMs > DUREE_PREPARATION_MS) rmSync(chemin, { recursive: true, force: true });
  }
}

/** La fiche telle qu'elle sortirait si rien d'autre ne la retenait, selon le noyau. */
function enPublic(f: Fiche, maintenant: string): string {
  const seule: Fiche = {
    ...f,
    allumee: true,
    archiveeLe: null,
    dependances: [],
    reponsesRequises: [],
    personnes: [],
    droits: { contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe: null },
  };
  return JSON.stringify(construireExport([seule], maintenant).elements);
}

/** Restaurer n'allume rien : ne reste allumé que ce qui sort déjà aujourd'hui, à l'identique. */
function aEteindre(actuelles: Fiche[], copiees: Fiche[], maintenant: string): Fiche[] {
  const parNumero = new Map(actuelles.map((f) => [f.numero, f]));
  const dehors = (fiches: Fiche[]) => new Set(construireExport(fiches, maintenant).elements.map((e) => e.numero));
  const sortAujourdhui = dehors(actuelles);
  const sortiraient = dehors(copiees);
  return copiees.filter((f) => {
    if (!f.allumee) return false;
    const actuelle = parNumero.get(f.numero);
    if (!actuelle?.allumee) return true;
    if (sortiraient.has(f.numero) && !sortAujourdhui.has(f.numero)) return true;
    return enPublic(actuelle, maintenant) !== enPublic(f, maintenant);
  });
}

function apercevoir(base: Base, preparee: Base, jeton: string): ApercuRestauration {
  const copiees = chargerToutesLesFiches(preparee.db);
  const eteintes = aEteindre(chargerToutesLesFiches(base.db), copiees, new Date().toISOString());
  const comptes = preparee.db.prepare('SELECT identifiant, nom, role, actif FROM comptes ORDER BY nom').all() as {
    identifiant: string;
    nom: string;
    role: Role;
    actif: number;
  }[];
  return {
    jeton,
    dernierChangement: (preparee.db.prepare('SELECT max(le) AS le FROM journal').get() as { le: string | null }).le,
    fiches: copiees.length,
    aEteindre: eteintes.map((f) => ({ numero: f.numero, titre: f.titre })),
    resteAllumees: copiees.filter((f) => f.allumee).length - eteintes.length,
    comptes: comptes.map((c) => ({ ...c, actif: c.actif === 1 })),
  };
}

export async function preparerRestauration(base: Base, demande: Demande, source: Source): Promise<ApercuRestauration> {
  const session = exiger(base, demande);
  let octets: Uint8Array;
  if ('sauvegarde' in source) {
    // Le nom reçu n'est jamais un chemin : il doit être dans la liste.
    const trouvee = listerSauvegardes(base.dossier).find((s) => s.nom === source.sauvegarde);
    if (!trouvee) throw new SaisieInvalide('Cette sauvegarde n’existe plus.');
    octets = readFileSync(trouvee.chemin);
  } else {
    if (source.copie.byteLength === 0) throw new SaisieInvalide('Choisissez un fichier.');
    if (source.copie.byteLength > COPIE_MAX) throw new SaisieInvalide('Ce fichier est trop gros : 60 Mo au plus.');
    const clair = await dechiffrer(source.copie, source.phrase.slice(0, 500));
    if (!clair.ok) throw new SaisieInvalide(clair.erreurs[0]!.message);
    octets = clair.valeur;
  }
  nettoyer(base);
  const jeton = randomBytes(16).toString('hex');
  const dossier = path.join(dossierTravail(base), jeton);
  mkdirSync(dossier, { recursive: true, mode: 0o700 });
  try {
    const chemin = path.join(dossier, 'console.sqlite');
    writeFileSync(chemin, octets, { mode: 0o600 });
    controler(chemin);
    writeFileSync(path.join(dossier, 'compte'), session.compte.id);
    const preparee = await ouvrirBase({ dossier });
    try {
      return apercevoir(base, preparee, jeton);
    } finally {
      preparee.fermer();
    }
  } catch (erreur) {
    rmSync(dossier, { recursive: true, force: true });
    throw erreur;
  }
}

function dossierPrepare(base: Base, jeton: string, compteId: string): string {
  const absente = new ErreurConsole('Cette préparation n’est plus là. Recommencez.');
  if (!JETON.test(jeton)) throw absente;
  const dossier = path.join(dossierTravail(base), jeton);
  try {
    if (readFileSync(path.join(dossier, 'compte'), 'utf8') !== compteId) throw absente;
  } catch {
    throw absente;
  }
  return dossier;
}

export function annulerRestauration(base: Base, demande: Demande, jeton: string): void {
  const session = exiger(base, demande);
  rmSync(dossierPrepare(base, jeton, session.compte.id), { recursive: true, force: true });
}

/** Adapte la copie avant qu'elle ne remplace la base : rien ne se rallume, rien ne se perd des garde-fous. */
function adapter(base: Base, preparee: Base, auteur: { id: string; identifiant: string }): void {
  const maintenant = new Date().toISOString();
  const { db } = preparee;
  const compteurs = base.db.prepare('SELECT prefixe, dernier FROM compteurs').all() as {
    prefixe: string;
    dernier: number;
  }[];
  const allumage = base.db
    .prepare('SELECT a.le, a.par, f.numero FROM allumages a JOIN fiches f ON f.id = a.fiche_id ORDER BY a.le DESC LIMIT 1')
    .get() as { le: string; par: string; numero: string } | undefined;
  const coupes = base.db.prepare('SELECT id FROM comptes WHERE actif = 0').all() as { id: string }[];
  const eteintes = aEteindre(chargerToutesLesFiches(base.db), chargerToutesLesFiches(db), maintenant);
  db.transaction(() => {
    const e: Ecriture = {
      base: preparee,
      db,
      maintenant,
      session: { empreinte: '', compte: { ...auteur, nom: auteur.identifiant, role: 'proprietaire' } },
      noter: () => {},
    };
    for (const f of eteintes) {
      const lue = lireFiche(e, f.numero)!;
      const eteinte = eteindre(lue.fiche, { role: 'proprietaire', maintenant });
      if (eteinte.ok) enregistrerFiche(e, eteinte.valeur, lue.revision);
    }
    // Un numéro déjà donné n'est jamais redonné.
    for (const c of compteurs) {
      db.prepare(
        `INSERT INTO compteurs (prefixe, dernier) VALUES (?, ?)
         ON CONFLICT (prefixe) DO UPDATE SET dernier = max(dernier, excluded.dernier)`,
      ).run(c.prefixe, c.dernier);
    }
    // La cadence entre deux allumages tient compte du dernier, même absent de la copie.
    const connu = (db.prepare('SELECT max(le) AS le FROM allumages').get() as { le: string | null }).le;
    if (allumage && (connu === null || connu < allumage.le)) {
      db.prepare(
        `INSERT INTO allumages (fiche_id, le, par)
         SELECT id, ?, ? FROM fiches ORDER BY numero <> ?, id LIMIT 1`,
      ).run(allumage.le, allumage.par, allumage.numero);
    }
    // Un compte coupé aujourd'hui le reste, tant qu'il reste un propriétaire.
    for (const { id } of coupes) {
      db.prepare(
        `UPDATE comptes SET actif = 0 WHERE id = ? AND EXISTS
         (SELECT 1 FROM comptes WHERE role = 'proprietaire' AND actif = 1 AND id <> ?)`,
      ).run(id, id);
    }
    db.prepare('UPDATE invitations SET close_le = ? WHERE close_le IS NULL').run(maintenant);
    for (const table of ['sessions', 'essais_connexion', 'premier_demarrage']) db.prepare(`DELETE FROM ${table}`).run();
    ecrireJournal(db, {
      le: maintenant,
      compteId: auteur.id,
      auteur: auteur.identifiant,
      action: 'donnees.restauration',
      details: { geste: 'restauration', eteintes: eteintes.map((f) => f.numero) },
    });
  }).immediate();
}

const enCours = new WeakSet<Base>();

/** Après cela, toutes les sessions sont fermées, la vôtre comprise. */
export async function restaurer(
  base: Base,
  demande: Demande,
  saisie: { jeton: string; mot: string },
): Promise<void> {
  const session = exiger(base, demande);
  if (saisie.mot.trim() !== MOT_A_TAPER) {
    throw new SaisieInvalide(`Tapez le mot ${MOT_A_TAPER} pour confirmer.`, { mot: `Tapez ${MOT_A_TAPER}.` });
  }
  const dossier = dossierPrepare(base, saisie.jeton, session.compte.id);
  if (enCours.has(base)) throw new ErreurConsole('Une restauration est déjà en cours.');
  enCours.add(base);
  try {
    executer(base, demande, { nom: 'donnees.restauration_demandee', roles: PROPRIETAIRE }, () => {});
    await base.sauvegardeur.attendre();
    base.sauvegardeur.arreter();
    const preparee = await ouvrirBase({ dossier });
    try {
      await sauvegarderMaintenant(base.db, base.dossier);
      adapter(base, preparee, session.compte);
      // Toutes les pages en un seul pas : personne n'écrit au milieu.
      await preparee.db.backup(base.db.name, { progress: () => 0x7fffffff });
    } finally {
      preparee.fermer();
    }
    rmSync(dossier, { recursive: true, force: true });
  } finally {
    // Aussi après un échec : la sauvegarde en attente a été arrêtée plus haut.
    base.sauvegardeur.declencher();
    enCours.delete(base);
  }
}
