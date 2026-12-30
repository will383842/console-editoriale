'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { creerProprietaire, seConnecter, seDeconnecter, type Entree } from '@/serveur/comptes';
import { ErreurConsole, SaisieInvalide } from '@/serveur/erreurs';
import { base, demandeCourante, poserJeton, retirerJeton } from '@/serveur/next';
import { valider } from '@/serveur/validation';

export interface EtatFormulaire {
  message?: string;
  champs?: Record<string, string>;
  valeurs?: Record<string, string>;
}

const texte = z.string().max(200, '200 caractères au plus.');

async function entrer(
  donnees: FormData,
  gardes: string[],
  faire: () => Promise<Entree>,
): Promise<EtatFormulaire> {
  // Les mots de passe et les codes ne sont jamais renvoyés au navigateur.
  const valeurs = Object.fromEntries(gardes.map((n) => [n, String(donnees.get(n) ?? '')]));
  try {
    const entree = await faire();
    if (!entree.ok) return { message: entree.message, valeurs };
    await poserJeton(entree.jeton);
  } catch (erreur) {
    if (!(erreur instanceof ErreurConsole)) throw erreur;
    return { message: erreur.message, champs: erreur instanceof SaisieInvalide ? erreur.champs : {}, valeurs };
  }
  redirect('/');
}

export async function connexion(_avant: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  return entrer(donnees, ['identifiant'], async () => {
    const saisie = valider(
      z.object({ identifiant: texte, motDePasse: texte, code: texte }),
      Object.fromEntries(donnees),
    );
    return seConnecter(await base(), await demandeCourante(), saisie);
  });
}

export async function premierDemarrage(_avant: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  return entrer(donnees, ['code', 'identifiant', 'nom'], async () => {
    const saisie = valider(
      z.object({ code: texte, identifiant: texte, nom: texte, motDePasse: texte }),
      Object.fromEntries(donnees),
    );
    return creerProprietaire(await base(), await demandeCourante(), saisie);
  });
}

export async function deconnexion(): Promise<void> {
  const demande = await demandeCourante();
  if (demande.jeton) seDeconnecter(await base(), demande, demande.jeton);
  await retirerJeton();
  redirect('/connexion');
}
