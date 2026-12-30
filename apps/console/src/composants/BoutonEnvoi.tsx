'use client';

import { useSyncExternalStore, type ComponentProps } from 'react';
import { Bouton } from './Bouton';

const sansAbonnement = () => () => {};

/**
 * Bouton d'envoi d'un formulaire lié à une action serveur. Il reste inactif tant que
 * la page n'est pas prête : avec « no-referrer », un envoi sans JavaScript part
 * sans origine et serait refusé. Utilisez-le pour TOUS ces formulaires.
 */
export function BoutonEnvoi({ disabled, ...props }: ComponentProps<typeof Bouton>) {
  const pret = useSyncExternalStore(
    sansAbonnement,
    () => true,
    () => false,
  );
  return <Bouton {...props} type="submit" disabled={!pret || disabled} />;
}
