import type { Metadata } from 'next';
import { Onglets } from '@/composants/Onglets';
import { exigerSession } from '@/serveur/next';
import { listerTypes } from '@/serveur/reglages';
import { PROPRIETAIRE } from '@/serveur/roles';
import { ONGLETS_DONNEES } from '../onglets';
import { Importer } from './Importer';

export const metadata: Metadata = { title: 'Importer' };

export default async function Page() {
  const { db } = await exigerSession(PROPRIETAIRE);
  return (
    <>
      <h1>Importer</h1>
      <Onglets nom="Données" entrees={ONGLETS_DONNEES} />
      <Importer types={listerTypes(db).map((t) => ({ valeur: t.code, libelle: t.nom }))} />
    </>
  );
}
