import type { NomIcone } from '@/composants/Icone';

export const ONGLETS_DONNEES: { chemin: string; libelle: string; icone: NomIcone }[] = [
  { chemin: '/donnees', libelle: 'Exporter', icone: 'telecharger' },
  { chemin: '/donnees/importer', libelle: 'Importer', icone: 'televerser' },
  { chemin: '/donnees/restaurer', libelle: 'Restaurer', icone: 'restaurer' },
];
