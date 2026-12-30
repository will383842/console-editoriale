'use client';

import { useActionState } from 'react';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
import { garderLaSaisie } from '@/composants/coupure';
import { IconeType } from '@/composants/IconeType';
import { TitreBloc } from '@/composants/TitreBloc';
import { Etiquette } from '@/composants/Etiquette';
import type { TypeContenu } from '@/serveur/reglages';
import s from '../../donnees/ecran.module.css';
import { Retour } from '../../donnees/Retour';
import { ajouterUnType, changerType } from '../actions';

const ajouter = garderLaSaisie(ajouterUnType);
const changer = garderLaSaisie(changerType);

function Type({ t }: { t: TypeContenu }) {
  const [etat, action, envoi] = useActionState(changer, {});
  return (
    <li>
      <IconeType type={t.code} />
      <p>
        <strong>{t.nom}</strong>{' '}
        <span className={s.doux}>
          · {t.prefixe}-0001
        </span>
      </p>
      {!t.actif && <Etiquette>Masqué</Etiquette>}
      <details className={`${s.replie} ${s.plein}`}>
        <summary>Modifier « {t.nom} »</summary>
        <form action={action} className="pile">
          <input type="hidden" name="code" value={t.code} />
          <Champ libelle="Nom" name="nom" defaultValue={etat.valeurs?.nom ?? t.nom} required />
          <BoutonEnvoi variante="secondaire" disabled={envoi}>
            Renommer
          </BoutonEnvoi>
        </form>
        <form action={action}>
          <input type="hidden" name="code" value={t.code} />
          <input type="hidden" name="actif" value={t.actif ? 'non' : 'oui'} />
          <BoutonEnvoi variante="discret" disabled={envoi}>
            {t.actif ? 'Masquer ce type' : 'Afficher ce type'}
          </BoutonEnvoi>
        </form>
        <Retour etat={etat} />
      </details>
    </li>
  );
}

function Ajout() {
  const [etat, action, envoi] = useActionState(ajouter, {});
  return (
    <section className={s.bloc}>
      <TitreBloc icone="ajouter">Ajouter un type</TitreBloc>
      <form action={action} className="pile">
        <Champ libelle="Nom du type" name="nom" required defaultValue={etat.valeurs?.nom} erreur={etat.champs?.nom} />
        <Champ
          libelle="Lettres du numéro"
          aide="2 à 6 lettres, par exemple ATE pour ATE-0001. Elles ne changeront plus."
          name="lettres"
          maxLength={6}
          autoCapitalize="characters"
          required
          defaultValue={etat.valeurs?.lettres}
          erreur={etat.champs?.lettres}
        />
        <BoutonEnvoi disabled={envoi}>Ajouter le type</BoutonEnvoi>
        {!etat.champs?.lettres && <Retour etat={etat} />}
      </form>
    </section>
  );
}

export function Types({ types }: { types: TypeContenu[] }) {
  return (
    <div className={s.grille}>
      <section className={s.bloc}>
        <TitreBloc icone="types">{types.length} types de contenu</TitreBloc>
        <ul className={s.liste}>
          {types.map((t) => (
            <Type key={`${t.code}-${t.nom}`} t={t} />
          ))}
        </ul>
      </section>
      <Ajout />
    </div>
  );
}
