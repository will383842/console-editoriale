import { z } from 'zod';
import type { Sql } from './base';
import type { Ecriture, Lecture } from './contexte';
import { Interdit, SaisieInvalide } from './erreurs';
import { conditionVisibilite } from './fiches';
import { valider } from './validation';

function exigerProprietaire({ session }: Ecriture): void {
  if (session.compte.role !== 'proprietaire') throw new Interdit();
}

const cle = z.string().regex(/^[a-z0-9_.-]{1,60}$/);

export function lireReglage(db: Sql, nom: string): unknown {
  const ligne = db.prepare('SELECT valeur FROM reglages WHERE cle = ?').get(nom) as { valeur: string } | undefined;
  return ligne ? (JSON.parse(ligne.valeur) as unknown) : null;
}

export function ecrireReglage(ecriture: Ecriture, nom: string, valeur: unknown): void {
  exigerProprietaire(ecriture);
  const json = JSON.stringify(valider(z.json(), valeur));
  if (json.length > 100_000) throw new SaisieInvalide('Ce réglage est trop long.');
  ecriture.db
    .prepare('INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur')
    .run(valider(cle, nom), json);
  ecriture.noter(nom, { geste: 'reglage' });
}

export interface TypeContenu {
  code: string;
  nom: string;
  prefixe: string;
  actif: boolean;
}

export function listerTypes(db: Sql): TypeContenu[] {
  const lignes = db.prepare('SELECT code, nom, prefixe, actif FROM types ORDER BY ordre').all() as (Omit<
    TypeContenu,
    'actif'
  > & { actif: number })[];
  return lignes.map((t) => ({ ...t, actif: t.actif === 1 }));
}

const nouveauType = z.strictObject({
  code: z.string().regex(/^[a-z0-9-]{2,40}$/, 'Lettres sans accent, chiffres et tirets.'),
  nom: z.string().trim().min(1).max(60),
  prefixe: z.string().regex(/^[A-Z]{2,6}$/, 'De 2 à 6 lettres majuscules.'),
});

export function ajouterType(ecriture: Ecriture, saisie: z.input<typeof nouveauType>): void {
  exigerProprietaire(ecriture);
  const type = valider(nouveauType, saisie);
  if (ecriture.db.prepare('SELECT 1 FROM types WHERE code = ? OR prefixe = ?').get(type.code, type.prefixe)) {
    throw new SaisieInvalide('Ce type ou ce préfixe existe déjà.');
  }
  ecriture.db
    .prepare('INSERT INTO types (code, nom, prefixe, ordre) SELECT ?, ?, ?, coalesce(max(ordre), 0) + 1 FROM types')
    .run(type.code, type.nom, type.prefixe);
  ecriture.noter(type.code, { geste: 'type' });
}

/** Un support qui ne sert qu'à des fiches cachées à ce rôle n'est pas proposé. */
export function listerSupports({ db, session }: Lecture): string[] {
  const lignes = db
    .prepare(
      `SELECT nom FROM supports s
       WHERE NOT EXISTS (SELECT 1 FROM fiche_supports l WHERE l.support_id = s.id)
          OR EXISTS (SELECT 1 FROM fiche_supports l JOIN fiches f ON f.id = l.fiche_id
                     WHERE l.support_id = s.id AND ${conditionVisibilite(session.compte.role)})
       ORDER BY nom`,
    )
    .all() as { nom: string }[];
  return lignes.map((s) => s.nom);
}
