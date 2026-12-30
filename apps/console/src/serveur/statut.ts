import { statut, type Fiche } from '@console/noyau';

export type CalculStatut = (fiche: Fiche) => string;

/** Le statut est une règle du noyau. La colonne ne sert qu'à filtrer vite. */
export const statutDe: CalculStatut = statut;
