'use client';

import { useId, useRef, type ReactNode } from 'react';
import { Bouton, type Variante } from './Bouton';
import { BoutonEnvoi } from './BoutonEnvoi';
import type { NomIcone } from './Icone';
import s from './composants.module.css';

/**
 * Demande un « oui » avant une action serveur. `champs` part avec le formulaire.
 * Le clavier reste dans la boîte ; Échap annule.
 */
export function Confirmation({
  libelle,
  titre,
  confirmer = 'Confirmer',
  variante = 'secondaire',
  icone,
  grand,
  action,
  champs = {},
  children,
}: {
  libelle: string;
  titre: string;
  confirmer?: string;
  variante?: Variante;
  icone?: NomIcone;
  grand?: boolean;
  action?: (donnees: FormData) => void | Promise<void>;
  champs?: Record<string, string>;
  children: ReactNode;
}) {
  const boite = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      <Bouton variante={variante} icone={icone} grand={grand} onClick={() => boite.current?.showModal()} aria-haspopup="dialog">
        {libelle}
      </Bouton>
      <dialog ref={boite} className={s.dialogue} aria-labelledby={id}>
        <h2 id={id}>{titre}</h2>
        {children}
        <form action={action} onSubmit={() => boite.current?.close()} {...(action ? {} : { method: 'dialog' })}>
          {Object.entries(champs).map(([nom, valeur]) => (
            <input key={nom} type="hidden" name={nom} value={valeur} />
          ))}
          <div className={s.actions}>
            <Bouton variante="secondaire" autoFocus onClick={() => boite.current?.close()}>
              Annuler
            </Bouton>
            <BoutonEnvoi variante={variante === 'danger' ? 'danger' : 'principal'}>
              {confirmer}
            </BoutonEnvoi>
          </div>
        </form>
      </dialog>
    </>
  );
}
