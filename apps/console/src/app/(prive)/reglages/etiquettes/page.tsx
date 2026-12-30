import type { Metadata } from 'next';
import { exigerSession } from '@/serveur/next';
import { PROPRIETAIRE } from '@/serveur/roles';
import { Entete } from '../Entete';
import { listerEtiquettes } from '../serveur/classement';
import { Etiquettes } from './Etiquettes';

export const metadata: Metadata = { title: 'Étiquettes' };

export default async function Page() {
  const { db } = await exigerSession(PROPRIETAIRE);
  return (
    <>
      <Entete titre="Étiquettes" proprietaire />
      <Etiquettes etiquettes={listerEtiquettes(db)} />
    </>
  );
}
