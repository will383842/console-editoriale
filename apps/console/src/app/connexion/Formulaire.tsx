'use client';

import { useActionState } from 'react';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
import { Message } from '@/composants/Message';
import { connexion } from '../actions';

export function Formulaire() {
  const [etat, action, envoi] = useActionState(connexion, {});
  return (
    <form action={action} className="pile">
      <noscript>Activez JavaScript pour utiliser la console.</noscript>
      {etat.message && <Message ton="probleme">{etat.message}</Message>}
      <Champ
        libelle="Identifiant"
        name="identifiant"
        autoComplete="username"
        autoCapitalize="none"
        required
        defaultValue={etat.valeurs?.identifiant}
      />
      <Champ libelle="Mot de passe" name="motDePasse" type="password" autoComplete="current-password" required />
      <Champ
        libelle="Code de vérification"
        aide="Seulement si vous avez activé le double facteur. Un code de secours convient aussi."
        name="code"
        autoComplete="one-time-code"
      />
      <BoutonEnvoi disabled={envoi}>
        Se connecter
      </BoutonEnvoi>
    </form>
  );
}
