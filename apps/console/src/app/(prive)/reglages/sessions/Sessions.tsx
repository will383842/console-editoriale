'use client';

import { useActionState } from 'react';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Icone } from '@/composants/Icone';
import { TitreBloc } from '@/composants/TitreBloc';
import { Etiquette } from '@/composants/Etiquette';
import { quand } from '../../donnees/dates';
import s from '../../donnees/ecran.module.css';
import { Retour } from '../../donnees/Retour';
import { fermerSession, fermerSessions } from '../actions';
import type { SessionOuverte } from '../serveur/appareils';

export function Sessions({ sessions }: { sessions: SessionOuverte[] }) {
  const [etat, fermer, envoi] = useActionState(fermerSession, {});
  const [tout, fermerTout, envoiTout] = useActionState(fermerSessions, {});
  const autres = sessions.filter((v) => !v.ici).length;
  return (
    <section className={`${s.bloc} ${s.etroit}`}>
      <TitreBloc icone="appareil">Qui est connecté</TitreBloc>
      <p>Une session inconnue ? Fermez-la, puis changez le mot de passe du compte.</p>
      <Retour etat={etat} />
      <Retour etat={tout} />
      <ul className={s.liste}>
        {sessions.map((v) => (
          <li key={v.id}>
            <span className={s.pastille}>
              <Icone nom="appareil" />
            </span>
            <p>
              <strong>{v.nom}</strong> <span className={s.doux}>· {v.identifiant}</span>
              <br />
              <span className={s.doux}>
                Ouverte le {quand(v.ouverteLe)}. Vue le {quand(v.vueLe)}.
              </span>
            </p>
            {v.ici ? (
              <Etiquette ton="info">Vous, ici</Etiquette>
            ) : (
              <form action={fermer}>
                <input type="hidden" name="id" value={v.id} />
                <BoutonEnvoi variante="secondaire" disabled={envoi} aria-label={`Fermer la session de ${v.nom}`}>
                  Fermer
                </BoutonEnvoi>
              </form>
            )}
          </li>
        ))}
      </ul>
      {autres > 0 && (
        <form action={fermerTout}>
          <BoutonEnvoi disabled={envoiTout}>Fermer toutes les autres</BoutonEnvoi>
        </form>
      )}
    </section>
  );
}
