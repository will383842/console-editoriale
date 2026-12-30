/** Ce qu'une action renvoie au formulaire quand elle refuse. */
export interface EtatSaisie {
  message?: string;
  champs?: Record<string, string>;
  valeurs?: Record<string, string>;
}
