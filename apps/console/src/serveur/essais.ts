import type { Sql } from './base';

export const FENETRE_MS = 15 * 60_000;
export const ESSAIS_PAR_CLE = 5;
export const ESSAIS_EN_TOUT = 50;

/**
 * Réserve un essai avant toute vérification lente : des demandes en parallèle
 * ne dépassent pas la limite. Rend `false` si la limite est atteinte.
 */
export function reserverEssai(db: Sql, cle: string, maintenant: Date): boolean {
  return db
    .transaction(() => {
      const depuis = new Date(maintenant.getTime() - FENETRE_MS).toISOString();
      db.prepare('DELETE FROM essais_connexion WHERE le <= ?').run(depuis);
      const { pour_cle, en_tout } = db
        .prepare(
          'SELECT count(*) FILTER (WHERE cle = ?) AS pour_cle, count(*) AS en_tout FROM essais_connexion',
        )
        .get(cle) as { pour_cle: number; en_tout: number };
      if (pour_cle >= ESSAIS_PAR_CLE || en_tout >= ESSAIS_EN_TOUT) return false;
      db.prepare('INSERT INTO essais_connexion (cle, le) VALUES (?, ?)').run(cle, maintenant.toISOString());
      return true;
    })
    .immediate();
}

export function oublierEssais(db: Sql, cle: string): void {
  db.prepare('DELETE FROM essais_connexion WHERE cle = ?').run(cle);
}
