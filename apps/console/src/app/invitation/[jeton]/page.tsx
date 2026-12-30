import type { Metadata } from 'next';
import { connection } from 'next/server';
import { LienBouton } from '@/composants/Bouton';
import { lireInvitation } from '@/app/(prive)/reglages/serveur/invitations';
import { Seuil } from '@/composants/Seuil';
import { base, sessionCourante } from '@/serveur/next';
import { Formulaire } from './Formulaire';

export const metadata: Metadata = { title: 'Invitation' };

export default async function Page({ params }: { params: Promise<{ jeton: string }> }) {
  await connection();
  const { jeton } = await params;
  const invitation = lireInvitation((await base()).db, jeton);
  const session = await sessionCourante();
  if (!invitation) {
    return (
      <Seuil dessin="panne" titre="Ce lien ne sert plus">
        <p>Il a déjà été utilisé, annulé, ou il est trop ancien. Demandez-en un nouveau.</p>
        <LienBouton href="/connexion">Se connecter</LienBouton>
      </Seuil>
    );
  }
  return (
    <Seuil dessin="lampe" titre={`Bienvenue, ${invitation.nom}`}>
      {session ? (
        // Accepter ici remplacerait la session ouverte dans ce navigateur.
        <p>
          Vous êtes connecté en tant que {session.compte.nom}. Ouvrez ce lien dans une fenêtre privée, ou déconnectez-vous
          d’abord.
        </p>
      ) : (
        <Formulaire jeton={jeton} identifiant={invitation.identifiant} />
      )}
    </Seuil>
  );
}
