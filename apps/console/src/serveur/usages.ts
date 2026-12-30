import { randomUUID } from 'node:crypto';
import type { Jour, Usage } from '@console/noyau';
import { z } from 'zod';
import type { Ecriture, Lecture } from './contexte';
import { Interdit, Introuvable, SaisieInvalide } from './erreurs';
import { conditionVisibilite, type Page } from './fiches';
import * as schemas from './validation';

const nouvelUsage = z.strictObject({
  fiche: schemas.numero,
  versionNumero: z.int().positive(),
  support: z.string().trim().min(1, 'Choisissez un support.').max(60),
  lien: schemas.lien.nullable(),
  // Vide seulement pour une image seule : contrôlé plus bas.
  texteExact: z.string().max(100_000),
  sortiLe: schemas.jour,
  tiersNonMaitrise: z.boolean(),
});

interface LigneUsage {
  id: string;
  fiche: string;
  version_numero: number;
  support: string;
  lien: string | null;
  texte_exact: string;
  sorti_le: string;
  retire_le: string | null;
  tiers_non_maitrise: number;
}

const versUsage = (l: LigneUsage): Usage => ({
  id: l.id,
  fiche: l.fiche,
  versionNumero: l.version_numero,
  support: l.support,
  lien: l.lien,
  texteExact: l.texte_exact,
  sortiLe: l.sorti_le,
  retireLe: l.retire_le,
  tiersNonMaitrise: l.tiers_non_maitrise === 1,
});

export function listerUsages(
  { db, session }: Lecture,
  options: { fiche?: string; support?: string; page?: number; parPage?: number } = {},
): Page<Usage> {
  const page = Math.min(1_000_000, Math.max(1, Math.trunc(options.page ?? 1) || 1));
  const parPage = Math.min(100, Math.max(1, Math.trunc(options.parPage ?? 25) || 25));
  const conditions = [conditionVisibilite(session.compte.role)];
  const params: string[] = [];
  if (options.fiche) {
    conditions.push('f.numero = ?');
    params.push(options.fiche);
  }
  if (options.support) {
    conditions.push('u.support = ?');
    params.push(options.support);
  }
  const de = `FROM usages u JOIN fiches f ON f.id = u.fiche_id WHERE ${conditions.join(' AND ')}`;
  const { total } = db.prepare(`SELECT count(*) AS total ${de}`).get(...params) as { total: number };
  const lignes = db
    .prepare(`SELECT u.*, f.numero AS fiche ${de} ORDER BY u.sorti_le DESC, u.rowid DESC LIMIT ? OFFSET ?`)
    .all(...params, parPage, (page - 1) * parPage) as LigneUsage[];
  return { elements: lignes.map(versUsage), total, page, parPage, pages: Math.max(1, Math.ceil(total / parPage)) };
}

export function ajouterUsage(ecriture: Ecriture, saisie: Omit<Usage, 'id' | 'retireLe'>): Usage {
  const { db, session } = ecriture;
  if (session.compte.role === 'lecteur') throw new Interdit();
  const u = schemas.valider(nouvelUsage, saisie);
  const fiche = db
    .prepare(`SELECT f.id FROM fiches f WHERE f.numero = ? AND ${conditionVisibilite(session.compte.role)}`)
    .get(u.fiche) as { id: number } | undefined;
  if (!fiche) throw new Introuvable();
  const version = db
    .prepare('SELECT image FROM versions WHERE fiche_id = ? AND numero = ?')
    .get(fiche.id, u.versionNumero) as { image: string | null } | undefined;
  if (!version) throw new SaisieInvalide('Cette version n’existe pas.');
  if (u.texteExact === '' && version.image === null) {
    throw new SaisieInvalide('Le texte sorti est obligatoire.', { texteExact: 'Ce champ est obligatoire.' });
  }
  const id = randomUUID();
  db.prepare(
    `INSERT INTO usages (id, fiche_id, version_numero, support, lien, texte_exact, sorti_le, tiers_non_maitrise)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, fiche.id, u.versionNumero, u.support, u.lien, u.texteExact, u.sortiLe, Number(u.tiersNonMaitrise));
  ecriture.noter(u.fiche, { geste: 'usage', support: u.support });
  return { ...u, id, retireLe: null };
}

export function marquerRetire(ecriture: Ecriture, id: string, retireLe: Jour): void {
  const { db, session } = ecriture;
  if (session.compte.role === 'lecteur') throw new Interdit();
  const jour = schemas.valider(schemas.jour, retireLe);
  const usage = db
    .prepare(
      `SELECT f.numero, u.sorti_le FROM usages u JOIN fiches f ON f.id = u.fiche_id
       WHERE u.id = ? AND ${conditionVisibilite(session.compte.role)}`,
    )
    .get(id) as { numero: string; sorti_le: string } | undefined;
  if (!usage) throw new Introuvable();
  if (jour < usage.sorti_le) {
    const message = `La date de retrait ne peut pas être avant la date de sortie (${usage.sorti_le}).`;
    throw new SaisieInvalide(message, { retireLe: message });
  }
  db.prepare('UPDATE usages SET retire_le = ? WHERE id = ?').run(jour, id);
  ecriture.noter(usage.numero, { geste: 'usage_retire', usage: id });
}
