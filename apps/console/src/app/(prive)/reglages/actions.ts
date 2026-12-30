'use server';

import { revalidatePath } from 'next/cache';
import { base, demandeCourante } from '@/serveur/next';
import { quand } from '../donnees/dates';
import { lireTexte, repondre, type Reponse } from '../donnees/serveur/reponse';
import { fermerAppareil, fermerLesAutres } from './serveur/appareils';
import { creerType, fusionnerEtiquettes, modifierType, renommerEtiquette } from './serveur/classement';
import {
  activerDoubleFacteur,
  changerMonMotDePasse,
  commencerDoubleFacteur,
  retirerDoubleFacteur,
  type CodeQr,
} from './serveur/compte';
import { annulerInvitation, changerCompte, inviter, VALIDITE_INVITATION_MS } from './serveur/comptes';

const ici = async () => [await base(), await demandeCourante()] as const;
const rafraichir = () => revalidatePath('/reglages', 'layout');

/** Un geste, sa phrase de réussite, puis la page à jour. */
async function geste(
  succes: string,
  faire: (...args: Awaited<ReturnType<typeof ici>>) => unknown,
  valeurs?: Record<string, string>,
): Promise<Reponse> {
  return repondre(async () => {
    await faire(...(await ici()));
    rafraichir();
    return { succes };
  }, valeurs);
}

export async function motDePasse(_avant: Reponse, f: FormData): Promise<Reponse> {
  return geste('Mot de passe changé. Vos autres sessions sont fermées.', (b, d) =>
    changerMonMotDePasse(b, d, {
      ancien: lireTexte(f, 'ancien'),
      nouveau: lireTexte(f, 'nouveau'),
      confirmation: lireTexte(f, 'confirmation'),
    }),
  );
}

export async function preparerFacteur(): Promise<Reponse<CodeQr>> {
  return repondre(async () => ({ donnees: commencerDoubleFacteur(...(await ici())) }));
}

export async function activerFacteur(_avant: Reponse<string[]>, f: FormData): Promise<Reponse<string[]>> {
  return repondre(async () => {
    const codes = activerDoubleFacteur(...(await ici()), lireTexte(f, 'code'));
    rafraichir();
    return { donnees: codes };
  });
}

export async function retirerFacteur(_avant: Reponse, f: FormData): Promise<Reponse> {
  return geste('Double facteur retiré.', (b, d) => retirerDoubleFacteur(b, d, lireTexte(f, 'motDePasse')));
}

export async function invitation(
  _avant: Reponse<{ lien: string; jusquau: string }>,
  f: FormData,
): Promise<Reponse<{ lien: string; jusquau: string }>> {
  const valeurs = { identifiant: lireTexte(f, 'identifiant'), nom: lireTexte(f, 'nom'), role: lireTexte(f, 'role') };
  return repondre(async () => {
    const [b, demande] = await ici();
    const jeton = inviter(b, demande, valeurs);
    rafraichir();
    // `inviter` a déjà vérifié que l'origine est bien celle de la console.
    return {
      donnees: {
        lien: `${new URL(demande.origine!).origin}/invitation/${jeton}`,
        jusquau: quand(new Date(Date.now() + VALIDITE_INVITATION_MS).toISOString()),
      },
    };
  }, valeurs);
}

export async function retirerInvitation(_avant: Reponse, f: FormData): Promise<Reponse> {
  return geste('Lien annulé.', (b, d) => annulerInvitation(b, d, lireTexte(f, 'id')));
}

export async function role(_avant: Reponse, f: FormData): Promise<Reponse> {
  return geste('Rôle changé. Ce compte devra se reconnecter.', (b, d) =>
    changerCompte(b, d, { id: lireTexte(f, 'id'), role: lireTexte(f, 'role') as 'lecteur' }),
  );
}

export async function activation(_avant: Reponse, f: FormData): Promise<Reponse> {
  const actif = lireTexte(f, 'actif') === 'oui';
  return geste(actif ? 'Compte rouvert.' : 'Compte coupé.', (b, d) =>
    changerCompte(b, d, { id: lireTexte(f, 'id'), actif }),
  );
}

export async function fermerSession(_avant: Reponse, f: FormData): Promise<Reponse> {
  return geste('Session fermée.', (b, d) => fermerAppareil(b, d, Number(lireTexte(f, 'id'))));
}

export async function fermerSessions(): Promise<Reponse> {
  return geste('Les autres sessions sont fermées.', fermerLesAutres);
}

export async function ajouterUnType(_avant: Reponse, f: FormData): Promise<Reponse> {
  const valeurs = { nom: lireTexte(f, 'nom'), lettres: lireTexte(f, 'lettres') };
  return geste('Type ajouté.', (b, d) => creerType(b, d, valeurs), valeurs);
}

export async function changerType(_avant: Reponse, f: FormData): Promise<Reponse> {
  const actif = f.get('actif');
  return geste('Type mis à jour.', (b, d) =>
    modifierType(b, d, {
      code: lireTexte(f, 'code'),
      ...(actif === null ? { nom: lireTexte(f, 'nom') } : { actif: actif === 'oui' }),
    }),
  );
}

export async function renommer(_avant: Reponse, f: FormData): Promise<Reponse> {
  return geste('Étiquette renommée.', (b, d) =>
    renommerEtiquette(b, d, { id: Number(lireTexte(f, 'id')), nom: lireTexte(f, 'nom') }),
  );
}

export async function reunir(_avant: Reponse, f: FormData): Promise<Reponse> {
  return geste('Étiquettes réunies.', (b, d) =>
    fusionnerEtiquettes(b, d, { source: Number(lireTexte(f, 'source')), cible: Number(lireTexte(f, 'cible')) }),
  );
}
