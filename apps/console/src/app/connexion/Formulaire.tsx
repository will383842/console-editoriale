'use client';

import { useActionState } from 'react';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
import s from '@/composants/composants.module.css';
import { Icone } from '@/composants/Icone';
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
      <details className={s.code}>
        <summary>
          <Icone nom="telephone" />
          J’ai un code sur mon téléphone
        </summary>
        <Champ
          libelle="Code de vérification"
          aide="6 chiffres, ou un code de secours."
          name="code"
          autoComplete="one-time-code"
        />
      </details>
      <BoutonEnvoi grand disabled={envoi}>
        Se connecter
      </BoutonEnvoi>
    </form>
  );
}
