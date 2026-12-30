/**
 * Remet une sauvegarde à la place des données. Console arrêtée.
 * La sauvegarde est vérifiée, l'état actuel est gardé, la copie est adaptée
 * (la même règle que l'écran : rien ne se rallume), puis on remplace.
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { lireMigrations, ouvrirBase, type Migration } from '../../apps/console/src/serveur/base';
import { ErreurConsole } from '../../apps/console/src/serveur/erreurs';
import {
  adapter,
  controler,
  COPIE_REFUSEE,
  COPIE_TROP_RECENTE,
  lireEtat,
  type EtatActuel,
} from '../../apps/console/src/serveur/restauration';
import { sauvegarderMaintenant } from '../../apps/console/src/serveur/sauvegarde';
import { fichierBase, Refus } from './commun';

const ABIMEE = 'Cette sauvegarde est abîmée ou n’est pas une sauvegarde de la console.';

function verifier(chemin: string, migrations: Migration[]): void {
  try {
    controler(chemin, migrations);
  } catch (erreur) {
    if (!(erreur instanceof ErreurConsole)) throw erreur;
    if (erreur.message === COPIE_REFUSEE) throw new Refus(ABIMEE);
    if (erreur.message === COPIE_TROP_RECENTE) {
      throw new Refus('Cette sauvegarde vient d’une version plus récente de la console. Mettez la console à jour.');
    }
    throw new Refus(erreur.message);
  }
}

/** L'état d'avant, lu sur une copie mise à jour. Illisible : `null`, et tout arrivera éteint. */
async function lireAvant(avant: string | null, travail: string, migrations: Migration[]): Promise<EtatActuel | null> {
  if (!avant) return null;
  const dossier = path.join(travail, 'avant');
  try {
    mkdirSync(dossier, { mode: 0o700 });
    copyFileSync(avant, fichierBase(dossier));
    const base = await ouvrirBase({ dossier, migrations });
    try {
      if (base.db.pragma('integrity_check', { simple: true }) !== 'ok') return null;
      return lireEtat(base.db);
    } finally {
      base.fermer();
    }
  } catch {
    return null;
  }
}

/** Refuse si la console tient encore la base ; sinon garde l'état actuel. */
async function garderActuelle(racine: string): Promise<string | null> {
  const chemin = fichierBase(racine);
  if (!existsSync(chemin)) return null;
  let db: Database.Database | undefined;
  try {
    db = new Database(chemin);
    db.pragma('busy_timeout = 0');
    db.pragma('locking_mode = EXCLUSIVE');
    db.exec('BEGIN EXCLUSIVE; COMMIT');
    return await sauvegarderMaintenant(db, racine);
  } catch (erreur) {
    const code = (erreur as { code?: string }).code ?? '';
    if (code.startsWith('SQLITE_BUSY')) throw new Refus('La console est allumée. Arrêtez-la, puis recommencez.');
    if (code !== 'SQLITE_NOTADB' && !code.startsWith('SQLITE_CORRUPT')) throw erreur;
    // Base illisible : on la met de côté telle quelle, avec son journal d'écriture.
    db?.close();
    const aside = `${chemin}.abimee-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    for (const suite of ['', '-wal']) if (existsSync(chemin + suite)) copyFileSync(chemin + suite, aside + suite);
    return aside;
  } finally {
    db?.close();
  }
}

export interface Restauration {
  /** Où est gardé l'état d'avant. */
  avant: string | null;
  /** Numéros des fiches arrivées éteintes. */
  eteintes: string[];
  /** Faux : la base d'avant était absente ou illisible. */
  comparee: boolean;
}

export async function restaurer(
  racine: string,
  source: string,
  migrations = lireMigrations(),
): Promise<Restauration> {
  if (!existsSync(source)) throw new Refus(`Fichier introuvable : ${source}`);
  mkdirSync(racine, { recursive: true, mode: 0o700 });
  // On travaille sur une copie : la sauvegarde d'origine ne change pas.
  const travail = mkdtempSync(path.join(racine, 'restauration-commande-'));
  const copie = fichierBase(travail);
  try {
    copyFileSync(source, copie);
    verifier(copie, migrations);
    const avant = await garderActuelle(racine);
    const actuelle = await lireAvant(avant, travail, migrations);
    // La copie est adaptée à part : la base en place n'est jamais remplacée par une copie brute.
    const preparee = await ouvrirBase({ dossier: travail, migrations });
    let eteintes: string[];
    try {
      eteintes = adapter(actuelle, preparee, {
        auteur: { id: null, identifiant: 'serveur' },
        action: 'base.restauration',
        details: { fichier: path.basename(source) },
      }).map((f) => f.numero);
    } finally {
      preparee.fermer();
    }
    for (const suite of ['-wal', '-shm']) rmSync(fichierBase(racine) + suite, { force: true });
    renameSync(copie, fichierBase(racine));
    return { avant, eteintes, comparee: actuelle !== null };
  } finally {
    rmSync(travail, { recursive: true, force: true });
  }
}
