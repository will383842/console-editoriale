'use client';

import { useActionState } from 'react';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
import { Message } from '@/composants/Message';
import { premierDemarrage } from '../actions';

export function Formulaire() {
  const [etat, action, envoi] = useActionState(premierDemarrage, {});
  const champ = (nom: string) => ({ name: nom, erreur: etat.champs?.[nom], defaultValue: etat.valeurs?.[nom] });
  return (
    <form action={action} className="pile">
      <noscript>Activez JavaScript pour utiliser la console.</noscript>
      {etat.message && <Message ton="probleme">{etat.message}</Message>}
      <Champ libelle="Code du terminal" autoComplete="off" required {...champ('code')} />
      <Champ libelle="Votre nom" autoComplete="name" required {...champ('nom')} />
      <Champ libelle="Identifiant" autoComplete="username" autoCapitalize="none" required {...champ('identifiant')} />
      <Champ
        libelle="Mot de passe"
        aide="12 caractères au moins. Une phrase courte est un bon choix."
        type="password"
        autoComplete="new-password"
        minLength={12}
        required
        name="motDePasse"
        erreur={etat.champs?.motDePasse}
      />
      <BoutonEnvoi grand disabled={envoi}>
        Créer le compte
      </BoutonEnvoi>
    </form>
  );
}
