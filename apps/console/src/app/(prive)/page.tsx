import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EtatVide } from '@/composants/EtatVide';
import { exigerSession, sessionCourante } from '@/serveur/next';
import { EQUIPE } from '@/serveur/roles';

export const metadata: Metadata = { title: 'Aujourd’hui' };

export default async function Page() {
  if ((await sessionCourante())?.compte.role === 'lecteur') redirect('/sorties');
  await exigerSession(EQUIPE);
  return (
    <>
      <h1>Aujourd’hui</h1>
      <EtatVide titre="Rien à faire pour le moment">
        Vous trouverez ici ce qui est allumé, ce qui attend votre validation, les rappels du jour, les droits qui
        expirent bientôt et la prochaine date d’allumage possible.
      </EtatVide>
    </>
  );
}
