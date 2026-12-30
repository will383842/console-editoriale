'use client';

/** Un bouton qui lance une action, avec ou sans « oui » préalable. Le refus s'affiche dessous. */
import { useActionState, type ReactNode } from 'react';
import type { Variante } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Confirmation } from '@/composants/Confirmation';
import { Message } from '@/composants/Message';
import type { EtatGeste } from './actions';

export function Geste({
  action,
  champs,
  libelle,
  variante = 'secondaire',
  confirmation,
  children,
}: {
  action: (avant: EtatGeste, donnees: FormData) => Promise<EtatGeste>;
  champs: [string, string][];
  libelle: string;
  variante?: Variante;
  confirmation?: { titre: string; confirmer: string; contenu: ReactNode };
  /** Cases à remplir avant d'envoyer. */
  children?: ReactNode;
}) {
  const [etat, envoyer] = useActionState(action, {});
  // `Confirmation` ne prend qu'un champ par nom : on ajoute les nôtres à l'envoi.
  const caches = champs.map(([nom, valeur], i) => <input key={i} type="hidden" name={nom} value={valeur} />);
  return (
    <div>
      {confirmation ? (
        <Confirmation
          libelle={libelle}
          titre={confirmation.titre}
          confirmer={confirmation.confirmer}
          variante={variante}
          action={(donnees) => {
            for (const [nom, valeur] of champs) donnees.append(nom, valeur);
            envoyer(donnees);
          }}
        >
          {confirmation.contenu}
        </Confirmation>
      ) : (
        <form action={envoyer} className="rangee">
          {caches}
          {children}
          <BoutonEnvoi variante={variante}>{libelle}</BoutonEnvoi>
        </form>
      )}
      {etat.message && <Message ton="probleme">{etat.message}</Message>}
    </div>
  );
}
