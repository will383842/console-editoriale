'use server';

import { redirect } from 'next/navigation';
import { ErreurConsole, SaisieInvalide } from '@/serveur/erreurs';
import { executerAction } from '@/serveur/next';
import type { EtatSaisie } from '../usages/etat';
import { ACTION_PUBLIER, noterPublication } from './gestes';

export async function publie(_avant: EtatSaisie, donnees: FormData): Promise<EtatSaisie> {
  const saisie = Object.fromEntries(
    ['fiche', 'support', 'versionNumero', 'texte', 'lien', 'sortiLe'].map((n) => [n, String(donnees.get(n) ?? '')]),
  );
  try {
    await executerAction(ACTION_PUBLIER, (e) => noterPublication(e, saisie));
  } catch (erreur) {
    if (!(erreur instanceof ErreurConsole)) throw erreur;
    return {
      message: erreur.message,
      champs: erreur instanceof SaisieInvalide ? erreur.champs : {},
      valeurs: { lien: saisie.lien!, sortiLe: saisie.sortiLe! },
    };
  }
  redirect(`/sorties?${new URLSearchParams({ support: saisie.support!, note: 'ok' })}`);
}
