import type { Metadata } from 'next';
import { EtatVide } from '@/composants/EtatVide';
import { exigerSession } from '@/serveur/next';
import { TOUS } from '@/serveur/roles';

export const metadata: Metadata = { title: 'Préparer une sortie' };

export default async function Page() {
  await exigerSession(TOUS);
  return (
    <>
      <h1>Préparer une sortie</h1>
      <EtatVide titre="Rien à préparer">
        Vous choisirez un support, puis vous copierez un texte validé et allumé. La console ne publie jamais rien elle-même.
      </EtatVide>
    </>
  );
}
