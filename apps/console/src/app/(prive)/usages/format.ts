/** Mise en forme des dates, à l'heure de Paris. Aucune règle ici. */
import type { Instant, Jour } from '@console/noyau';

const JOUR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const INSTANT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris',
});

export const dateFr = (jour: Jour) => JOUR.format(new Date(`${jour}T00:00:00.000Z`));
export const momentFr = (instant: Instant) => INSTANT.format(new Date(instant));
export const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/** Une valeur de l'adresse, si elle est seule. */
export const premier = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
