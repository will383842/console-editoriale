'use server';

import { redirect } from 'next/navigation';
import { ErreurConsole, SaisieInvalide } from '@/serveur/erreurs';
import { executerAction } from '@/serveur/next';
import type { EtatSaisie } from './etat';
import { ACTION_AJOUTER, ACTION_LIEN, ACTION_RETIRER, ajouterSortie, completerLien, retirerSortie } from './gestes';

const lire = (donnees: FormData, nom: string) => String(donnees.get(nom) ?? '');
const retour = (donnees: FormData, note: string) =>
  `/usages?${new URLSearchParams({ vue: lire(donnees, 'vue') === 'fiche' ? 'fiche' : 'support', note })}`;

function echec(erreur: unknown, valeurs: Record<string, string> = {}): EtatSaisie {
  if (!(erreur instanceof ErreurConsole)) throw erreur;
  return { message: erreur.message, champs: erreur instanceof SaisieInvalide ? erreur.champs : {}, valeurs };
}

export async function ajouter(_avant: EtatSaisie, donnees: FormData): Promise<EtatSaisie> {
  const valeurs = Object.fromEntries(['fiche', 'support', 'lien', 'sortiLe'].map((n) => [n, lire(donnees, n)]));
  const tiers = donnees.get('tiersNonMaitrise') === 'on';
  try {
    await executerAction(ACTION_AJOUTER, (e) => ajouterSortie(e, { ...valeurs, tiersNonMaitrise: tiers }));
  } catch (erreur) {
    return echec(erreur, { ...valeurs, tiersNonMaitrise: tiers ? 'on' : '' });
  }
  redirect(retour(donnees, 'ajoute'));
}

export async function ajouterLien(_avant: EtatSaisie, donnees: FormData): Promise<EtatSaisie> {
  const valeurs = { lien: lire(donnees, 'lien') };
  try {
    await executerAction(ACTION_LIEN, (e) => completerLien(e, { ...valeurs, id: lire(donnees, 'id') }));
  } catch (erreur) {
    return echec(erreur, valeurs);
  }
  redirect(retour(donnees, 'lien'));
}

export async function retirer(donnees: FormData): Promise<void> {
  let note = 'retire';
  try {
    await executerAction(ACTION_RETIRER, (e) => retirerSortie(e, { id: lire(donnees, 'id') }));
  } catch (erreur) {
    echec(erreur);
    note = 'echec';
  }
  redirect(retour(donnees, note));
}
