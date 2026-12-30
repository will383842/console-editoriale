/** Les écritures de « Où c'est sorti » : saisie contrôlée, puis base. Appelées par `executer`. */
import { jourParis, versionValidee } from '@console/noyau';
import { z } from 'zod';
import type { Ecriture } from '@/serveur/contexte';
import { Introuvable, SaisieInvalide } from '@/serveur/erreurs';
import { conditionVisibilite, lireFiche } from '@/serveur/fiches';
import { EQUIPE } from '@/serveur/roles';
import { ajouterUsage, marquerRetire } from '@/serveur/usages';
import * as schemas from '@/serveur/validation';

export const ACTION_AJOUTER = { nom: 'usage.ajouter', roles: EQUIPE };
export const ACTION_LIEN = { nom: 'usage.lien', roles: EQUIPE };
export const ACTION_RETIRER = { nom: 'usage.retirer', roles: EQUIPE };

/** Une case laissée vide vaut « pas de lien ». */
export const lienFacultatif = z
  .string()
  .trim()
  .transform((v) => v || null)
  .pipe(schemas.lien.nullable());

export function exigerJourPasse(ecriture: Ecriture, jour: string): void {
  if (jour > jourParis(ecriture.maintenant)) {
    const message = 'La date ne peut pas être dans le futur.';
    throw new SaisieInvalide(message, { sortiLe: message });
  }
}

const ajout = z.object({
  fiche: z.string().trim().min(1, 'Indiquez la fiche.').pipe(schemas.numero),
  support: z.string().trim().min(1, 'Indiquez le support.').max(60),
  lien: lienFacultatif,
  sortiLe: schemas.jour,
  tiersNonMaitrise: z.boolean(),
});

/** Note une sortie faite hors de la console (par exemple une reprise par un tiers). */
export function ajouterSortie(ecriture: Ecriture, saisie: unknown): void {
  const s = schemas.valider(ajout, saisie);
  exigerJourPasse(ecriture, s.sortiLe);
  const lue = lireFiche(ecriture, s.fiche);
  if (!lue) {
    const message = `La fiche ${s.fiche} est introuvable.`;
    throw new SaisieInvalide(message, { fiche: message });
  }
  // Le texte gardé est celui que la console connaît : le validé, sinon le dernier écrit.
  const version = versionValidee(lue.fiche) ?? lue.fiche.versions.at(-1);
  if (!version?.textePublic) {
    const message = 'Cette fiche n’a pas encore de texte.';
    throw new SaisieInvalide(message, { fiche: message });
  }
  ajouterUsage(ecriture, {
    fiche: s.fiche,
    versionNumero: version.numero,
    support: s.support,
    lien: s.lien,
    texteExact: version.textePublic,
    sortiLe: s.sortiLe,
    tiersNonMaitrise: s.tiersNonMaitrise,
  });
}

function trouver(ecriture: Ecriture, id: string) {
  const usage = ecriture.db
    .prepare(
      `SELECT f.numero, u.lien, u.retire_le FROM usages u JOIN fiches f ON f.id = u.fiche_id
       WHERE u.id = ? AND ${conditionVisibilite(ecriture.session.compte.role)}`,
    )
    .get(id) as { numero: string; lien: string | null; retire_le: string | null } | undefined;
  if (!usage) throw new Introuvable();
  return usage;
}

const retrait = z.object({ id: z.string().min(1).max(60) });

export function retirerSortie(ecriture: Ecriture, saisie: unknown): void {
  const { id } = schemas.valider(retrait, saisie);
  // La première date de retrait reste.
  if (trouver(ecriture, id).retire_le !== null) return;
  marquerRetire(ecriture, id, jourParis(ecriture.maintenant));
}

const completer = z.object({
  id: z.string().min(1).max(60),
  lien: z.string().trim().min(1, 'Collez le lien.').pipe(schemas.lien),
});

/** Ajoute le lien d'une sortie notée sans lien. Un lien déjà noté ne se remplace pas. */
export function completerLien(ecriture: Ecriture, saisie: unknown): void {
  const s = schemas.valider(completer, saisie);
  const usage = trouver(ecriture, s.id);
  if (usage.lien !== null) throw new SaisieInvalide('Cette sortie a déjà un lien.');
  ecriture.db.prepare('UPDATE usages SET lien = ? WHERE id = ?').run(s.lien, s.id);
  ecriture.noter(usage.numero, { geste: 'usage_lien', usage: s.id });
}
