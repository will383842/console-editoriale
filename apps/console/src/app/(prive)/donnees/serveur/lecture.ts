import type { Usage } from '@console/noyau';
import type { EntreeJournal, ImageFichier, TypeContenu } from '@console/donnees';
import type { Sql } from '@/serveur/base';

export function lireTypesComplets(db: Sql): TypeContenu[] {
  const lignes = db.prepare('SELECT code, nom, prefixe, ordre, actif FROM types ORDER BY ordre').all() as (Omit<
    TypeContenu,
    'actif'
  > & { actif: number })[];
  return lignes.map((t) => ({ ...t, actif: t.actif === 1 }));
}

export function lireUsages(db: Sql): Usage[] {
  const lignes = db
    .prepare(
      `SELECT u.id, f.numero AS fiche, u.version_numero AS versionNumero, u.support, u.lien,
              u.texte_exact AS texteExact, u.sorti_le AS sortiLe, u.retire_le AS retireLe,
              u.tiers_non_maitrise AS tiers
       FROM usages u JOIN fiches f ON f.id = u.fiche_id ORDER BY u.rowid`,
    )
    .all() as (Omit<Usage, 'tiersNonMaitrise'> & { tiers: number })[];
  return lignes.map(({ tiers, ...u }) => ({ ...u, tiersNonMaitrise: tiers === 1 }));
}

export function lireJournalComplet(db: Sql): EntreeJournal[] {
  const lignes = db
    .prepare('SELECT id, le, compte_id AS compteId, auteur, action, cible, details FROM journal ORDER BY id')
    .all() as (Omit<EntreeJournal, 'details'> & { details: string | null })[];
  return lignes.map((l) => ({ ...l, details: l.details ? (JSON.parse(l.details) as EntreeJournal['details']) : null }));
}

export function lireReglages(db: Sql): Record<string, unknown> {
  const lignes = db.prepare('SELECT cle, valeur FROM reglages').all() as { cle: string; valeur: string }[];
  return Object.fromEntries(lignes.map((l) => [l.cle, JSON.parse(l.valeur) as unknown]));
}

/** Seulement les images citées par une version. */
export function lireImagesCitees(db: Sql): ImageFichier[] {
  return db
    .prepare('SELECT empreinte, octets FROM images WHERE empreinte IN (SELECT image FROM versions) ORDER BY empreinte')
    .all() as ImageFichier[];
}
