/** Temps : tout instant est reçu en paramètre. Les jours se lisent à l'heure de Paris. */
import type { Instant, Jour } from './types';

export const CADENCE_JOURS = 14;

const PARIS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
});
const UN_JOUR = 86_400_000;

export function jourParis(i: Instant): Jour {
  const parts = PARIS.formatToParts(new Date(i));
  const lire = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return `${lire('year')}-${lire('month')}-${lire('day')}`;
}

/** Calcul sur le calendrier seul : les changements d'heure n'y comptent pas. */
const minuitUtc = (j: Jour) => Date.parse(`${j}T00:00:00.000Z`);

export const ajouterJours = (j: Jour, n: number): Jour =>
  new Date(minuitUtc(j) + n * UN_JOUR).toISOString().slice(0, 10);

export const ecartJours = (de: Jour, a: Jour): number => Math.round((minuitUtc(a) - minuitUtc(de)) / UN_JOUR);

/** Vrai pour une date AAAA-MM-JJ qui existe. */
export const estUnJour = (j: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(j) && !Number.isNaN(minuitUtc(j)) && ajouterJours(j, 0) === j;

export function prochainAllumagePossible(dernier: Instant | null, maintenant: Instant): Jour {
  const aujourdhui = jourParis(maintenant);
  if (dernier === null) return aujourdhui;
  const apresCadence = ajouterJours(jourParis(dernier), CADENCE_JOURS);
  return apresCadence > aujourdhui ? apresCadence : aujourdhui;
}
