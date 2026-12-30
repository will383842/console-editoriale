import type { Blocage } from '@console/noyau';

/** Erreur attendue. Son message peut être montré à la personne. */
export class ErreurConsole extends Error {}

export class NonConnecte extends ErreurConsole {
  constructor() {
    super('Votre session est terminée. Connectez-vous à nouveau.');
  }
}
export class Interdit extends ErreurConsole {
  constructor(message = 'Vous n’avez pas le droit de faire cela.') {
    super(message);
  }
}
/** Sert aussi pour une fiche invisible : la réponse est la même. */
export class Introuvable extends ErreurConsole {
  constructor(message = 'Introuvable.') {
    super(message);
  }
}
export class Conflit extends ErreurConsole {
  constructor() {
    super('La fiche a changé depuis que vous l’avez ouverte. Rien n’a été enregistré.');
  }
}
export class SaisieInvalide extends ErreurConsole {
  constructor(
    message: string,
    readonly champs: Record<string, string> = {},
  ) {
    super(message);
  }
}
export class OrigineRefusee extends ErreurConsole {
  constructor() {
    super('Demande refusée : elle ne vient pas de la console.');
  }
}
export const EN_RESTAURATION =
  'Une restauration est en cours : votre geste n’a pas été enregistré. Attendez un instant, puis reconnectez-vous.';
export class RestaurationEnCours extends ErreurConsole {
  constructor() {
    super(EN_RESTAURATION);
  }
}
/** Une règle du noyau a dit non. La transaction est annulée. */
export class Refus extends ErreurConsole {
  constructor(readonly blocages: Blocage[]) {
    super(blocages.map((b) => b.message).join(' '));
  }
}
