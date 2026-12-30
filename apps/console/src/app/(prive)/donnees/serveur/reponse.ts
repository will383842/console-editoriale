import { ErreurDonnees } from '@console/donnees';
import { redirect } from 'next/navigation';
import { ErreurConsole, NonConnecte, SaisieInvalide } from '@/serveur/erreurs';

export interface Reponse<T = undefined> {
  erreur?: string;
  champs?: Record<string, string>;
  succes?: string;
  donnees?: T;
  /** Ce qui avait été saisi, sans aucun mot de passe ni phrase. */
  valeurs?: Record<string, string>;
}

/** Transforme les erreurs attendues en phrases à montrer. Les autres remontent. */
export async function repondre<T>(
  faire: () => Reponse<T> | Promise<Reponse<T>>,
  valeurs?: Record<string, string>,
): Promise<Reponse<T>> {
  try {
    return await faire();
  } catch (erreur) {
    if (erreur instanceof NonConnecte) redirect('/connexion?session=finie');
    if (erreur instanceof ErreurDonnees) return { erreur: erreur.message, valeurs };
    if (!(erreur instanceof ErreurConsole)) throw erreur;
    return { erreur: erreur.message, champs: erreur instanceof SaisieInvalide ? erreur.champs : {}, valeurs };
  }
}

export const lireTexte = (donnees: FormData, nom: string) => String(donnees.get(nom) ?? '');

export async function lireFichier(donnees: FormData, max: number): Promise<Uint8Array> {
  const fichier = donnees.get('fichier');
  // Seuls les octets comptent : le nom du fichier n'est jamais lu.
  if (!(fichier instanceof Blob) || fichier.size === 0) throw new SaisieInvalide('Choisissez un fichier.');
  if (fichier.size > max) {
    throw new SaisieInvalide(`Ce fichier est trop gros : ${Math.round(max / 1024 / 1024)} Mo au plus.`);
  }
  return new Uint8Array(await fichier.arrayBuffer());
}
