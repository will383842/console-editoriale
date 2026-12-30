/** Une erreur dit toujours où elle est. */
import { LIMITES } from './limites';

export interface Erreur {
  /** Par exemple « fiches[2].lien » ou « ligne 4 ». Vide : tout le fichier. */
  endroit: string;
  message: string;
}
export type Lecture<T> = { ok: true; valeur: T } | { ok: false; erreurs: Erreur[] };

export class ErreurDonnees extends Error {
  readonly erreurs: Erreur[];
  constructor(erreurs: Erreur[]) {
    super(erreurs.map((e) => (e.endroit ? `${e.endroit} : ${e.message}` : e.message)).join('\n'));
    this.name = 'ErreurDonnees';
    this.erreurs = erreurs;
  }
}

export const echec = (message: string, endroit = ''): { ok: false; erreurs: Erreur[] } => ({
  ok: false,
  erreurs: [{ endroit, message }],
});

export function borner(erreurs: Erreur[]): Erreur[] {
  if (erreurs.length <= LIMITES.erreurs) return erreurs;
  const reste = erreurs.length - LIMITES.erreurs;
  return [...erreurs.slice(0, LIMITES.erreurs), { endroit: '', message: `Et ${reste} autres erreurs.` }];
}

/** « fiches[2].lien » à partir du chemin donné par Zod. */
export function endroit(chemin: readonly PropertyKey[]): string {
  return chemin.reduce<string>(
    (texte, c) => (typeof c === 'number' ? `${texte}[${c}]` : texte ? `${texte}.${String(c)}` : String(c)),
    '',
  );
}
