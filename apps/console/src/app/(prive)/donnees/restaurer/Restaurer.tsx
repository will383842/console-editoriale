'use client';

import { useActionState, useState, useTransition, type FormEvent } from 'react';
import { Bouton } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ, Liste } from '@/composants/Champ';
import { TitreBloc } from '@/composants/TitreBloc';
import { Message } from '@/composants/Message';
import { abandonnerRestauration, faireRestauration, voirRestauration } from '../actions';
import { pluriel, quand } from '../dates';
import s from '../ecran.module.css';
import { Retour } from '../Retour';
import type { Reponse } from '../serveur/reponse';
import type { ApercuRestauration } from '../serveur/restauration';

const MAX = 60 * 1024 * 1024;
const ROLES = { proprietaire: 'propriétaire', assistant: 'assistant', lecteur: 'lecteur' };

function Confirmation({ vu, annuler }: { vu: ApercuRestauration; annuler: () => void }) {
  const [etat, action, envoi] = useActionState(faireRestauration, {});
  return (
    <section className={`${s.bloc} ${s.etroit}`} aria-labelledby="apercu">
      <TitreBloc icone="restaurer" id="apercu">Ce que contient cette copie</TitreBloc>
      <p>
        <strong>{pluriel(vu.fiches, 'fiche')}</strong>
        {vu.dernierChangement && `. Dernier changement : ${quand(vu.dernierChangement)}.`}
      </p>
      <Message ton="attention">
        <p>
          Elle remplacera <strong>toutes</strong> vos données. L’état actuel est sauvegardé juste avant. Tout le monde
          sera déconnecté, vous compris.
        </p>
      </Message>
      <p>
        Rien ne se rallume tout seul. Une fiche reste allumée seulement si elle l’est aujourd’hui, à l’identique.{' '}
        {vu.aEteindre.length === 0
          ? 'Aucune fiche n’est à éteindre.'
          : `${pluriel(vu.aEteindre.length, 'fiche allumée dans la copie arrivera éteinte', 'fiches allumées dans la copie arriveront éteintes')}.`}
        {vu.resteAllumees > 0 &&
          ` ${pluriel(vu.resteAllumees, 'fiche déjà en ligne le reste', 'fiches déjà en ligne le restent')}.`}
      </p>
      {vu.aEteindre.length > 0 && (
        <details className={s.replie}>
          <summary>Voir les fiches éteintes</summary>
          <ul className={s.puces}>
            {vu.aEteindre.slice(0, 100).map((f) => (
              <li key={f.numero}>
                {f.numero} {f.titre}
              </li>
            ))}
          </ul>
        </details>
      )}
      <h3>Comptes et mots de passe de la copie</h3>
      <ul className={s.puces}>
        {vu.comptes.map((c) => (
          <li key={c.identifiant}>
            {c.nom} ({c.identifiant}), {ROLES[c.role]}
            {!c.actif && ', coupé'}
          </li>
        ))}
      </ul>
      <form action={action} className="pile">
        <input type="hidden" name="jeton" value={vu.jeton} />
        <Champ
          libelle="Pour confirmer, tapez RESTAURER"
          name="mot"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          erreur={etat.champs?.mot}
        />
        <div className="rangee">
          <BoutonEnvoi variante="danger" disabled={envoi}>
            Remplacer mes données
          </BoutonEnvoi>
          <Bouton variante="secondaire" disabled={envoi} onClick={annuler}>
            Annuler
          </Bouton>
        </div>
        {!etat.champs?.mot && <Retour etat={etat} />}
      </form>
    </section>
  );
}

export function Restaurer({
  sauvegardes,
  choisie,
}: {
  sauvegardes: { valeur: string; libelle: string }[];
  choisie: string;
}) {
  const [source, setSource] = useState(choisie);
  const [vu, setVu] = useState<ApercuRestauration | null>(null);
  const [etat, setEtat] = useState<Reponse<unknown>>({});
  const [envoi, lancer] = useTransition();

  const voir = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    const fichier = donnees.get('fichier');
    // Au-delà, l'envoi serait coupé avant d'arriver.
    if (fichier instanceof File && fichier.size > MAX) return setEtat({ erreur: 'Ce fichier est trop gros : 60 Mo au plus.' });
    lancer(async () => {
      setEtat({});
      const reponse = await voirRestauration(donnees);
      setVu(reponse.donnees ?? null);
      setEtat(reponse);
    });
  };
  const annuler = () =>
    lancer(async () => {
      await abandonnerRestauration(vu!.jeton);
      setVu(null);
    });

  if (vu) return <Confirmation vu={vu} annuler={annuler} />;
  return (
    <section className={`${s.bloc} ${s.etroit}`}>
      <p>Revenir à un état d’avant. Vous verrez d’abord son contenu.</p>
      <form onSubmit={voir} className="pile">
        <Liste
          libelle="Partir de"
          name="sauvegarde"
          choix={[{ valeur: '', libelle: 'Une copie chiffrée (fichier)' }, ...sauvegardes]}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        {source === '' && (
          <>
            <Champ libelle="Fichier de la copie" aide="60 Mo au plus." name="fichier" type="file" required />
            <Champ libelle="Phrase secrète" name="phrase" type="password" autoComplete="off" required />
          </>
        )}
        <BoutonEnvoi disabled={envoi}>{envoi ? 'Lecture…' : 'Voir son contenu'}</BoutonEnvoi>
        <Retour etat={etat} />
      </form>
    </section>
  );
}
