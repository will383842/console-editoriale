'use server';

import { redirect } from 'next/navigation';
import { accepterInvitation } from '@/app/(prive)/reglages/serveur/invitations';
import { base, demandeCourante, poserJeton } from '@/serveur/next';
import { lireTexte, repondre, type Reponse } from '@/app/(prive)/donnees/serveur/reponse';

export async function accepter(_avant: Reponse, f: FormData): Promise<Reponse> {
  return repondre(async () => {
    const entree = await accepterInvitation(await base(), await demandeCourante(), {
      jeton: lireTexte(f, 'jeton'),
      nouveau: lireTexte(f, 'nouveau'),
      confirmation: lireTexte(f, 'confirmation'),
    });
    if (!entree.ok) return { erreur: entree.message };
    await poserJeton(entree.jeton);
    redirect('/reglages');
  });
}
