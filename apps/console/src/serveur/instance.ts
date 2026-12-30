import { ouvrirBase, type Base } from './base';

const globale = globalThis as typeof globalThis & { baseConsole?: Promise<Base> };

/** Une seule base ouverte par processus. */
export function base(): Promise<Base> {
  globale.baseConsole ??= ouvrirBase().catch((erreur: unknown) => {
    delete globale.baseConsole;
    throw erreur;
  });
  return globale.baseConsole;
}
