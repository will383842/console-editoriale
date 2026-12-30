/**
 * La règle de restauration, la même pour l'écran et pour la commande du serveur :
 * la copie est contrôlée, puis adaptée avant de remplacer la base.
 * Imports relatifs : les commandes de `scripts/` lisent ce fichier.
 */
import { construireExport, eteindre, type Fiche } from '@console/noyau';
import Database from 'better-sqlite3';
import { lireMigrations, migrer, type Base, type Sql } from './base';
import type { Ecriture } from './contexte';
import { ErreurConsole } from './erreurs';
import { chargerToutesLesFiches, enregistrerFiche, lireFiche } from './fiches';
import { ecrireJournal } from './journal';

export const COPIE_REFUSEE = 'Ce fichier n’est pas une copie de la console, ou il est abîmé.';
export const COPIE_TROP_RECENTE = 'Cette copie vient d’une version plus récente de la console.';

/** Intégrité, version et forme : la copie doit être exactement une base de la console. */
export function controler(chemin: string, migrations = lireMigrations()): void {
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
    if (version > migrations.length) throw new ErreurConsole(COPIE_TROP_RECENTE);
    if (version < 1) throw new ErreurConsole(COPIE_REFUSEE);
    migrer(modele, migrations.slice(0, version));
    if (forme(db) !== forme(modele)) throw new ErreurConsole(COPIE_REFUSEE);
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') throw new ErreurConsole(COPIE_REFUSEE);
    if ((db.pragma('foreign_key_check') as unknown[]).length > 0) throw new ErreurConsole(COPIE_REFUSEE);
    if (!db.prepare("SELECT 1 FROM comptes WHERE role = 'proprietaire' AND actif = 1").get()) {
      throw new ErreurConsole('Cette copie n’a aucun compte propriétaire actif.');
    }
  } catch (erreur) {
    if (erreur instanceof ErreurConsole) throw erreur;
    throw new ErreurConsole(COPIE_REFUSEE);
  } finally {
    db?.close();
    modele.close();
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
export function aEteindre(actuelles: Fiche[], copiees: Fiche[], maintenant: string): Fiche[] {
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

/** Ce que la base actuelle transmet à la copie : les garde-fous ne reculent pas. */
export interface EtatActuel {
  fiches: Fiche[];
  compteurs: { prefixe: string; dernier: number }[];
  allumage: { le: string; par: string; numero: string } | undefined;
  coupes: string[];
}

export function lireEtat(db: Sql): EtatActuel {
  return {
    fiches: chargerToutesLesFiches(db),
    compteurs: db.prepare('SELECT prefixe, dernier FROM compteurs').all() as EtatActuel['compteurs'],
    allumage: db
      .prepare('SELECT a.le, a.par, f.numero FROM allumages a JOIN fiches f ON f.id = a.fiche_id ORDER BY a.le DESC LIMIT 1')
      .get() as EtatActuel['allumage'],
    coupes: (db.prepare('SELECT id FROM comptes WHERE actif = 0').all() as { id: string }[]).map((c) => c.id),
  };
}

export interface Trace {
  auteur: { id: string | null; identifiant: string };
  action: string;
  details: Record<string, unknown>;
}

/**
 * Adapte la copie avant qu'elle ne remplace la base : rien ne se rallume, rien ne se perd des
 * garde-fous. `actuelle` à `null` (base absente ou illisible) : tout arrive éteint.
 */
export function adapter(actuelle: EtatActuel | null, preparee: Base, trace: Trace): Fiche[] {
  const maintenant = new Date().toISOString();
  const { db } = preparee;
  const eteintes = aEteindre(actuelle?.fiches ?? [], chargerToutesLesFiches(db), maintenant);
  const { auteur } = trace;
  db.transaction(() => {
    const e: Ecriture = {
      base: preparee,
      db,
      maintenant,
      session: {
        empreinte: '',
        compte: { id: auteur.id ?? '', identifiant: auteur.identifiant, nom: auteur.identifiant, role: 'proprietaire' },
      },
      noter: () => {},
    };
    for (const f of eteintes) {
      const lue = lireFiche(e, f.numero)!;
      const eteinte = eteindre(lue.fiche, { role: 'proprietaire', maintenant });
      if (eteinte.ok) enregistrerFiche(e, eteinte.valeur, lue.revision);
    }
    // Un numéro déjà donné n'est jamais redonné.
    for (const c of actuelle?.compteurs ?? []) {
      db.prepare(
        `INSERT INTO compteurs (prefixe, dernier) VALUES (?, ?)
         ON CONFLICT (prefixe) DO UPDATE SET dernier = max(dernier, excluded.dernier)`,
      ).run(c.prefixe, c.dernier);
    }
    // La cadence entre deux allumages tient compte du dernier, même absent de la copie.
    const allumage = actuelle?.allumage;
    const connu = (db.prepare('SELECT max(le) AS le FROM allumages').get() as { le: string | null }).le;
    if (allumage && (connu === null || connu < allumage.le)) {
      db.prepare(
        `INSERT INTO allumages (fiche_id, le, par)
         SELECT id, ?, ? FROM fiches ORDER BY numero <> ?, id LIMIT 1`,
      ).run(allumage.le, allumage.par, allumage.numero);
    }
    // Un compte coupé aujourd'hui le reste, tant qu'il reste un propriétaire.
    for (const id of actuelle?.coupes ?? []) {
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
      action: trace.action,
      details: { ...trace.details, eteintes: eteintes.map((f) => f.numero) },
    });
  }).immediate();
  return eteintes;
}
