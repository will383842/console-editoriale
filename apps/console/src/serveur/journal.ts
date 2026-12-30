import type { Instant } from '@console/noyau';
import type { Sql } from './base';
import type { Lecture } from './contexte';
import { conditionVisibilite, type Page } from './fiches';

export interface LigneJournal {
  id: number;
  le: Instant;
  auteur: string;
  action: string;
  cible: string | null;
  details: Record<string, unknown> | null;
}

export function ecrireJournal(
  db: Sql,
  entree: {
    le: Instant;
    compteId: string | null;
    auteur: string;
    action: string;
    cible?: string | null;
    details?: Record<string, unknown> | null;
  },
): void {
  db.prepare('INSERT INTO journal (le, compte_id, auteur, action, cible, details) VALUES (?, ?, ?, ?, ?, ?)').run(
    entree.le,
    entree.compteId,
    entree.auteur,
    entree.action,
    entree.cible ?? null,
    entree.details ? JSON.stringify(entree.details) : null,
  );
}

/**
 * Le propriétaire lit tout. L'assistant ne lit que l'historique d'une fiche
 * qu'il voit, sans les détails. Le lecteur ne lit rien.
 */
export function lireJournal(
  { db, session }: Lecture,
  options: { cible?: string; page?: number; parPage?: number } = {},
): Page<LigneJournal> {
  const { role } = session.compte;
  const page = Math.min(1_000_000, Math.max(1, Math.trunc(options.page ?? 1) || 1));
  const parPage = Math.min(100, Math.max(1, Math.trunc(options.parPage ?? 50) || 50));
  let ou = '1';
  const params: unknown[] = [];
  if (options.cible !== undefined) {
    ou = 'j.cible = ?';
    params.push(options.cible);
  }
  if (role !== 'proprietaire') {
    ou +=
      options.cible === undefined
        ? ' AND 0'
        : ` AND EXISTS (SELECT 1 FROM fiches f WHERE f.numero = j.cible AND ${conditionVisibilite(role)})`;
  }
  const { total } = db.prepare(`SELECT count(*) AS total FROM journal j WHERE ${ou}`).get(...params) as {
    total: number;
  };
  const lignes = db
    .prepare(`SELECT * FROM journal j WHERE ${ou} ORDER BY j.id DESC LIMIT ? OFFSET ?`)
    .all(...params, parPage, (page - 1) * parPage) as (Omit<LigneJournal, 'details'> & { details: string | null })[];
  return {
    elements: lignes.map(({ id, le, auteur, action, cible, details }) => ({
      id,
      le,
      auteur,
      action,
      cible,
      details: role === 'proprietaire' && details ? (JSON.parse(details) as Record<string, unknown>) : null,
    })),
    total,
    page,
    parPage,
    pages: Math.max(1, Math.ceil(total / parPage)),
  };
}
