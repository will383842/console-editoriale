/** Les mots de l'écran pour les fiches. Aucune règle ici. */
import type { Niveau, Public } from '@console/noyau';

export const NIVEAUX_ECRITS: Record<Niveau, string> = {
  ouvert: 'Ouvert',
  eteint: 'Éteint',
  plus_tard: 'Plus tard',
  jamais: 'Jamais',
};

export const PUBLICS_ECRITS: Record<Public, string> = {
  medias: 'Médias',
  dirigeants: 'Dirigeants',
  grand_public: 'Grand public',
};

export const STATUTS_ECRITS = {
  reserve: 'En réserve',
  a_valider: 'À valider',
  pret: 'Prête',
  allume: 'Allumée',
  archive: 'Archivée',
} as const;

export const RAPPEL_INTIME = 'Rien d’intime ici : ni famille, ni santé, ni argent personnel, ni épreuves.';

export const PHRASE_REMPLACEMENT =
  'Cette fiche est allumée. Ces nouveaux mots remplaceront tout de suite les anciens dans l’export.';

/** Éteindre, ou des droits qui expirent, retirent de l'export. Le site construit avant, lui, ne le sait pas. */
export const RAPPEL_SITE =
  'Un site déjà en ligne ne change pas tout seul : il faut un nouvel export public, puis reconstruire le site.';

/** Ce qui est écrit dans l'historique, en clair. */
const GESTES: Record<string, string> = {
  'fiche.creer': 'Fiche ajoutée',
  'fiche.modifier': 'Fiche modifiée',
  'fiche.valider': 'Mots validés',
  'fiche.allumer': 'Fiche allumée',
  'fiche.eteindre': 'Fiche éteinte',
  'fiche.premiere_confirmation': 'Première confirmation',
  'fiche.niveau': 'Niveau changé',
  'fiche.rappel': 'Rappel changé',
  'fiche.revenir': 'Ancien texte repris',
  'fiche.archiver': 'Fiche archivée',
  'fiche.desarchiver': 'Fiche désarchivée',
  'fiche.partager': 'Partage avec l’assistant changé',
  'fiche.lancer': 'Allumée avec un groupe',
};
export const gesteEcrit = (action: string) => GESTES[action] ?? 'Changement';

const JOUR = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
const MOMENT = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

/** AAAA-MM-JJ en clair. Une date illisible est rendue telle quelle. */
export function jourEcrit(jour: string): string {
  const d = new Date(`${jour}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? jour : JOUR.format(d);
}
export function momentEcrit(instant: string): string {
  const d = new Date(instant);
  return Number.isNaN(d.getTime()) ? instant : MOMENT.format(d);
}
