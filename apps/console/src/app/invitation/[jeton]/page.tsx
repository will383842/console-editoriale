import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { lireInvitation } from '@/app/(prive)/reglages/serveur/invitations';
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
      <main className="seul pile">
        <h1>Ce lien ne sert plus</h1>
        <p>Il a déjà été utilisé, annulé, ou il est trop ancien. Demandez-en un nouveau.</p>
        <p>
          <Link href="/connexion">Se connecter</Link>
        </p>
      </main>
    );
  }
  return (
    <main className="seul pile">
      <h1>Bienvenue, {invitation.nom}</h1>
      {session ? (
        // Accepter ici remplacerait la session ouverte dans ce navigateur.
        <p>
          Vous êtes connecté en tant que {session.compte.nom}. Ouvrez ce lien dans une fenêtre privée, ou déconnectez-vous
          d’abord.
        </p>
      ) : (
        <Formulaire jeton={jeton} identifiant={invitation.identifiant} />
      )}
    </main>
  );
}
