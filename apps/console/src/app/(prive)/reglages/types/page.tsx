import type { Metadata } from 'next';
import { exigerSession } from '@/serveur/next';
import { listerTypes } from '@/serveur/reglages';
import { PROPRIETAIRE } from '@/serveur/roles';
import { Entete } from '../Entete';
import { Types } from './Types';

export const metadata: Metadata = { title: 'Types' };

export default async function Page() {
  const { db } = await exigerSession(PROPRIETAIRE);
  return (
    <>
      <Entete titre="Types de contenu" proprietaire />
      <Types types={listerTypes(db)} />
    </>
  );
}
