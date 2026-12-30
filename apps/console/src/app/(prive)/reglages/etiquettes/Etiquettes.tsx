'use client';

import { useActionState, useState } from 'react';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ, Liste } from '@/composants/Champ';
import { Confirmation } from '@/composants/Confirmation';
import { garderLaSaisie } from '@/composants/coupure';
import { Icone } from '@/composants/Icone';
import { TitreBloc } from '@/composants/TitreBloc';
import { EtatVide } from '@/composants/EtatVide';
import { pluriel } from '../../donnees/dates';
import s from '../../donnees/ecran.module.css';
import { Retour } from '../../donnees/Retour';
import { renommer, reunir } from '../actions';
import type { EtiquetteEcran } from '../serveur/classement';

const renommerGarde = garderLaSaisie(renommer);

function Ligne({ e, autres }: { e: EtiquetteEcran; autres: EtiquetteEcran[] }) {
  const [etatNom, actionNom, envoi] = useActionState(renommerGarde, {});
  const [etatReunion, actionReunion] = useActionState(reunir, {});
  const [cible, setCible] = useState('');
  const choisie = autres.find((a) => String(a.id) === cible);
  return (
    <li>
      <span className={s.pastille}>
        <Icone nom="etiquette" />
      </span>
      <p>
        <strong>{e.nom}</strong> <span className={s.doux}>· {pluriel(e.fiches, 'fiche')}</span>
      </p>
      <details className={`${s.replie} ${s.plein}`}>
        <summary>Modifier « {e.nom} »</summary>
        <form action={actionNom} className="pile">
          <input type="hidden" name="id" value={e.id} />
          <Champ libelle="Nouveau nom" name="nom" defaultValue={etatNom.valeurs?.nom ?? e.nom} required erreur={etatNom.champs?.nom} />
          <BoutonEnvoi variante="secondaire" disabled={envoi}>
            Renommer
          </BoutonEnvoi>
          {!etatNom.champs?.nom && <Retour etat={etatNom} />}
        </form>
        {autres.length > 0 && (
          <>
            <Liste
              libelle="Réunir avec"
              value={cible}
              onChange={(ev) => setCible(ev.target.value)}
              choix={[{ valeur: '', libelle: 'Choisissez…' }, ...autres.map((a) => ({ valeur: String(a.id), libelle: a.nom }))]}
            />
            {choisie && (
              <Confirmation
                libelle="Réunir"
                titre={`Réunir « ${e.nom} » dans « ${choisie.nom} » ?`}
                confirmer="Réunir"
                action={actionReunion}
                champs={{ source: String(e.id), cible }}
              >
                <p>
                  {pluriel(e.fiches, 'fiche prendra', 'fiches prendront')} « {choisie.nom} ». « {e.nom} » disparaîtra. Ce
                  geste ne s’annule pas.
                </p>
              </Confirmation>
            )}
            <Retour etat={etatReunion} />
          </>
        )}
      </details>
    </li>
  );
}

export function Etiquettes({ etiquettes }: { etiquettes: EtiquetteEcran[] }) {
  if (etiquettes.length === 0) {
    return <EtatVide titre="Aucune étiquette">Ajoutez des étiquettes sur vos fiches : elles apparaîtront ici.</EtatVide>;
  }
  return (
    <section className={`${s.bloc} ${s.etroit}`}>
      <TitreBloc icone="etiquette">{pluriel(etiquettes.length, 'étiquette')}</TitreBloc>
      <ul className={s.liste}>
        {etiquettes.map((e) => (
          <Ligne key={`${e.id}-${e.nom}`} e={e} autres={etiquettes.filter((a) => a.id !== e.id)} />
        ))}
      </ul>
    </section>
  );
}
