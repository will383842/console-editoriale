import type { Instant, Role } from '@console/noyau';
import type { Base, Sql } from './base';

export interface CompteActif {
  id: string;
  identifiant: string;
  nom: string;
  role: Role;
}
export interface Session {
  compte: CompteActif;
  /** Empreinte du jeton : sert à fermer les autres sessions. */
  empreinte: string;
}

/** Ce qu'il faut pour lire : la base et la personne connectée. */
export interface Lecture {
  db: Sql;
  session: Session;
}

/** Ce qu'il faut pour écrire. Seul `executer` le fabrique. */
export interface Ecriture extends Lecture {
  base: Base;
  maintenant: Instant;
  /** Ajoute à l'historique la cible touchée et des détails sans secret. */
  noter(cible: string | null, details?: Record<string, unknown>): void;
}
