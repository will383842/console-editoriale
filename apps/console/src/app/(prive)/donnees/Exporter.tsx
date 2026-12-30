'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Bouton } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
import { TitreBloc } from '@/composants/TitreBloc';
import { copie, telechargement, type Voulu } from './actions';
import s from './ecran.module.css';
import { Retour } from './Retour';
import type { Reponse } from './serveur/reponse';
import { enregistrer } from './telecharger';

export function Telechargements({ fiches, publiques }: { fiches: string; publiques: string }) {
  const [etat, setEtat] = useState<Reponse<unknown>>({});
  const [envoi, lancer] = useTransition();
  const obtenir = (voulu: Voulu) =>
    lancer(async () => {
      setEtat({});
      const reponse = await telechargement(voulu);
      if (reponse.donnees) enregistrer(reponse.donnees);
      setEtat(reponse);
    });
  return (
    <div className={s.pile2}>
      <Retour etat={etat} />
      <section className={s.bloc}>
        <TitreBloc icone="telecharger">Tout emporter</TitreBloc>
        <p>
          {fiches}, avec leur historique. Sans les comptes ni les mots de passe.
        </p>
        <div className="rangee">
          <Bouton icone="fichier" disabled={envoi} onClick={() => obtenir('tout')}>
            Exporter tout
          </Bouton>
          <Bouton variante="secondaire" icone="tableau" disabled={envoi} onClick={() => obtenir('tableau')}>
            Tableau pour tableur
          </Bouton>
        </div>
      </section>
      <section className={s.bloc}>
        <TitreBloc icone="site">Ce qui est public</TitreBloc>
        <p>Le fichier à donner à votre site. Dedans aujourd’hui : {publiques}.</p>
        <Bouton variante="secondaire" disabled={envoi} onClick={() => obtenir('public')}>
          Exporter le public
        </Bouton>
      </section>
    </div>
  );
}

export function CopieChiffree() {
  const [etat, setEtat] = useState<Reponse<unknown>>({});
  const [envoi, lancer] = useTransition();
  const creer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const formulaire = evenement.currentTarget;
    const donnees = new FormData(formulaire);
    lancer(async () => {
      setEtat({});
      const reponse = await copie(donnees);
      if (reponse.donnees) {
        enregistrer(reponse.donnees);
        formulaire.reset();
      }
      setEtat(reponse);
    });
  };
  return (
    <section className={s.bloc}>
      <TitreBloc icone="cle">Copie chiffrée</TitreBloc>
      <p>
        Toute la console, comptes compris, protégée par une phrase. <strong>Phrase perdue = copie perdue.</strong>
      </p>
      <form onSubmit={creer} className="pile">
        <Champ
          libelle="Phrase secrète"
          aide="12 caractères au moins."
          name="phrase"
          type="password"
          autoComplete="new-password"
          required
          erreur={etat.champs?.phrase}
        />
        <Champ
          libelle="La même phrase, encore"
          name="confirmation"
          type="password"
          autoComplete="new-password"
          required
          erreur={etat.champs?.confirmation}
        />
        <BoutonEnvoi variante="secondaire" disabled={envoi}>
          {envoi ? 'Préparation…' : 'Créer la copie'}
        </BoutonEnvoi>
        <Retour etat={etat} />
      </form>
    </section>
  );
}
