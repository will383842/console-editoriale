import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Role } from '@console/noyau';
import { ouvrirBase, type Base, type OptionsBase } from '../src/serveur/base';
import { creerCompte } from '../src/serveur/comptes';
import type { Lecture } from '../src/serveur/contexte';
import { executer, type Demande } from '../src/serveur/executer';
import { creerSession, lireSession } from '../src/serveur/sessions';

export const PROVENANCE = { origine: 'http://console.exemple.test', hote: 'console.exemple.test' };
export const TOUS = ['proprietaire', 'assistant', 'lecteur'] as const;

export interface Monde {
  base: Base;
  demande: (role: Role) => Demande;
  lecture: (role: Role) => Lecture;
  faire: <T>(role: Role, fn: Parameters<typeof executer<T>>[3]) => T;
  detruire: () => Promise<void>;
}

/** Une vraie base temporaire avec un compte de chaque rôle (mot de passe factice). */
export async function monde(options: OptionsBase = {}): Promise<Monde> {
  const dossier = mkdtempSync(path.join(tmpdir(), 'console-'));
  const base = await ouvrirBase({ dossier, ...options });
  const jetons = {} as Record<Role, string>;
  // Le premier propriétaire est inséré directement ; les autres passent par `creerCompte`.
  base.db
    .prepare(
      "INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le) VALUES ('p', 'camille', 'Camille Exemple', 'proprietaire', 'x', '2027-01-01T00:00:00.000Z')",
    )
    .run();
  jetons.proprietaire = creerSession(base.db, 'p');
  const demande = (role: Role): Demande => ({ ...PROVENANCE, jeton: jetons[role] });
  const faire: Monde['faire'] = (role, fn) => executer(base, demande(role), { nom: 'essai', roles: TOUS }, fn);
  for (const role of ['assistant', 'lecteur'] as const) {
    const id = faire('proprietaire', (e) =>
      creerCompte(e, { identifiant: role, nom: `${role} Exemple`, role, empreinteMotDePasse: 'x' }),
    );
    jetons[role] = creerSession(base.db, id);
  }
  return {
    base,
    demande,
    faire,
    lecture: (role) => ({ db: base.db, session: lireSession(base.db, jetons[role])! }),
    async detruire() {
      await base.sauvegardeur.attendre();
      base.fermer();
      rmSync(dossier, { recursive: true, force: true });
    },
  };
}
