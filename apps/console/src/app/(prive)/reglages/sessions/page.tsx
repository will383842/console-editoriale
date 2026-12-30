import type { Metadata } from 'next';
import { exigerSession } from '@/serveur/next';
import { PROPRIETAIRE } from '@/serveur/roles';
import { Entete } from '../Entete';
import { sessionsOuvertes } from '../serveur/appareils';
import { Sessions } from './Sessions';

export const metadata: Metadata = { title: 'Sessions' };

export default async function Page() {
  const lecture = await exigerSession(PROPRIETAIRE);
  return (
    <>
      <Entete titre="Sessions ouvertes" proprietaire />
      <Sessions sessions={sessionsOuvertes(lecture)} />
    </>
  );
}
