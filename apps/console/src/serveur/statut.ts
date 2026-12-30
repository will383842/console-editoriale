import type { Fiche } from '@console/noyau';

export type CalculStatut = (fiche: Fiche) => string;

/**
 * Le statut est une règle du noyau. Quand `@console/noyau` exportera `statut`,
 * écrivez : `export { statut as statutDe } from '@console/noyau';`
 * La colonne et le filtre sont prêts ; les fiches sans statut sont complétées au démarrage.
 */
export const statutDe: CalculStatut | null = null;
