import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { dossierDonnees, dossierMigrations } from './config';
import { completerStatuts } from './fiches';
import { sauvegarderMaintenant, Sauvegardeur } from './sauvegarde';
import { statutDe, type CalculStatut } from './statut';

export type Sql = Database.Database;

export interface Base {
  db: Sql;
  dossier: string;
  statutDe: CalculStatut | null;
  sauvegardeur: Sauvegardeur;
  /** Vrai pendant que les données sont remplacées : ce qui serait écrit alors serait perdu. */
  enRestauration: boolean;
  fermer(): void;
}

export interface Migration {
  numero: number;
  nom: string;
  sql: string;
}

export function lireMigrations(dossier = dossierMigrations()): Migration[] {
  const migrations = readdirSync(dossier)
    .filter((nom) => /^\d{3}-.+\.sql$/.test(nom))
    .sort()
    .map((nom) => ({
      numero: Number(nom.slice(0, 3)),
      nom,
      sql: readFileSync(path.join(dossier, nom), 'utf8'),
    }));
  if (migrations.length === 0) throw new Error('Aucune migration trouvée.');
  migrations.forEach((m, i) => {
    if (m.numero !== i + 1) throw new Error(`Numéro de migration inattendu : ${m.nom}`);
  });
  return migrations;
}

function versionDeBase(db: Sql): number {
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (numero INTEGER PRIMARY KEY, appliquee_le TEXT NOT NULL)',
  );
  return (db.prepare('SELECT coalesce(max(numero), 0) AS n FROM schema_migrations').get() as { n: number }).n;
}

/** Applique toutes les migrations en attente dans une seule transaction. */
export function migrer(db: Sql, migrations: Migration[]): void {
  db.transaction(() => {
    const deja = versionDeBase(db);
    for (const m of migrations.slice(deja)) {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (numero, appliquee_le) VALUES (?, ?)').run(
        m.numero,
        new Date().toISOString(),
      );
    }
  }).immediate();
}

export interface OptionsBase {
  dossier?: string;
  migrations?: Migration[];
  statutDe?: CalculStatut | null;
}

export async function ouvrirBase(options: OptionsBase = {}): Promise<Base> {
  const dossier = options.dossier ?? dossierDonnees();
  const migrations = options.migrations ?? lireMigrations();
  mkdirSync(dossier, { recursive: true, mode: 0o700 });
  const db = new Database(path.join(/*turbopackIgnore: true*/ dossier, 'console.sqlite'));
  try {
    db.pragma('journal_mode = WAL');
    // Un geste confirmé, comme « éteindre », doit survivre à une coupure de courant.
    db.pragma('synchronous = FULL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');
    // Sans cela, « INSERT OR REPLACE » passerait à côté des déclencheurs.
    db.pragma('recursive_triggers = ON');
    const version = versionDeBase(db);
    if (version > migrations.length) {
      throw new Error('La base vient d’une version plus récente de la console.');
    }
    if (version > 0 && version < migrations.length) await sauvegarderMaintenant(db, dossier);
    migrer(db, migrations);
    const calcul = options.statutDe === undefined ? statutDe : options.statutDe;
    if (calcul) completerStatuts(db, calcul);
    const sauvegardeur = new Sauvegardeur(db, dossier);
    return {
      db,
      dossier,
      statutDe: calcul,
      sauvegardeur,
      enRestauration: false,
      fermer() {
        sauvegardeur.arreter();
        db.close();
      },
    };
  } catch (erreur) {
    db.close();
    throw erreur;
  }
}
