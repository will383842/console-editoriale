import { Onglets } from '@/composants/Onglets';

const ONGLETS = [
  { chemin: '/reglages', libelle: 'Mon compte' },
  { chemin: '/reglages/comptes', libelle: 'Comptes' },
  { chemin: '/reglages/sessions', libelle: 'Sessions' },
  { chemin: '/reglages/types', libelle: 'Types' },
  { chemin: '/reglages/etiquettes', libelle: 'Étiquettes' },
];

export function Entete({ titre, proprietaire }: { titre: string; proprietaire: boolean }) {
  return (
    <>
      <h1>{titre}</h1>
      {proprietaire && <Onglets nom="Réglages" entrees={ONGLETS} />}
    </>
  );
}
