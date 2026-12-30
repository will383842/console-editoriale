'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Bouton } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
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
    <>
      <Retour etat={etat} />
      <section className={s.bloc}>
        <h2>Tout emporter</h2>
        <p>
          {fiches}, avec leur historique. Les comptes et les mots de passe ne sont pas dedans.
        </p>
        <div className="rangee">
          <Bouton disabled={envoi} onClick={() => obtenir('tout')}>
            Exporter tout
          </Bouton>
          <Bouton variante="secondaire" disabled={envoi} onClick={() => obtenir('tableau')}>
            Tableau pour tableur
          </Bouton>
        </div>
      </section>
      <section className={s.bloc}>
        <h2>Export public</h2>
        <p>Ce qui sort aujourd’hui : {publiques}. Rien d’autre n’est dans ce fichier.</p>
        <Bouton variante="secondaire" disabled={envoi} onClick={() => obtenir('public')}>
          Exporter le public
        </Bouton>
      </section>
    </>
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
      <h2>Copie chiffrée</h2>
      <p>
        Toute la console, comptes compris, dans un fichier illisible sans votre phrase.{' '}
        <strong>Phrase perdue = copie perdue.</strong> Personne ne pourra la retrouver.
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
