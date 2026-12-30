/** Un envoi resté sans réponse : réseau coupé, ou session finie pendant l'envoi d'un gros fichier. */
import { unstable_rethrow } from 'next/navigation';

/** Vrai seulement si la console répond que la session est finie. Dans le doute : non. */
export async function sessionFinie(): Promise<boolean> {
  try {
    const reponse = await fetch('/session', { cache: 'no-store' });
    return reponse.ok && ((await reponse.json()) as { ouverte?: boolean }).ouverte === false;
  } catch {
    return false;
  }
}

const COUPURE =
  'La réponse n’est pas arrivée. Votre saisie est toujours là. Elle a peut-être été enregistrée : vérifiez avant de recommencer.';
const SESSION_FINIE =
  'Votre session est terminée. Votre saisie est toujours là. Reconnectez-vous dans un autre onglet, puis revenez ici et recommencez.';

/** À appeler dans un `catch` autour d'une action. Une redirection n'est pas une coupure : elle continue. */
export async function messageDeCoupure(erreur: unknown): Promise<string> {
  unstable_rethrow(erreur);
  return (await sessionFinie()) ? SESSION_FINIE : COUPURE;
}

interface Etat {
  message?: string;
  erreur?: string;
  champs?: Record<string, string>;
  valeurs?: Record<string, string>;
}

/** L'action, sans page d'erreur en cas de coupure : le message s'affiche et la saisie reste. */
export function garderLaSaisie<E extends Etat>(action: (avant: E, donnees: FormData) => Promise<E>) {
  return async (avant: E, donnees: FormData): Promise<E> => {
    try {
      return await action(avant, donnees);
    } catch (erreur) {
      const texte = await messageDeCoupure(erreur);
      const valeurs = Object.fromEntries([...donnees].filter((c): c is [string, string] => typeof c[1] === 'string'));
      return { message: texte, erreur: texte, champs: {}, valeurs } as E;
    }
  };
}
