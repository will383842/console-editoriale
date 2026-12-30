import type { Metadata } from 'next';
import { EtatVide } from '@/composants/EtatVide';
import { exigerSession } from '@/serveur/next';
import { TOUS } from '@/serveur/roles';

export const metadata: Metadata = { title: 'Réglages' };

export default async function Page() {
  await exigerSession(TOUS);
  return (
    <>
      <h1>Réglages</h1>
      <EtatVide titre="Les réglages arrivent bientôt">
        Vous gérerez ici votre mot de passe, le double facteur, les comptes, les types et les étiquettes.
      </EtatVide>
    </>
  );
}
