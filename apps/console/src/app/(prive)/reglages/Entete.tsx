import type { NomIcone } from '@/composants/Icone';
import { Onglets } from '@/composants/Onglets';

const ONGLETS: { chemin: string; libelle: string; icone: NomIcone }[] = [
  { chemin: '/reglages', libelle: 'Mon compte', icone: 'personne' },
  { chemin: '/reglages/comptes', libelle: 'Comptes', icone: 'equipe' },
  { chemin: '/reglages/sessions', libelle: 'Sessions', icone: 'appareil' },
  { chemin: '/reglages/types', libelle: 'Types', icone: 'types' },
  { chemin: '/reglages/etiquettes', libelle: 'Étiquettes', icone: 'etiquette' },
];

export function Entete({ titre, proprietaire }: { titre: string; proprietaire: boolean }) {
  return (
    <>
      <h1>{titre}</h1>
      {proprietaire && <Onglets nom="Réglages" entrees={ONGLETS} />}
    </>
  );
}
