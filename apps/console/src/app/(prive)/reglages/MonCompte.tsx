'use client';

import { useActionState, useState, useTransition } from 'react';
import { Bouton } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
import { Etiquette } from '@/composants/Etiquette';
import { TitreBloc } from '@/composants/TitreBloc';
import { Message } from '@/composants/Message';
import s from '../donnees/ecran.module.css';
import { Retour } from '../donnees/Retour';
import type { Reponse } from '../donnees/serveur/reponse';
import { activerFacteur, motDePasse, preparerFacteur, retirerFacteur } from './actions';
import type { CodeQr } from './serveur/compte';

export function MotDePasse() {
  const [etat, action, envoi] = useActionState(motDePasse, {});
  return (
    <section className={s.bloc}>
      <TitreBloc icone="cle">Mot de passe</TitreBloc>
      <form action={action} className="pile">
        <Champ
          libelle="Mot de passe actuel"
          name="ancien"
          type="password"
          autoComplete="current-password"
          required
          erreur={etat.champs?.ancien}
        />
        <Champ
          libelle="Nouveau mot de passe"
          aide="12 caractères au moins."
          name="nouveau"
          type="password"
          autoComplete="new-password"
          required
          erreur={etat.champs?.nouveau}
        />
        <Champ
          libelle="Le nouveau, encore"
          name="confirmation"
          type="password"
          autoComplete="new-password"
          required
          erreur={etat.champs?.confirmation}
        />
        <BoutonEnvoi variante="secondaire" disabled={envoi}>
          Changer le mot de passe
        </BoutonEnvoi>
        <Retour etat={etat} />
      </form>
    </section>
  );
}

function Activation({ qr, abandonner }: { qr: CodeQr; abandonner: () => void }) {
  const [etat, action, envoi] = useActionState(activerFacteur, {} as Reponse<string[]>);
  if (etat.donnees) {
    return (
      <>
        <Message ton="succes">Double facteur activé.</Message>
        <h3>Vos codes de secours</h3>
        <p>
          Notez-les maintenant : <strong>ils ne seront plus montrés.</strong> Chacun sert une fois, si vous perdez votre
          téléphone.
        </p>
        <ul className={s.codes} aria-label="Codes de secours">
          {etat.donnees.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <Bouton variante="secondaire" onClick={abandonner}>
          J’ai noté mes codes
        </Bouton>
      </>
    );
  }
  return (
    <>
      <p>1. Scannez ce dessin avec une application de codes sur votre téléphone.</p>
      <svg className={s.qr} viewBox={`0 0 ${qr.cote} ${qr.cote}`} role="img" aria-label="Code à scanner">
        <path d={qr.trace} fill="#000" />
      </svg>
      <details className={s.replie}>
        <summary>Impossible de scanner ?</summary>
        <p>Recopiez cette clé dans l’application :</p>
        <code className={s.lien} data-cle>
          {qr.secret}
        </code>
      </details>
      <form action={action} className="pile">
        <Champ
          libelle="2. Tapez le code à 6 chiffres affiché"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          erreur={etat.champs?.code}
        />
        <div className="rangee">
          <BoutonEnvoi disabled={envoi}>Activer</BoutonEnvoi>
          <Bouton variante="secondaire" onClick={abandonner}>
            Plus tard
          </Bouton>
        </div>
        {!etat.champs?.code && <Retour etat={etat} />}
      </form>
    </>
  );
}

function Retrait({ codesRestants }: { codesRestants: number }) {
  const [etat, action, envoi] = useActionState(retirerFacteur, {});
  return (
    <>
      <p>Un code de votre téléphone est demandé à chaque connexion. Codes de secours restants : {codesRestants}.</p>
      <details className={s.replie}>
        <summary>Retirer le double facteur</summary>
        <form action={action} className="pile">
          <Champ
            libelle="Votre mot de passe"
            name="motDePasse"
            type="password"
            autoComplete="current-password"
            required
            erreur={etat.champs?.motDePasse}
          />
          <BoutonEnvoi variante="danger" disabled={envoi}>
            Retirer
          </BoutonEnvoi>
          {!etat.champs?.motDePasse && <Retour etat={etat} />}
        </form>
      </details>
    </>
  );
}

export function DoubleFacteur({ actif, codesRestants }: { actif: boolean; codesRestants: number }) {
  const [qr, setQr] = useState<CodeQr | null>(null);
  const [erreur, setErreur] = useState<string>();
  const [envoi, lancer] = useTransition();
  const commencer = () =>
    lancer(async () => {
      const reponse = await preparerFacteur();
      setQr(reponse.donnees ?? null);
      setErreur(reponse.erreur);
    });
  return (
    <section className={s.bloc}>
      <TitreBloc icone="telephone">Un code sur votre téléphone</TitreBloc>
      {!qr && <Etiquette icone={actif ? 'coche' : 'alerte'} ton={actif ? 'succes' : 'attention'}>{actif ? 'Activé' : 'Pas activé'}</Etiquette>}
      {qr ? (
        <Activation qr={qr} abandonner={() => setQr(null)} />
      ) : actif ? (
        <Retrait codesRestants={codesRestants} />
      ) : (
        <>
          <p>Même avec votre mot de passe, personne n’entre sans votre téléphone. On appelle cela le « double facteur ».</p>
          <Bouton disabled={envoi} onClick={commencer}>
            Activer le double facteur
          </Bouton>
          <Retour etat={{ erreur }} />
        </>
      )}
    </section>
  );
}
