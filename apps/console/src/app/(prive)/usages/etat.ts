/** Ce qu'une action renvoie au formulaire quand elle refuse. */
export interface EtatSaisie {
  message?: string;
  champs?: Record<string, string>;
  valeurs?: Record<string, string>;
}

/** Le message d'ensemble. Le détail est déjà écrit sous le champ concerné : on ne le répète pas. */
export const resume = ({ message, champs }: EtatSaisie) =>
  Object.keys(champs ?? {}).length > 0 ? 'Rien n’a été enregistré. Corrigez le champ signalé.' : message;
