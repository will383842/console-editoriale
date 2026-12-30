'use client';

import { useActionState } from 'react';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
import { Message } from '@/composants/Message';
import { accepter } from './actions';

export function Formulaire({ jeton, identifiant }: { jeton: string; identifiant: string }) {
  const [etat, action, envoi] = useActionState(accepter, {});
  return (
    <form action={action} className="pile">
      <noscript>Activez JavaScript pour utiliser la console.</noscript>
      {etat.erreur && <Message ton="probleme">{etat.erreur}</Message>}
      <input type="hidden" name="jeton" value={jeton} />
      <Champ libelle="Votre identifiant" name="identifiant" autoComplete="username" value={identifiant} readOnly />
      <Champ
        libelle="Choisissez un mot de passe"
        aide="12 caractères au moins. Une phrase courte est un bon choix."
        name="nouveau"
        type="password"
        autoComplete="new-password"
        required
        erreur={etat.champs?.nouveau}
      />
      <Champ
        libelle="Le même, encore"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        required
        erreur={etat.champs?.confirmation}
      />
      <BoutonEnvoi grand disabled={envoi}>Créer mon accès</BoutonEnvoi>
    </form>
  );
}
