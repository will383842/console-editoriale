import type { Metadata } from 'next';
import { EtatVide } from '@/composants/EtatVide';
import { exigerSession } from '@/serveur/next';
import { EQUIPE } from '@/serveur/roles';

export const metadata: Metadata = { title: 'Bibliothèque' };

export default async function Page() {
  await exigerSession(EQUIPE);
  return (
    <>
      <h1>Bibliothèque</h1>
      <EtatVide titre="La bibliothèque arrive bientôt">
        Toutes vos fiches seront ici, avec une recherche et des filtres. Une fiche ajoutée reste en réserve : rien ne sort sans votre accord. Rien d’intime ici : ni famille, ni santé, ni argent personnel.
      </EtatVide>
    </>
  );
}
