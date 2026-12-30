/**
 * Remet une sauvegarde à la place des données. Console arrêtée.
 * La sauvegarde est vérifiée, puis l'état actuel est gardé, puis on remplace.
 */
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { lireMigrations, ouvrirBase } from '../../apps/console/src/serveur/base';
import { ecrireJournal } from '../../apps/console/src/serveur/journal';
import { sauvegarderMaintenant } from '../../apps/console/src/serveur/sauvegarde';
import { fermerToutesLesSessions } from '../../apps/console/src/serveur/sessions';
import { fichierBase, Refus } from './commun';

const ABIMEE = 'Cette sauvegarde est abîmée ou n’est pas une sauvegarde de la console.';

function verifier(chemin: string, versionConnue: number): void {
  let db: Database.Database | undefined;
  let version: number;
  try {
    db = new Database(chemin, { fileMustExist: true });
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') throw new Refus(ABIMEE);
    db.prepare('SELECT 1 FROM comptes, fiches LIMIT 1').get();
    version = (db.prepare('SELECT max(numero) AS n FROM schema_migrations').get() as { n: number }).n;
  } catch {
    throw new Refus(ABIMEE);
  } finally {
    db?.close();
  }
  if (version > versionConnue) {
    throw new Refus('Cette sauvegarde vient d’une version plus récente de la console. Mettez la console à jour.');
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

export async function restaurer(
  racine: string,
  source: string,
  migrations = lireMigrations(),
): Promise<{ avant: string | null }> {
  if (!existsSync(source)) throw new Refus(`Fichier introuvable : ${source}`);
  mkdirSync(racine, { recursive: true, mode: 0o700 });
  // On travaille sur une copie : la sauvegarde d'origine ne change pas.
  const copie = path.join(racine, `restauration-${process.pid}.partiel`);
  const nettoyer = () => ['', '-wal', '-shm'].forEach((suite) => rmSync(copie + suite, { force: true }));
  try {
    copyFileSync(source, copie);
    verifier(copie, migrations.length);
    const avant = await garderActuelle(racine);
    for (const suite of ['-wal', '-shm']) rmSync(fichierBase(racine) + suite, { force: true });
    renameSync(copie, fichierBase(racine));

    const base = await ouvrirBase({ dossier: racine, migrations });
    try {
      base.db.transaction(() => {
        // Les anciennes connexions ne valent plus.
        fermerToutesLesSessions(base.db);
        ecrireJournal(base.db, {
          le: new Date().toISOString(),
          compteId: null,
          auteur: 'serveur',
          action: 'base.restauration',
          details: { fichier: path.basename(source) },
        });
      })();
    } finally {
      base.fermer();
    }
    return { avant };
  } finally {
    nettoyer();
  }
}
