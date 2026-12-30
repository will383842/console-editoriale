import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EtatVide } from '@/composants/EtatVide';
import { lireFiche } from '@/serveur/fiches';
import { exigerSession } from '@/serveur/next';
import { EQUIPE } from '@/serveur/roles';

export const metadata: Metadata = { title: 'Fiche' };

export default async function Page({ params }: { params: Promise<{ numero: string }> }) {
  const lecture = await exigerSession(EQUIPE);
  const lue = lireFiche(lecture, (await params).numero);
  if (!lue) notFound();
  return (
    <>
      <h1>
        {lue.fiche.numero} · {lue.fiche.titre}
      </h1>
      <EtatVide titre="La fiche détaillée arrive bientôt">
        Vous pourrez la modifier, valider les mots, allumer, éteindre et relire son historique.
      </EtatVide>
    </>
  );
}
