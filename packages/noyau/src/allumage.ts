/** Allumer : les huit règles, et la double confirmation du niveau « plus tard ». */
import { blocagesDeFond, indexer, tenables } from './conditions';
import { visiblePour } from './niveaux';
import { ARCHIVEE, NIVEAU_JAMAIS, ROLE_INSUFFISANT, blocage, refus, succes } from './resultat';
import { CADENCE_JOURS, ajouterJours, ecartJours, jourParis, prochainAllumagePossible } from './temps';
import type { Blocage, CodeBlocage, Fiche, Instant, Resultat, Role } from './types';

export const DELAI_CONFIRMATION_JOURS = 7;

export interface ContexteAllumage { role: Role; maintenant: Instant; fiches: Fiche[]; dernierAllumage: Instant | null }

const dejaAllumee = blocage('deja_allumee', 'Cette fiche est déjà allumée.');

/** La première confirmation compte si elle date d'aujourd'hui ou des 7 derniers jours. */
function ageConfirmation(f: Fiche, maintenant: Instant): number | null {
  if (f.premiereConfirmationLe === null) return null;
  const age = ecartJours(jourParis(f.premiereConfirmationLe), jourParis(maintenant));
  return age >= 0 && age <= DELAI_CONFIRMATION_JOURS ? age : null;
}

function blocagePlusTard(f: Fiche, maintenant: Instant): Blocage[] {
  if (f.niveau !== 'plus_tard') return [];
  const age = ageConfirmation(f, maintenant);
  if (age === null) {
    return [blocage('premiere_confirmation', 'Niveau « plus tard » : faites d’abord une première confirmation.')];
  }
  if (age === 0) {
    return [blocage('seconde_confirmation_trop_tot', 'Confirmez une seconde fois un autre jour.', {
      jusquAu: ajouterJours(jourParis(maintenant), 1),
    })];
  }
  return [];
}

/** Les raisons s'affichent dans l'ordre des règles de la spécification. */
const ORDRE: CodeBlocage[] = [
  'archivee', 'deja_allumee', 'niveau_jamais', 'mots_non_valides', 'dependance_eteinte', 'reponse_manquante',
  'droits_manquants', 'droits_expires', 'accord_manquant', 'premiere_confirmation', 'seconde_confirmation_trop_tot',
];

/**
 * Toutes les raisons d'une fiche, sauf le rôle et la cadence.
 * `lancees` : les fiches allumées par le même geste.
 */
export function raisonsDeFiche(f: Fiche, ctx: ContexteAllumage, lancees: ReadonlySet<string>): Blocage[] {
  const parNumero = indexer(ctx.fiches).set(f.numero, f);
  const raisons = blocagesDeFond(f, parNumero, ctx.maintenant);
  if (f.allumee) raisons.push(dejaAllumee);

  const tiennent = tenables(parNumero, ctx.maintenant, lancees);
  const eteintes = f.dependances.filter((d) => !tiennent.has(d));
  if (eteintes.length > 0) {
    raisons.push(blocage('dependance_eteinte', 'Une fiche dont elle dépend est éteinte ou absente.', { fiches: eteintes }));
  }
  raisons.push(...blocagePlusTard(f, ctx.maintenant));
  return raisons.sort((x, y) => ORDRE.indexOf(x.code) - ORDRE.indexOf(y.code));
}

export function blocageCadence(ctx: ContexteAllumage): Blocage[] {
  const possible = prochainAllumagePossible(ctx.dernierAllumage, ctx.maintenant);
  if (possible === jourParis(ctx.maintenant)) return [];
  return [blocage('cadence', `Il faut ${CADENCE_JOURS} jours entre deux allumages.`, { jusquAu: possible })];
}

/**
 * Ne garde des raisons que ce que ce rôle voit de la fiche, comme `vuePour` : ni fiche
 * cachée ou absente, ni réponses requises d'une fiche non partagée. Une raison vidée disparaît.
 */
function filtrer(f: Fiche, raisons: Blocage[], ctx: ContexteAllumage): Blocage[] {
  const visibles = new Set(ctx.fiches.filter((x) => visiblePour(x, ctx.role)).map((x) => x.numero));
  return raisons.flatMap((r) => {
    if (r.code === 'reponse_manquante' && !f.partageeAvecAssistant) return [];
    if (!r.fiches) return [r];
    const fiches = r.fiches.filter((n) => visibles.has(n));
    return fiches.length > 0 ? [{ ...r, fiches }] : [];
  });
}

/** TOUTES les raisons qui empêchent d'allumer. */
export function blocagesAllumage(f: Fiche, ctx: ContexteAllumage): Blocage[] {
  const role = ctx.role === 'proprietaire' ? [] : [ROLE_INSUFFISANT];
  // Une fiche invisible ne dit rien d'elle.
  if (!visiblePour(f, ctx.role)) return role;
  const raisons = [...role, ...raisonsDeFiche(f, ctx, new Set([f.numero])), ...blocageCadence(ctx)];
  return ctx.role === 'proprietaire' ? raisons : filtrer(f, raisons, ctx);
}

export const allumerSansControle = (f: Fiche, maintenant: Instant): Fiche =>
  ({ ...f, allumee: true, allumeeLe: maintenant, premiereConfirmationLe: null });

export function allumer(f: Fiche, ctx: ContexteAllumage): Resultat<Fiche> {
  const raisons = blocagesAllumage(f, ctx);
  return raisons.length > 0 ? refus(...raisons) : succes(allumerSansControle(f, ctx.maintenant));
}

/** Premier des deux gestes d'une fiche « plus tard ». Le second est `allumer`. */
export function confirmerPlusTard(f: Fiche, ctx: ContexteAllumage): Resultat<Fiche> {
  if (ctx.role !== 'proprietaire') return refus(ROLE_INSUFFISANT);
  if (f.archiveeLe !== null) return refus(ARCHIVEE);
  if (f.allumee) return refus(dejaAllumee);
  if (f.niveau === 'jamais') return refus(NIVEAU_JAMAIS);
  if (f.niveau !== 'plus_tard' || ageConfirmation(f, ctx.maintenant) !== null) return succes(f);
  return succes({ ...f, premiereConfirmationLe: ctx.maintenant });
}
