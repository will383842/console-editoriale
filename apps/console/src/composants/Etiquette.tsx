import s from './composants.module.css';

export type Ton = 'neutre' | 'info' | 'succes' | 'attention' | 'probleme';

/** Le statut est toujours écrit : la couleur ne fait que l'accompagner. */
export function Etiquette({ ton = 'neutre', children }: { ton?: Ton; children: string }) {
  return <span className={`${s.etiquette} ${s[ton]}`}>{children}</span>;
}

/** Les statuts que rendra la fonction `statut` du noyau. */
const STATUTS = {
  reserve: ['En réserve', 'neutre'],
  a_valider: ['À valider', 'attention'],
  pret: ['Prête', 'info'],
  allume: ['Allumée', 'succes'],
  archive: ['Archivée', 'neutre'],
} as const;

export function EtiquetteStatut({ statut }: { statut: keyof typeof STATUTS }) {
  const [texte, ton] = STATUTS[statut];
  return <Etiquette ton={ton}>{texte}</Etiquette>;
}
