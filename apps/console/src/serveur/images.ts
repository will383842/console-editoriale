/** Les images dans la base : écriture, lecture selon le rôle. Aucun traitement ici. */
import { LIMITES } from '@console/donnees';
import { exportables, versionValidee } from '@console/noyau';
import type { Sql } from './base';
import type { Ecriture, Lecture } from './contexte';
import { SaisieInvalide } from './erreurs';
import { chargerToutesLesFiches, conditionVisibilite } from './fiches';

export interface ImageTraitee {
  empreinte: string;
  octets: Buffer;
  vignette: Buffer;
  largeur: number;
  hauteur: number;
}
export interface Taille {
  largeur: number;
  hauteur: number;
}

export const PLEIN = `La place réservée aux images est pleine : ${LIMITES.images / 1024 / 1024} Mo au plus en tout.`;

export const imageConnue = (db: Sql, empreinte: string): boolean =>
  db.prepare('SELECT 1 FROM images WHERE empreinte = ?').get(empreinte) !== undefined;

export const poidsDesImages = (db: Sql): number =>
  (db.prepare('SELECT total(poids) AS n FROM images').get() as { n: number }).n;

/** Range l'image dans la transaction en cours. La même image n'est rangée qu'une fois. */
export function enregistrerImage(e: Ecriture, image: ImageTraitee): string {
  if (!imageConnue(e.db, image.empreinte)) {
    const poids = image.octets.byteLength + image.vignette.byteLength;
    if (poidsDesImages(e.db) + poids > LIMITES.images) throw new SaisieInvalide(PLEIN, { image: PLEIN });
    e.db
      .prepare(
        'INSERT INTO images (empreinte, octets, vignette, largeur, hauteur, poids, creee_le) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(image.empreinte, image.octets, image.vignette, image.largeur, image.hauteur, poids, e.maintenant);
  }
  return image.empreinte;
}

/** Largeur et hauteur, pour réserver la place à l'écran. */
export function tailles(db: Sql, empreintes: (string | null | undefined)[]): Map<string, Taille> {
  const lignes = db
    .prepare('SELECT empreinte, largeur, hauteur FROM images WHERE empreinte IN (SELECT value FROM json_each(?))')
    .all(JSON.stringify(empreintes.filter(Boolean))) as (Taille & { empreinte: string })[];
  return new Map(lignes.map(({ empreinte, ...t }) => [empreinte, t]));
}

/**
 * Qui peut lire : propriétaire et assistant, si une version d'une fiche qu'ils voient cite l'image ;
 * le lecteur, si c'est l'image validée d'un contenu exportable.
 */
function permise({ db, session }: Lecture, empreinte: string, maintenant: string): boolean {
  const { role } = session.compte;
  if (role === 'lecteur') {
    return exportables(chargerToutesLesFiches(db), maintenant).some((f) => versionValidee(f)?.image === empreinte);
  }
  return (
    db
      .prepare(
        `SELECT 1 FROM versions v JOIN fiches f ON f.id = v.fiche_id
         WHERE v.image = ? AND ${conditionVisibilite(role)} LIMIT 1`,
      )
      .get(empreinte) !== undefined
  );
}

/** `null` : image inconnue ou interdite. La réponse ne dit pas laquelle. */
export function lireImage(
  lecture: Lecture, empreinte: string, vignette: boolean, maintenant = new Date().toISOString(),
): Buffer | null {
  if (!/^[a-f0-9]{64}$/.test(empreinte) || !permise(lecture, empreinte, maintenant)) return null;
  const ligne = lecture.db
    .prepare(`SELECT ${vignette ? 'vignette' : 'octets'} AS contenu FROM images WHERE empreinte = ?`)
    .get(empreinte) as { contenu: Buffer } | undefined;
  return ligne?.contenu ?? null;
}
