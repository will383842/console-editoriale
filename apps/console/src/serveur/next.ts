/** Le lien entre Next.js (cookies, en-têtes) et les fonctions du serveur. */
import type { Role } from '@console/noyau';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { nombreDeComptes } from './comptes';
import type { Lecture, Session } from './contexte';
import { executer, type Action, type Demande } from './executer';
import { base } from './instance';
import { DUREE_MS, lireSession } from './sessions';

export { base };

const COOKIE = 'session';

export async function demandeCourante(): Promise<Demande> {
  const [boite, entetes] = await Promise.all([cookies(), headers()]);
  return {
    jeton: boite.get(COOKIE)?.value ?? null,
    origine: entetes.get('origin'),
    hote: entetes.get('host'),
  };
}

export async function poserJeton(jeton: string): Promise<void> {
  const https =
    process.env.ORIGINE_CONSOLE?.startsWith('https:') || (await headers()).get('x-forwarded-proto') === 'https';
  (await cookies()).set(COOKIE, jeton, {
    httpOnly: true,
    sameSite: 'strict',
    secure: https,
    path: '/',
    maxAge: DUREE_MS / 1000,
  });
}

export async function retirerJeton(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export const sessionCourante = cache(async (): Promise<Session | null> => {
  const { jeton } = await demandeCourante();
  return lireSession((await base()).db, jeton);
});

/**
 * À appeler en tête de CHAQUE page privée (le gabarit ne suffit pas).
 * Sans session : connexion. Rôle non prévu : page introuvable.
 */
export async function exigerSession(roles: readonly Role[]): Promise<Lecture> {
  const session = await sessionCourante();
  const { db } = await base();
  if (!session) redirect(nombreDeComptes(db) === 0 ? '/premier-demarrage' : '/connexion');
  if (!roles.includes(session.compte.role)) notFound();
  return { db, session };
}

/** `executer` pour une action serveur. */
export async function executerAction<T>(action: Action, fn: Parameters<typeof executer<T>>[3]): Promise<T> {
  return executer(await base(), await demandeCourante(), action, fn);
}
