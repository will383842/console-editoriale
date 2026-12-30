'use client';

/** Un bouton qui lance une action, avec ou sans « oui » préalable. Le refus s'affiche dessous. */
import { useActionState, type ReactNode } from 'react';
import type { Variante } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Confirmation } from '@/composants/Confirmation';
import type { NomIcone } from '@/composants/Icone';
import { Message } from '@/composants/Message';
import type { EtatGeste } from './actions';
import s from './fiches.module.css';

export function Geste({
  action,
  champs,
  libelle,
  variante = 'secondaire',
  icone,
  grand,
  confirmation,
  children,
}: {
  action: (avant: EtatGeste, donnees: FormData) => Promise<EtatGeste>;
  champs: [string, string][];
  libelle: string;
  variante?: Variante;
  icone?: NomIcone;
  grand?: boolean;
  confirmation?: { titre: string; confirmer: string; contenu: ReactNode };
  /** Cases à remplir avant d'envoyer. */
  children?: ReactNode;
}) {
  const [etat, envoyer] = useActionState(action, {});
  // `Confirmation` ne prend qu'un champ par nom : on ajoute les nôtres à l'envoi.
  const caches = champs.map(([nom, valeur], i) => <input key={i} type="hidden" name={nom} value={valeur} />);
  return (
    <div className={s.geste}>
      {confirmation ? (
        <Confirmation
          libelle={libelle}
          titre={confirmation.titre}
          confirmer={confirmation.confirmer}
          variante={variante}
          icone={icone}
          grand={grand}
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
          <BoutonEnvoi variante={variante} icone={icone} grand={grand}>{libelle}</BoutonEnvoi>
        </form>
      )}
      {etat.message && <Message ton="probleme">{etat.message}</Message>}
    </div>
  );
}
