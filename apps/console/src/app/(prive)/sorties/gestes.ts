/** « C'est publié » : on note la sortie. La console ne publie rien. */
import { z } from 'zod';
import type { Ecriture } from '@/serveur/contexte';
import { SaisieInvalide } from '@/serveur/erreurs';
import { EQUIPE } from '@/serveur/roles';
import { ajouterUsage } from '@/serveur/usages';
import * as schemas from '@/serveur/validation';
import { exigerJourPasse, lienFacultatif } from '../usages/gestes';
import { propositions, texteACopier } from './lecture';

export const ACTION_PUBLIER = { nom: 'usage.publier', roles: EQUIPE };

/** Un formulaire envoie les retours à la ligne en CRLF. */
const lignes = (t: string) => t.replace(/\r\n?/g, '\n');

const publication = z.object({
  fiche: schemas.numero,
  support: z.string().trim().min(1, 'Choisissez un support.').max(60),
  versionNumero: z.coerce.number().int().positive(),
  texte: z.string().max(110_000),
  lien: lienFacultatif,
  sortiLe: schemas.jour,
});

export const CHANGE =
  'Cette fiche a changé depuis l’affichage, ou elle ne peut plus sortir. Rien n’a été noté. Relisez-la. ' +
  'Si c’est déjà publié, notez-le dans « Où c’est sorti ».';

export function noterPublication(ecriture: Ecriture, saisie: unknown): void {
  const s = schemas.valider(publication, saisie);
  exigerJourPasse(ecriture, s.sortiLe);
  // Même liste et même texte qu'à l'écran, recalculés au moment du geste.
  const actuelle = propositions(ecriture, ecriture.maintenant, s.support).find((p) => p.element.numero === s.fiche);
  if (!actuelle || actuelle.versionNumero !== s.versionNumero || lignes(texteACopier(actuelle.element)) !== lignes(s.texte)) {
    throw new SaisieInvalide(CHANGE);
  }
  const deja = ecriture.db
    .prepare(
      `SELECT 1 FROM usages u JOIN fiches f ON f.id = u.fiche_id
       WHERE f.numero = ? AND u.support = ? AND u.version_numero = ? AND u.sorti_le = ? AND u.lien IS ?`,
    )
    .get(s.fiche, s.support, s.versionNumero, s.sortiLe, s.lien);
  if (deja) throw new SaisieInvalide('Cette sortie est déjà notée.');
  ajouterUsage(ecriture, {
    fiche: s.fiche,
    versionNumero: s.versionNumero,
    support: s.support,
    lien: s.lien,
    texteExact: texteACopier(actuelle.element),
    sortiLe: s.sortiLe,
    tiersNonMaitrise: false,
  });
}
