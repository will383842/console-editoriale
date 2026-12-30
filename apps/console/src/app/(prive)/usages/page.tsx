import type { Metadata } from 'next';
import { EtatVide } from '@/composants/EtatVide';
import { exigerSession } from '@/serveur/next';
import { EQUIPE } from '@/serveur/roles';

export const metadata: Metadata = { title: 'Où c’est sorti' };

export default async function Page() {
  await exigerSession(EQUIPE);
  return (
    <>
      <h1>Où c’est sorti</h1>
      <EtatVide titre="Aucune sortie notée">
        Vous verrez ici les liens par support et ce qui reste à retirer.
      </EtatVide>
    </>
  );
}
