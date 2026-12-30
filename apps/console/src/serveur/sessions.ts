import type { Sql } from './base';
import type { Session } from './contexte';
import { empreinte, nouveauJeton } from './jetons';

export const DUREE_MS = 12 * 3_600_000;
export const INACTIVITE_MS = 2 * 3_600_000;

export function creerSession(db: Sql, compteId: string, maintenant = new Date()): string {
  const jeton = nouveauJeton();
  const instant = maintenant.toISOString();
  db.prepare('DELETE FROM sessions WHERE expire_le <= ?').run(instant);
  db.prepare('INSERT INTO sessions (empreinte, compte_id, creee_le, vue_le, expire_le) VALUES (?, ?, ?, ?, ?)').run(
    empreinte(jeton),
    compteId,
    instant,
    instant,
    new Date(maintenant.getTime() + DUREE_MS).toISOString(),
  );
  return jeton;
}

/** La session du jeton, ou `null` si elle est inconnue, finie ou le compte coupé. */
export function lireSession(db: Sql, jeton: string | null | undefined, maintenant = new Date()): Session | null {
  if (!jeton) return null;
  const cle = empreinte(jeton);
  const ligne = db
    .prepare(
      `SELECT s.vue_le, s.expire_le, c.id, c.identifiant, c.nom, c.role
       FROM sessions s JOIN comptes c ON c.id = s.compte_id
       WHERE s.empreinte = ? AND c.actif = 1`,
    )
    .get(cle) as (Session['compte'] & { vue_le: string; expire_le: string }) | undefined;
  if (!ligne) return null;
  const inactivite = maintenant.getTime() - Date.parse(ligne.vue_le);
  if (ligne.expire_le <= maintenant.toISOString() || inactivite >= INACTIVITE_MS) {
    db.prepare('DELETE FROM sessions WHERE empreinte = ?').run(cle);
    return null;
  }
  if (inactivite > 60_000) {
    db.prepare('UPDATE sessions SET vue_le = ? WHERE empreinte = ?').run(maintenant.toISOString(), cle);
  }
  const { id, identifiant, nom, role } = ligne;
  return { compte: { id, identifiant, nom, role }, empreinte: cle };
}

export function fermerSession(db: Sql, jeton: string): void {
  db.prepare('DELETE FROM sessions WHERE empreinte = ?').run(empreinte(jeton));
}

export function fermerSessionsDuCompte(db: Sql, compteId: string, sauf = ''): void {
  db.prepare('DELETE FROM sessions WHERE compte_id = ? AND empreinte <> ?').run(compteId, sauf);
}

/** Après une restauration. */
export function fermerToutesLesSessions(db: Sql): void {
  db.prepare('DELETE FROM sessions').run();
}
