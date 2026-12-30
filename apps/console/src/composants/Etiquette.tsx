import type { statut as statutDuNoyau } from '@console/noyau';
import { Icone, type NomIcone } from './Icone';
import s from './composants.module.css';

export type Statut = ReturnType<typeof statutDuNoyau>;
export type Ton = 'neutre' | 'info' | 'succes' | 'attention' | 'probleme';

/** Le statut est toujours écrit : la couleur et l'icône ne font que l'accompagner. */
export function Etiquette({ ton = 'neutre', icone, children }: { ton?: Ton; icone?: NomIcone; children: string }) {
  return (
    <span className={`${s.etiquette} ${s[ton]}`}>
      {icone && <Icone nom={icone} taille={15} />}
      <span>{children}</span>
    </span>
  );
}

/** Les statuts que rend la fonction `statut` du noyau : leurs mots, au singulier et au pluriel. */
export const STATUTS: Record<Statut, { un: string; plusieurs: string }> = {
  reserve: { un: 'En réserve', plusieurs: 'En réserve' },
  a_valider: { un: 'À valider', plusieurs: 'À valider' },
  pret: { un: 'Prête', plusieurs: 'Prêtes' },
  allume: { un: 'Allumée', plusieurs: 'Allumées' },
  archive: { un: 'Archivée', plusieurs: 'Archivées' },
};

export function EtiquetteStatut({ statut }: { statut: Statut }) {
  return (
    <span className={`${s.etiquette} ${s.statut}`} data-statut={statut}>
      <Icone nom={statut} taille={15} />
      <span>{STATUTS[statut].un}</span>
    </span>
  );
}
