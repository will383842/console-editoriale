import type { Metadata } from 'next';
import { Onglets } from '@/composants/Onglets';
import { base, exigerSession } from '@/serveur/next';
import { PROPRIETAIRE } from '@/serveur/roles';
import { quand } from '../dates';
import { ONGLETS_DONNEES } from '../onglets';
import { sauvegardesPourEcran } from '../serveur/export';
import { Restaurer } from './Restaurer';

export const metadata: Metadata = { title: 'Restaurer' };

export default async function Page({ searchParams }: { searchParams: Promise<{ sauvegarde?: string }> }) {
  await exigerSession(PROPRIETAIRE);
  const { sauvegarde } = await searchParams;
  const sauvegardes = sauvegardesPourEcran((await base()).dossier).map((v) => ({
    valeur: v.nom,
    libelle: `Sauvegarde du ${quand(v.faiteLe)}`,
  }));
  return (
    <>
      <h1>Restaurer</h1>
      <Onglets nom="Données" entrees={ONGLETS_DONNEES} />
      <Restaurer
        sauvegardes={sauvegardes}
        choisie={sauvegardes.some((v) => v.valeur === sauvegarde) ? sauvegarde! : ''}
      />
    </>
  );
}
