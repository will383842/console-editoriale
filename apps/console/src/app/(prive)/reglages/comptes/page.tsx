import type { Metadata } from 'next';
import { listerComptes } from '@/serveur/comptes';
import { exigerSession } from '@/serveur/next';
import { PROPRIETAIRE } from '@/serveur/roles';
import { Entete } from '../Entete';
import { invitationsEnAttente } from '../serveur/comptes';
import { Comptes } from './Comptes';

export const metadata: Metadata = { title: 'Comptes' };

export default async function Page() {
  const lecture = await exigerSession(PROPRIETAIRE);
  return (
    <>
      <Entete titre="Comptes" proprietaire />
      <Comptes
        comptes={listerComptes(lecture)}
        invitations={invitationsEnAttente(lecture.db)}
        moi={lecture.session.compte.id}
      />
    </>
  );
}
